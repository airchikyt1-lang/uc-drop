/* UC Drop sandbox: fictional kopeck prices; no real order, account, or payment. */
(function (w) {
  'use strict';
  const catalog = Object.freeze([
    [60, 7900], [300, 36900], [600, 69900],
    [1500, 164900], [3000, 319900], [6000, 619900]
  ].map(([uc, priceKop]) => Object.freeze({ id: 'uc-' + uc, uc, priceKop })));
  const byId = new Map(catalog.map(p => [p.id, p]));
  const key = 'uc-drop:demo-orders:v1', limit = 30, coupon = 'DROP10';
  const statuses = new Set(['empty', 'applied', 'invalid']);
  let memory = [], storage = null;
  try { storage = w.localStorage; } catch (_) { /* Private mode: RAM only. */ }

  function quote(id, status) {
    const p = byId.get(id);
    if (!p) throw new RangeError('Неизвестный демо-пакет UC');
    // Half-up to one kopeck; all prices and calculations remain integers.
    const discountKop = status === 'applied' ? Math.floor((p.priceKop + 5) / 10) : 0;
    return { packageId: p.id, uc: p.uc, priceKop: p.priceKop, discountKop,
      totalKop: p.priceKop - discountKop, promoCode: status === 'applied' ? coupon : '',
      promoStatus: status };
  }
  function getQuote(packageId, code = '') {
    const s = typeof code === 'string' ? code.trim() : null;
    return quote(packageId, s === '' ? 'empty' :
      (s !== null && s.toUpperCase() === coupon ? 'applied' : 'invalid'));
  }

  // Accept only generated IDs, ISO dates and catalog constants from disk.
  function decode(raw) {
    if (!raw || raw.length > 65536) return [];
    let rows;
    try { rows = JSON.parse(raw); } catch (_) { return []; }
    if (!Array.isArray(rows)) return [];
    const seen = new Set(), accepted = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object' || !byId.has(row.packageId) ||
          !statuses.has(row.promoStatus) || typeof row.id !== 'string' ||
          !/^DEMO-[0-9A-Z]{1,20}-[0-9A-Z]{1,8}$/.test(row.id) || seen.has(row.id) ||
          typeof row.createdAt !== 'string' ||
          !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(row.createdAt)) continue;
      const time = Date.parse(row.createdAt);
      if (!Number.isFinite(time) || new Date(time).toISOString() !== row.createdAt) continue;
      seen.add(row.id);
      accepted.push({ id: row.id, createdAt: row.createdAt, packageId: row.packageId,
        promoStatus: row.promoStatus });
      if (accepted.length === limit) break;
    }
    return accepted;
  }
  function records() {
    if (storage) {
      try { memory = decode(storage.getItem(key)); }
      catch (_) { storage = null; }
    }
    return memory;
  }
  function commit(rows) {
    memory = rows;
    if (storage) {
      try {
        if (rows.length) storage.setItem(key, JSON.stringify(rows));
        else storage.removeItem(key);
      } catch (_) { storage = null; }
    }
  }
  function expand(row) {
    return { id: row.id, createdAt: row.createdAt, ...quote(row.packageId, row.promoStatus) };
  }
  function addOrder(packageId, code = '') {
    const q = getQuote(packageId, code), rows = records();
    const date = new Date(), prefix = 'DEMO-' + date.getTime().toString(36).toUpperCase() + '-';
    let n = 1;
    while (rows.some(r => r.id === prefix + n.toString(36).toUpperCase())) n++;
    const row = { id: prefix + n.toString(36).toUpperCase(), createdAt: date.toISOString(),
      packageId: q.packageId, promoStatus: q.promoStatus };
    commit([row, ...rows].slice(0, limit));
    return expand(row);
  }
  w.UCDrop = Object.freeze({ packages: catalog, getQuote, addOrder,
    listOrders: () => records().map(expand), clearOrders: () => commit([]) });
})(window);
