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

        const token = await signJwt({ sub: String(userRow.id || userRow._id || userRow.ID), email: userRow.email, role: userRow.role }, env.JWT_SECRET, 2 * 60 * 60);

        return jsonResponse({ token, user: sanitizeUser(userRow) }, 200, origin);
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

      // simple health
      if (url.pathname === '/health') return new Response('ok');

      return new Response('Not found', { status: 404 });
    } catch (err) {
      return jsonResponse({ message: 'Server error', detail: err.message }, 500, origin);
    }
  }
};
