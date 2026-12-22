// GET: am I signed in?  POST: sign in with the team password.
const { passwordMatches, sessionCookie, isSignedIn } = require('./_lib/session');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(isSignedIn(req) ? 200 : 401).json({ ok: isSignedIn(req) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!passwordMatches(req.body && req.body.password)) {
    await new Promise((resolve) => setTimeout(resolve, 750)); // slows guessing
    return res.status(401).json({ error: 'Incorrect password' });
  }
  res.setHeader('Set-Cookie', sessionCookie());
  return res.status(200).json({ ok: true });
}
