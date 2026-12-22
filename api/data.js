// The only route to the database. Requires a signed-in session, and allows only
// the tables, actions and columns listed here. The secret key bypasses RLS.
const { isSignedIn } = require('./_lib/session');

const PAGE = 1000;
const ID = /^\d+$/;
const TABLES = {
  accounts: {
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    order: 'created_at.asc,id.asc',
    id: ID,
    columns: ['name', 'policy_number', 'expiration_date', 'premium', 'lob', 'master_company', 'agent',
      'account_manager', 'policy_type', 'notes', 'tasks', 'carriers', 'renewal_history'],
  },
  archived_accounts: {
    methods: ['GET', 'POST', 'PATCH'], // the app never deletes archived accounts
    order: 'created_at.asc,id.asc',
    id: ID,
    columns: ['name', 'lob', 'master_company', 'account_manager', 'agent', 'renewal_history'],
  },
};

async function supabase(method, path, { body, prefer } = {}) {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error('SUPABASE_URL or SUPABASE_SECRET_KEY is missing');
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: secret,
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

function validRow(row, columns) {
  return Boolean(row) && typeof row === 'object' && !Array.isArray(row)
    && Object.keys(row).length > 0 && Object.keys(row).every((name) => columns.includes(name));
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!isSignedIn(req)) return res.status(401).json({ error: 'Not signed in' });

    const name = String(req.query.table || '');
    const table = Object.hasOwn(TABLES, name) ? TABLES[name] : null;
    if (!table) return res.status(404).json({ error: 'Unknown table' });
    if (!table.methods.includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

    if (req.method === 'GET') {
      const rows = [];
      for (let offset = 0; ; offset += PAGE) {
        const page = await supabase('GET', `${name}?select=*&order=${table.order}&limit=${PAGE}&offset=${offset}`);
        rows.push(...page);
        if (page.length < PAGE) break;
      }
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      if (!validRow(req.body, table.columns)) return res.status(400).json({ error: 'Invalid data' });
      const upsert = table.upsertOn ? `?on_conflict=${table.upsertOn}` : '';
      const rows = await supabase('POST', `${name}${upsert}`, {
        body: req.body,
        prefer: `return=representation${table.upsertOn ? ',resolution=merge-duplicates' : ''}`,
      });
      return res.status(201).json(rows[0]);
    }

    const id = String(req.query.id || '');
    if (!table.id.test(id)) return res.status(400).json({ error: 'Invalid id' });

    if (req.method === 'PATCH') {
      if (!validRow(req.body, table.columns)) return res.status(400).json({ error: 'Invalid data' });
      const rows = await supabase('PATCH', `${name}?id=eq.${id}`, { body: req.body, prefer: 'return=representation' });
      if (!rows.length) return res.status(404).json({ error: 'This record no longer exists. Refresh the page.' });
      return res.status(200).json(rows[0]);
    }

    await supabase('DELETE', `${name}?id=eq.${id}`);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('data route failed', error);
    return res.status(500).json({ error: 'Database request failed. Nothing was saved.' });
  }
}
