// Server only. Signed, expiring login cookie for the shared team password.
const { createHash, createHmac, timingSafeEqual } = require('node:crypto');

const COOKIE = 'team_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function key() {
  const secret = process.env.SESSION_SECRET;
  const password = process.env.TEAM_PASSWORD;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET is missing or shorter than 32 characters');
  if (!password) throw new Error('TEAM_PASSWORD is missing');
  // Mixing in the password means changing it signs everyone out.
  return `${secret}:${password}`;
}

const sign = (value) => createHmac('sha256', key()).update(value).digest('base64url');
const hash = (value) => createHash('sha256').update(String(value)).digest();
const safeEqual = (a, b) => timingSafeEqual(hash(a), hash(b));

function passwordMatches(input) {
  const expected = process.env.TEAM_PASSWORD;
  return Boolean(expected) && typeof input === 'string' && safeEqual(input, expected);
}

function sessionCookie() {
  const expires = String(Date.now() + MAX_AGE * 1000);
  return `${COOKIE}=${expires}.${sign(expires)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Strict`;
}

function isSignedIn(req) {
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return false;
  const [expires, signature, extra] = token.split('.');
  if (!expires || !signature || extra !== undefined) return false;
  return safeEqual(signature, sign(expires)) && Number(expires) > Date.now();
}
module.exports = { passwordMatches, sessionCookie, isSignedIn };
