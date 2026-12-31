/* Supabase falso para pruebas locales de la página completa (sin red).
 * Toda consulta devuelve filas de window.__fake.tables[tabla] (o []) y
 * cada rpc devuelve window.__fake.rpc[nombre](args) (o []).
 * window.__fake.calls registra las llamadas.
 */
(() => {
  const fake = window.__fake = window.__fake || {};
  fake.tables = fake.tables || {};
  fake.rpc = fake.rpc || {};
  fake.calls = fake.calls || [];
  fake.user = fake.user || null;
  function builder(table) {
    const state = { filters: [] };
    const q = {};
    const chain = ['select', 'order', 'limit', 'range', 'not', 'is', 'gte', 'lte', 'gt', 'lt', 'ilike', 'like', 'match', 'filter', 'or', 'contains', 'overlaps', 'abortSignal'];
    for (const name of chain) q[name] = () => q;
    // .is(col, null) filtra de verdad (solo lo usan los avisos: read_at sin leer).
    q.is = (col, val) => { if (val === null) state.filters.push(r => r[col] == null); return q; };
    q.eq = (col, val) => { state.filters.push(r => r[col] === val); return q; };
    q.neq = (col, val) => { state.filters.push(r => r[col] !== val); return q; };
    q.in = (col, vals) => { state.filters.push(r => vals.includes(r[col])); return q; };
    for (const name of ['insert', 'update', 'upsert', 'delete']) q[name] = payload => { fake.calls.push({ table, op: name, payload }); if (name === 'update') state.update = payload; return q; };
    const rows = () => (fake.tables[table] || []).filter(r => state.filters.every(f => f(r)));
    // window.__fake.strict = true: también filtran y ordenan de verdad gte, lte, gt, lt, contains, order y limit (tests/picks-resultados.py).
    if (fake.strict) {
      const compare = { gte: (a, b) => a >= b, lte: (a, b) => a <= b, gt: (a, b) => a > b, lt: (a, b) => a < b };
      for (const [name, ok] of Object.entries(compare)) q[name] = (col, val) => { state.filters.push(r => r[col] != null && ok(r[col], val)); return q; };
      q.contains = (col, val) => { const [want] = JSON.parse(val); state.filters.push(r => (r[col] || []).some(x => Object.entries(want).every(([k, v]) => x[k] === v))); return q; };
      state.order = []; q.order = (col, { ascending = true } = {}) => { state.order.push([col, ascending ? 1 : -1]); return q; };
      q.limit = n => { state.limit = n; return q; };
      q.select = (columns, options) => { fake.calls.push({ table, op: 'select', columns }); state.head = options; return q; };
    }
    const sorted = list => { if (!state.order) return list; const out = [...list].sort((a, b) => { for (const [col, way] of state.order) if (a[col] !== b[col]) return a[col] == null ? 1 : b[col] == null ? -1 : (a[col] < b[col] ? -1 : 1) * way; return 0; }); return state.limit ? out.slice(0, state.limit) : out; };
    // window.__fake.tableErrors[tabla] = 'mensaje' simula una tabla que aún no existe.
    const failure = () => fake.tableErrors && fake.tableErrors[table] ? { message: fake.tableErrors[table] } : null;
    q.single = () => Promise.resolve(failure() ? { data: null, error: failure() } : { data: rows()[0] || null, error: null });
    q.maybeSingle = q.single;
    // window.__fake.applyUpdates = true: los update cambian las filas filtradas (opcional).
    q.then = (ok, ko) => { if (state.update && fake.applyUpdates && !failure()) { for (const r of rows()) Object.assign(r, state.update); state.update = null; } return Promise.resolve(failure() ? { data: null, error: failure(), count: 0 } : { data: fake.strict ? sorted(rows()).map(r => ({ ...r })) : rows(), error: null, count: rows().length }).then(ok, ko); };
    return q;
  }
  const auth = {
    getUser: async () => ({ data: { user: fake.user }, error: null }),
    getSession: async () => ({ data: { session: fake.user ? { user: fake.user } : null }, error: null }),
    // window.__fake.signIn(usuario) entra en la cuenta sin recargar, como al terminar de crearla.
    onAuthStateChange: cb => { (fake.authListeners = fake.authListeners || []).push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
    signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ data: {}, error: { message: 'sin red' } }),
    signInAnonymously: async () => ({ data: {}, error: { message: 'sin red' } })
  };
  fake.signIn = fake.signIn || (user => { fake.user = user; for (const cb of fake.authListeners || []) cb('SIGNED_IN', { user }); });
  const client = {
    from: builder, auth,
    rpc: async (name, args) => {
      fake.calls.push({ rpc: name, args });
      const handler = fake.rpc[name];
      try { return handler ? await handler(args) : { data: [], error: null }; }
      catch (e) { return { data: null, error: { message: e.message } }; }
    },
    storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), upload: async () => ({ error: { message: 'sin red' } }) }) },
    functions: { invoke: async () => ({ data: null, error: { message: 'sin red' } }) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel() {}
  };
  window.supabase = { createClient: () => client };
})();
