const USER_KEY = 'khub_user';
const AUTH_KEY = 'khub_auth';
const ACCESS_TOKEN_KEY = 'khub_access_token';

function readStorage(key) {
  try {
    return sessionStorage.getItem(key) || localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    sessionStorage.setItem(key, value);
    localStorage.setItem(key, value);
  } catch (error) {
    // Ignore storage issues.
  }
}

function removeStorage(key) {
  try {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  } catch (error) {
    // Ignore storage issues.
  }
}

export function getUser() {
  try {
    const raw = readStorage(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

export function setUser(user) {
  try {
    const payload = user ? JSON.stringify(user) : null;
    if (payload) {
      writeStorage(USER_KEY, payload);
      return true;
    }
    removeStorage(USER_KEY);
    return true;
  } catch (error) {
    return false;
  }
}

export function clearUser() {
  try {
    removeStorage(USER_KEY);
    removeStorage(AUTH_KEY);
    removeStorage(ACCESS_TOKEN_KEY);
    return true;
  } catch (error) {
    return false;
  }
}

export function setSession(user, accessToken) {
  setUser(user);
  if (accessToken) {
    writeStorage(ACCESS_TOKEN_KEY, accessToken);
  }
  try {
    writeStorage(AUTH_KEY, JSON.stringify({ user }));
  } catch (error) {
    // Ignore storage issues.
  }
  return true;
}

export function getSession() {
  try {
    const raw = readStorage(AUTH_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const user = parsed?.user || getUser();
    return user ? { user } : null;
  } catch (error) {
    return null;
  }
}

export function getAccessToken() {
  try {
    return readStorage(ACCESS_TOKEN_KEY) || '';
  } catch (error) {
    return '';
  }
}

export function setAccessToken(accessToken) {
  try {
    if (accessToken) {
      writeStorage(ACCESS_TOKEN_KEY, accessToken);
      return true;
    }
    removeStorage(ACCESS_TOKEN_KEY);
    return true;
  } catch (error) {
    return false;
  }
}

export function clearSession() {
  return clearUser();
}
