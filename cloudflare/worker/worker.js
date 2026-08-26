import bcrypt from 'bcryptjs';

// Minimal JWT (HS256) using Web Crypto — lightweight, no external JWT lib
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlEncodeUint8(u8) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    binary += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeStr(str) {
  return base64UrlEncodeUint8(encoder.encode(str));
}

async function hmacSha256(keyUint8, msgUint8) {
  const key = await crypto.subtle.importKey('raw', keyUint8, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, msgUint8);
  return new Uint8Array(sig);
}

async function sha256Hex(message) {
  const msgUint8 = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(bytes = 32) {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function signJwt(payloadObj, secret, expiresInSeconds = 2 * 60 * 60) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + expiresInSeconds;
  const payload = { ...payloadObj, iat, exp };

  const headerB64 = base64UrlEncodeStr(JSON.stringify(header));
  const payloadB64 = base64UrlEncodeStr(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const sig = await hmacSha256(encoder.encode(secret), encoder.encode(signingInput));
  const sigB64 = base64UrlEncodeUint8(sig);
  return `${signingInput}.${sigB64}`;
}

async function verifyJwt(token, secret) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = await hmacSha256(encoder.encode(secret), encoder.encode(signingInput));
    const expectedB64 = base64UrlEncodeUint8(expectedSig);
    if (expectedB64 !== sigB64) return null;
    const payloadJson = JSON.parse(decodeURIComponent(escape(atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/')))));
    const now = Math.floor(Date.now() / 1000);
    if (payloadJson.exp && payloadJson.exp < now) return null;
    return payloadJson;
  } catch (e) {
    return null;
  }
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true'
  };
}

function jsonResponse(obj, status = 200, origin) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
}

async function findUserByEmail(env, email) {
  // D1 query — assumes table `users` with columns matching your schema
  const q = `SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1`;
  const res = await env.KHUB_DB.prepare(q).bind(email).first();
  return res || null;
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id || row._id || row.ID || null,
    username: row.username || row.name || null,
    email: row.email || null,
    role: row.role || 'user'
  };
}

