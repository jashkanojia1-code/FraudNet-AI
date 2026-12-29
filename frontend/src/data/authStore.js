const USERS_KEY = 'fraudnet_users_v1';
const SESSION_KEY = 'fraudnet_session_v1';
const AUDIT_LOG_KEY = 'fraudnet_auth_log_v1';

const DEFAULT_DEMO_USER = {
  id: 'USR_001',
  name: 'A. Sharma',
  email: 'investigator@fraudnet.ai',
  role: 'Lead Investigator',
  passwordHash: encodePassword('fraudnet123'),
  createdAt: '2026-12-29T05:30:00.000Z',
  lastLoginAt: null,
  loginCount: 0,
};

function encodePassword(raw) {
  // Lightweight client-side obfuscation for demo/local persistence (not production crypto)
  return btoa(unescape(encodeURIComponent(`fn_${raw}`)));
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function getRegisteredUsers() {
  const users = readJson(USERS_KEY, null);
  if (!Array.isArray(users) || users.length === 0) {
    const seeded = [DEFAULT_DEMO_USER];
    writeJson(USERS_KEY, seeded);
    return seeded;
  }
  return users;
}

export function getAuthAuditLog() {
  return readJson(AUDIT_LOG_KEY, []);
}

function appendAuditLog(entry) {
  const log = getAuthAuditLog();
  const next = [{ ...entry, timestamp: new Date().toISOString() }, ...log].slice(0, 50);
  writeJson(AUDIT_LOG_KEY, next);
}

export function getActiveSession() {
  return readJson(SESSION_KEY, null);
}

export function signInUser({ email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!normalizedEmail || !rawPassword) {
    return { ok: false, error: 'Email and password are required.' };
  }

  const users = getRegisteredUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === normalizedEmail);
  if (idx === -1) {
    return { ok: false, error: 'No account found for this email. Please register first.' };
  }

  const user = users[idx];
  if (user.passwordHash !== encodePassword(rawPassword)) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  const now = new Date().toISOString();
  const updatedUser = {
    ...user,
    lastLoginAt: now,
    loginCount: (user.loginCount || 0) + 1,
  };
  const nextUsers = [...users];
  nextUsers[idx] = updatedUser;
  writeJson(USERS_KEY, nextUsers);

  const session = {
    id: updatedUser.id,
    name: updatedUser.name,
    email: updatedUser.email,
    role: updatedUser.role,
    signedInAt: now,
  };
  writeJson(SESSION_KEY, session);
  appendAuditLog({ event: 'SIGN_IN', userId: updatedUser.id, email: updatedUser.email, role: updatedUser.role });

  return { ok: true, user: session };
}

export function registerUser({ name, email, role, password, confirmPassword }) {
  const trimmedName = String(name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const selectedRole = String(role || 'Fraud Analyst').trim();
  const rawPassword = String(password || '');

  if (!trimmedName) {
    return { ok: false, error: 'Full name is required.' };
  }
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { ok: false, error: 'A valid work email is required.' };
  }
  if (rawPassword.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (rawPassword !== String(confirmPassword || '')) {
    return { ok: false, error: 'Passwords do not match.' };
  }

  const users = getRegisteredUsers();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { ok: false, error: 'An account with this email already exists. Please sign in.' };
  }

  const now = new Date().toISOString();
  const newUser = {
    id: `USR_${String(users.length + 1).padStart(3, '0')}`,
    name: trimmedName,
    email: normalizedEmail,
    role: selectedRole,
    passwordHash: encodePassword(rawPassword),
    createdAt: now,
    lastLoginAt: now,
    loginCount: 1,
  };

  writeJson(USERS_KEY, [...users, newUser]);

  const session = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
    signedInAt: now,
  };
  writeJson(SESSION_KEY, session);
  appendAuditLog({ event: 'REGISTER', userId: newUser.id, email: newUser.email, role: newUser.role });

  return { ok: true, user: session };
}

export function signOutUser() {
  const active = getActiveSession();
  if (active) {
    appendAuditLog({ event: 'SIGN_OUT', userId: active.id, email: active.email, role: active.role });
  }
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
