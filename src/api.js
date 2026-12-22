// Browser side. All database access goes through /api/data on the server.
let activeWrites = 0;
let writeCount = 0;

async function send(method, query, body) {
  const res = await fetch(`/api/data?${query}`, {
    method,
    cache: 'no-store',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401) {
    window.location.reload(); // session expired: back to the password screen
    throw new Error('Your session expired. Please sign in again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'Request failed');
  return data;
}

async function write(...args) {
  activeWrites += 1;
  writeCount += 1;
  try { return await send(...args); } finally { activeWrites -= 1; writeCount += 1; }
}

// Notes save on every keystroke. Saves for one record run one at a time, and
// only the newest waiting version is sent, so an older save can never land last.
const queues = new Map();
function update(table, id, row) {
  const query = `table=${table}&id=${id}`;
  const queue = queues.get(query);
  if (queue) {
    queue.waiting = { ...queue.waiting, ...row };
    return queue.done;
  }
  const entry = { waiting: row };
  queues.set(query, entry);
  entry.done = (async () => {
    try {
      let result;
      while (entry.waiting) {
        const next = entry.waiting;
        entry.waiting = null;
        result = await write('PATCH', query, next);
      }
      return result;
    } finally {
      queues.delete(query);
    }
  })();
  return entry.done;
}

// Let a pending save finish first, so it cannot hit a record that is gone.
async function remove(table, id) {
  const pending = queues.get(`table=${table}&id=${id}`);
  if (pending) await pending.done.catch(() => {});
  return write('DELETE', `table=${table}&id=${id}`);
}

const select = (table) => send('GET', `table=${table}`);

export const db = {
  select,
  insert: (table, row) => write('POST', `table=${table}`, row),
  update,
  delete: remove,

  // Picks up teammates' changes. Skips a round if you are saving, so it can
  // never overwrite something you just typed.
  poll(onData, everyMs = 20000) {
    let stopped = false;
    const refresh = async () => {
      if (stopped || document.hidden || activeWrites) return;
      const before = writeCount;
      try {
        const [accounts, archived] = await Promise.all([select('accounts'), select('archived_accounts')]);
        if (!stopped && writeCount === before) onData(accounts, archived);
      } catch (e) { console.error('Refresh failed:', e); }
    };
    const timer = setInterval(refresh, everyMs);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  },
};