export default {
  async fetch(request, env) {
    const origin = env.FRONTEND_ORIGIN || '*';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    try {
      if (url.pathname === '/signin' && request.method === 'POST') {
        const body = await request.json();
        const email = (body.email || '').trim();
        const password = body.password || '';
        if (!email || !password) return jsonResponse({ message: 'Email and password required' }, 400, origin);

        const userRow = await findUserByEmail(env, email);
        if (!userRow) return jsonResponse({ message: 'Invalid credentials' }, 401, origin);

        const passwordHash = userRow.passwordHash || userRow.password || null;
        if (!passwordHash) return jsonResponse({ message: 'Invalid credentials' }, 401, origin);

        const ok = await bcrypt.compare(password, passwordHash);
        if (!ok) return jsonResponse({ message: 'Invalid credentials' }, 401, origin);

        // create access token and refresh token
        const subject = String(userRow.id || userRow._id || userRow.ID || userRow.IDENTIFIER || userRow.id);
        const token = await signJwt({ sub: subject, email: userRow.email, role: userRow.role }, env.JWT_SECRET, 2 * 60 * 60);

        const refreshToken = randomHex(48);
        const refreshHash = await sha256Hex(refreshToken);
        const now = Math.floor(Date.now() / 1000);
        const expiresAt = now + (30 * 24 * 60 * 60); // 30 days

        // store refresh token hash in D1
        await env.KHUB_DB.prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)')
          .bind(subject, refreshHash, expiresAt, now).run();

        return jsonResponse({ token, refreshToken, user: sanitizeUser(userRow) }, 200, origin);
      }

      if (url.pathname === '/register' && request.method === 'POST') {
        const body = await request.json();
        const username = (body.username || body.name || 'User').trim();
        const email = (body.email || '').trim().toLowerCase();
        const password = body.password || '';
        const role = (body.role || 'user').trim().toLowerCase();
        if (!email || !password) return jsonResponse({ message: 'Email and password required' }, 400, origin);
        if (password.length < 8) return jsonResponse({ message: 'Password too short' }, 400, origin);

        // check existing user
        const existing = await findUserByEmail(env, email);
        if (existing) return jsonResponse({ message: 'Email already registered' }, 400, origin);

        const passwordHash = await bcrypt.hash(password, 10);
        const now = Math.floor(Date.now() / 1000);

        const insert = await env.KHUB_DB.prepare('INSERT INTO users (username, email, passwordHash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(username, email, passwordHash, role, 'active', now).run();

        // fetch new user (attempt to read by email)
        const newUser = await findUserByEmail(env, email);
        const subject = String(newUser.id || newUser._id || newUser.ID || newUser.id);

        const token = await signJwt({ sub: subject, email: newUser.email, role: newUser.role }, env.JWT_SECRET, 2 * 60 * 60);
        const refreshToken = randomHex(48);
        const refreshHash = await sha256Hex(refreshToken);
        const expiresAt = now + (30 * 24 * 60 * 60);
        await env.KHUB_DB.prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)')
          .bind(subject, refreshHash, expiresAt, now).run();

        return jsonResponse({ token, refreshToken, user: sanitizeUser(newUser) }, 201, origin);
      }

      if (url.pathname === '/refresh' && request.method === 'POST') {
        const body = await request.json();
        const refreshToken = body.refreshToken || '';
        if (!refreshToken) return jsonResponse({ message: 'Refresh token required' }, 400, origin);

        const refreshHash = await sha256Hex(refreshToken);
        const now = Math.floor(Date.now() / 1000);

        const row = await env.KHUB_DB.prepare('SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ? LIMIT 1')
          .bind(refreshHash, now).first();
        if (!row) return jsonResponse({ message: 'Invalid or expired refresh token' }, 401, origin);

        // revoke this refresh token
        await env.KHUB_DB.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
          .bind(now, refreshHash).run();

        // issue new tokens
        const userId = row.user_id;
        const userRow = await env.KHUB_DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(userId).first();
        if (!userRow) return jsonResponse({ message: 'User not found' }, 401, origin);

        const subject = String(userRow.id || userRow._id || userRow.ID || userRow.id);
        const token = await signJwt({ sub: subject, email: userRow.email, role: userRow.role }, env.JWT_SECRET, 2 * 60 * 60);
        const nextRefresh = randomHex(48);
        const nextHash = await sha256Hex(nextRefresh);
        const expiresAt = now + (30 * 24 * 60 * 60);
        await env.KHUB_DB.prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)')
          .bind(subject, nextHash, expiresAt, now).run();

        return jsonResponse({ token, refreshToken: nextRefresh, user: sanitizeUser(userRow) }, 200, origin);
      }

      if (url.pathname === '/logout' && request.method === 'POST') {
        const body = await request.json();
        const refreshToken = body.refreshToken || '';
        if (refreshToken) {
          const refreshHash = await sha256Hex(refreshToken);
          const now = Math.floor(Date.now() / 1000);
          await env.KHUB_DB.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
            .bind(now, refreshHash).run();
        }
        return jsonResponse({ message: 'Logged out' }, 200, origin);
      }

      if ((url.pathname === '/validate' || url.pathname === '/me') && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ valid: false }, 400, origin);
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ valid: false }, 401, origin);
        const userRow = await findUserByEmail(env, verified.email || '');
        if (!userRow) return jsonResponse({ valid: false }, 401, origin);
        return jsonResponse({ valid: true, user: sanitizeUser(userRow) }, 200, origin);
      }

      // Courses API endpoints
      if (url.pathname === '/api/courses' && request.method === 'GET') {
        const courses = await env.KHUB_DB.prepare(`
          SELECT c.*, u.username as instructor_name 
          FROM courses c 
          LEFT JOIN users u ON c.instructor_id = u.id 
          ORDER BY c.created_at DESC
        `).all();
        
        return jsonResponse({ results: courses.results || [] }, 200, origin);
      }

      if (url.pathname === '/api/courses' && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ message: 'Authentication required' }, 401, origin);
        
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ message: 'Invalid token' }, 401, origin);
        
        if (!['admin', 'teacher'].includes(verified.role)) {
          return jsonResponse({ message: 'Forbidden' }, 403, origin);
        }
        
        const body = await request.json();
        const { title, description, price, level, status, cover, parts } = body;
        
        if (!title) return jsonResponse({ message: 'Title is required' }, 400, origin);
        
        const now = Math.floor(Date.now() / 1000);
        const result = await env.KHUB_DB.prepare(
          'INSERT INTO courses (title, description, price, instructor_id, level, status, cover, parts, average_rating, review_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(
          title, 
          description || '', 
          price || 0, 
          verified.role === 'teacher' ? verified.sub : null,
          level || 'beginner',
          status || 'draft',
          cover || null,
          parts || 1,
          0, 0, now, now
        ).run();
        
        return jsonResponse({ id: result.meta.last_row_id, ...body, average_rating: 0, review_count: 0 }, 201, origin);
      }

      if (url.pathname.match(/^\/api\/courses\/\d+$/) && request.method === 'GET') {
        const courseId = url.pathname.split('/')[3];
        const course = await env.KHUB_DB.prepare(`
          SELECT c.*, u.username as instructor_name 
          FROM courses c 
          LEFT JOIN users u ON c.instructor_id = u.id 
          WHERE c.id = ?
        `).bind(courseId).first();
        
        if (!course) return jsonResponse({ message: 'Course not found' }, 404, origin);
        
        return jsonResponse(course, 200, origin);
      }

      if (url.pathname.match(/^\/api\/courses\/\d+$/) && request.method === 'PUT') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ message: 'Authentication required' }, 401, origin);
        
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ message: 'Invalid token' }, 401, origin);
        
        if (!['admin', 'teacher'].includes(verified.role)) {
          return jsonResponse({ message: 'Forbidden' }, 403, origin);
        }
        
        const courseId = url.pathname.split('/')[3];
        const body = await request.json();
        
        // Check if course exists and user has permission
        const course = await env.KHUB_DB.prepare('SELECT * FROM courses WHERE id = ?').bind(courseId).first();
        if (!course) return jsonResponse({ message: 'Course not found' }, 404, origin);
        
        if (verified.role === 'teacher' && course.instructor_id !== verified.sub) {
          return jsonResponse({ message: 'Forbidden' }, 403, origin);
        }
        
        const now = Math.floor(Date.now() / 1000);
        const updateFields = [];
        const params = [];
        
        if (body.title !== undefined) { updateFields.push('title = ?'); params.push(body.title); }
        if (body.description !== undefined) { updateFields.push('description = ?'); params.push(body.description); }
        if (body.price !== undefined) { updateFields.push('price = ?'); params.push(body.price); }
        if (body.level !== undefined) { updateFields.push('level = ?'); params.push(body.level); }
        if (body.status !== undefined) { updateFields.push('status = ?'); params.push(body.status); }
        if (body.cover !== undefined) { updateFields.push('cover = ?'); params.push(body.cover); }
        if (body.parts !== undefined) { updateFields.push('parts = ?'); params.push(body.parts); }
        
        updateFields.push('updated_at = ?');
        params.push(now);
        params.push(courseId);
        
        await env.KHUB_DB.prepare(
          `UPDATE courses SET ${updateFields.join(', ')} WHERE id = ?`
        ).bind(...params).run();
        
        return jsonResponse({ message: 'Course updated successfully' }, 200, origin);
      }

      if (url.pathname.match(/^\/api\/courses\/\d+$/) && request.method === 'DELETE') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ message: 'Authentication required' }, 401, origin);
        
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ message: 'Invalid token' }, 401, origin);
        
        if (verified.role !== 'admin') {
          return jsonResponse({ message: 'Only admin can delete courses' }, 403, origin);
        }
        
        const courseId = url.pathname.split('/')[3];
        
        await env.KHUB_DB.prepare('DELETE FROM courses WHERE id = ?').bind(courseId).run();
        
        return jsonResponse({ message: 'Course deleted successfully' }, 200, origin);
      }

      // Reviews API endpoints
      if (url.pathname === '/api/reviews' && request.method === 'GET') {
        const courseId = url.searchParams.get('course_id');
        let query, result;
        
        if (courseId) {
          query = 'SELECT r.*, u.username, u.email, c.title as course_title FROM reviews r JOIN users u ON r.user_id = u.id JOIN courses c ON r.course_id = c.id WHERE r.course_id = ? ORDER BY r.created_at DESC';
          result = await env.KHUB_DB.prepare(query).bind(courseId).all();
        } else {
          query = 'SELECT r.*, u.username, u.email, c.title as course_title FROM reviews r JOIN users u ON r.user_id = u.id JOIN courses c ON r.course_id = c.id ORDER BY r.created_at DESC';
          result = await env.KHUB_DB.prepare(query).all();
        }
        
        return jsonResponse({ results: result.results || [] }, 200, origin);
      }

      if (url.pathname === '/api/reviews' && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ message: 'Authentication required' }, 401, origin);
        
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ message: 'Invalid token' }, 401, origin);
        
        const body = await request.json();
        const { course_id, rating, comment } = body;
        
        if (!course_id || !rating || rating < 1 || rating > 5) {
          return jsonResponse({ message: 'Invalid course_id or rating (must be 1-5)' }, 400, origin);
        }
        
        const now = Math.floor(Date.now() / 1000);
        
        // Check if user already reviewed this course
        const existing = await env.KHUB_DB.prepare(
          'SELECT id FROM reviews WHERE user_id = ? AND course_id = ?'
        ).bind(verified.sub, course_id).first();
        
        if (existing) {
          return jsonResponse({ message: 'You have already reviewed this course' }, 400, origin);
        }
        
        // Create review
        const result = await env.KHUB_DB.prepare(
          'INSERT INTO reviews (course_id, user_id, rating, comment, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).bind(course_id, verified.sub, rating, comment || '', 'approved', now, now).run();
        
        // Update course rating statistics
        await updateCourseRating(env, course_id);
        
        return jsonResponse({ id: result.meta.last_row_id, course_id, user_id: verified.sub, rating, comment, status: 'approved' }, 201, origin);
      }

      if (url.pathname.match(/^\/api\/reviews\/\d+$/) && request.method === 'PUT') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ message: 'Authentication required' }, 401, origin);
        
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ message: 'Invalid token' }, 401, origin);
        
        const reviewId = url.pathname.split('/').pop();
        const body = await request.json();
        const { rating, comment } = body;
        
        if (rating && (rating < 1 || rating > 5)) {
          return jsonResponse({ message: 'Rating must be between 1 and 5' }, 400, origin);
        }
        
        const now = Math.floor(Date.now() / 1000);
        
        // Check if user owns this review or is admin
        const review = await env.KHUB_DB.prepare('SELECT * FROM reviews WHERE id = ?').bind(reviewId).first();
        if (!review) return jsonResponse({ message: 'Review not found' }, 404, origin);
        
        if (review.user_id !== verified.sub && verified.role !== 'admin') {
          return jsonResponse({ message: 'Forbidden' }, 403, origin);
        }
        
        // Update review
        const updateFields = [];
        const params = [];
        
        if (rating !== undefined) {
          updateFields.push('rating = ?');
          params.push(rating);
        }
        if (comment !== undefined) {
          updateFields.push('comment = ?');
          params.push(comment);
        }
        
        updateFields.push('updated_at = ?');
        params.push(now);
        params.push(reviewId);
        
        await env.KHUB_DB.prepare(
          `UPDATE reviews SET ${updateFields.join(', ')} WHERE id = ?`
        ).bind(...params).run();
        
        // Update course rating statistics
        await updateCourseRating(env, review.course_id);
        
        return jsonResponse({ message: 'Review updated successfully' }, 200, origin);
      }

      if (url.pathname.match(/^\/api\/reviews\/\d+$/) && request.method === 'DELETE') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        if (!token) return jsonResponse({ message: 'Authentication required' }, 401, origin);
        
        const verified = await verifyJwt(token, env.JWT_SECRET);
        if (!verified) return jsonResponse({ message: 'Invalid token' }, 401, origin);
        
        const reviewId = url.pathname.split('/').pop();
        
        // Check if user owns this review or is admin
        const review = await env.KHUB_DB.prepare('SELECT * FROM reviews WHERE id = ?').bind(reviewId).first();
        if (!review) return jsonResponse({ message: 'Review not found' }, 404, origin);
        
        if (review.user_id !== verified.sub && verified.role !== 'admin') {
          return jsonResponse({ message: 'Forbidden' }, 403, origin);
        }
        
        const courseId = review.course_id;
        
        await env.KHUB_DB.prepare('DELETE FROM reviews WHERE id = ?').bind(reviewId).run();
        
        // Update course rating statistics
        await updateCourseRating(env, courseId);
        
        return jsonResponse({ message: 'Review deleted successfully' }, 200, origin);
      }

      if (url.pathname.match(/^\/api\/courses\/\d+\/ratings$/) && request.method === 'GET') {
        const courseId = url.pathname.split('/')[3];
        
        const stats = await env.KHUB_DB.prepare(`
          SELECT 
            COUNT(*) as total_reviews,
            AVG(rating) as average_rating,
            COUNT(CASE WHEN rating = 5 THEN 1 END) as five_star,
            COUNT(CASE WHEN rating = 4 THEN 1 END) as four_star,
            COUNT(CASE WHEN rating = 3 THEN 1 END) as three_star,
            COUNT(CASE WHEN rating = 2 THEN 1 END) as two_star,
            COUNT(CASE WHEN rating = 1 THEN 1 END) as one_star
          FROM reviews WHERE course_id = ?
        `).bind(courseId).first();
        
        return jsonResponse(stats, 200, origin);
      }

      if (url.pathname === '/api/courses/popular' && request.method === 'GET') {
        const courses = await env.KHUB_DB.prepare(`
          SELECT c.*, 
            (SELECT COUNT(*) FROM reviews WHERE course_id = c.id) as review_count
          FROM courses c
          WHERE c.status = 'published'
          ORDER BY c.average_rating DESC, review_count DESC
          LIMIT 10
        `).all();
        
        return jsonResponse({ results: courses.results || [] }, 200, origin);
      }

      // simple health
      if (url.pathname === '/health') return new Response('ok');

      return new Response('Not found', { status: 404 });
    } catch (err) {
      return jsonResponse({ message: 'Server error', detail: err.message }, 500, origin);
    }
  }
};

// Helper function to update course rating statistics
async function updateCourseRating(env, courseId) {
  const stats = await env.KHUB_DB.prepare(`
    SELECT 
      COUNT(*) as total_reviews,
      AVG(rating) as average_rating
    FROM reviews WHERE course_id = ?
  `).bind(courseId).first();
  
  const avgRating = stats.average_rating || 0;
  const reviewCount = stats.total_reviews || 0;
  
  await env.KHUB_DB.prepare(`
    UPDATE courses 
    SET average_rating = ?, review_count = ?, updated_at = ?
    WHERE id = ?
  `).bind(avgRating, reviewCount, Math.floor(Date.now() / 1000), courseId).run();
}
