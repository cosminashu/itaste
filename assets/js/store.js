/* iTaste — stratul de gestiune (prototip).
   Ține produsele, loturile cu termen de valabilitate, prețurile, comenzile și mișcările de stoc.
   Deocamdată datele stau în browser (localStorage); structura e gândită să fie mutată 1:1 într-o bază de date
   (tabele: products, lots, movements, orders, settings). Toată logica de preț și stoc trece prin acest fișier. */
(function () {
  "use strict";
  var TD = window.TD, KEY = "itaste_db", VER = 4, DAY = 86400000, db;

  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function addDays(s, n) { var d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); }
  function daysLeft(lot) { return Math.round((new Date(lot.expires + "T00:00:00") - today()) / DAY); }
  function r2(n) { return Math.round(n * 100) / 100; }
  function uid(p) { db.seq = (db.seq || 0) + 1; return p + db.seq; }

  function seed() {
    db = {
      ver: VER, seq: 0, orderNo: 1000, products: [], lots: [], movements: [], orders: [],
      settings: {
        minMargin: 25,           // % marjă brută minimă; sub ea nu coboară niciun discount
        minDaysOnline: 2,        // un lot se vinde online doar dacă mai are cel puțin atâtea zile
        warnPct: 30,             // sub acest procent din valabilitate, lotul e marcat „de vândut repede”
        vat: 11,                 // TVA alimente, %
        shipping: TD.shipping, freeShipping: TD.freeShipping,
        tiers: [{ min: 150, pct: 5 }, { min: 300, pct: 8 }, { min: 500, pct: 12 }],
        sizes: {}
      }
    };
    TD.sizes.forEach(function (s) { db.settings.sizes[s.id] = s.price; });
    var t = iso(today());
    TD.seed.forEach(addSeed);
    // un lot vechi, ca să se vadă cum arată un produs expirat în gestiune
    db.lots.push({ id: uid("L"), pid: "guava", qty: 6, qty0: 30, cost: 5, received: addDays(t, -7), expires: addDays(t, -2) });
    save();
  }
  function addSeed(r) {
    var t = iso(today()), f = TD.fruits.filter(function (x) { return x.id === r[0]; })[0], pa = TD.pantry.filter(function (x) { return x.id === r[0]; })[0];
    db.products.push({ id: r[0], name: (f || pa).name, cat: f ? "fructe" : "camara", unit: r[1], unitKg: r[2], cost: r[3], priceShelf: r[4], priceOnline: r[5], shelfDays: r[6], minMargin: null, active: true, sku: "IT-" + (100 + db.products.length), plu: String(10001 + db.products.length) });
    if (r[7] > 0) {
      var rec = addDays(t, -r[8]);
      db.lots.push({ id: uid("L"), pid: r[0], qty: r[7], qty0: r[7], cost: r[3], received: rec, expires: addDays(rec, r[6]) });
    }
  }
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || db.ver !== VER) seed();
    // câmpuri adăugate ulterior: se completează fără să se piardă datele deja introduse
    var st = db.settings;
    if (st.promoMinValue == null) st.promoMinValue = 100;   // alertă doar dacă lotul valorează cel puțin atât (lei, la cost)
    if (st.promoPct == null) st.promoPct = 20;              // reducerea propusă la promoție
    if (st.newMargin == null) st.newMargin = 40;            // marja folosită la prețul propus pentru un produs nou
    db.promos = db.promos || {}; db.aliases = db.aliases || {};
    if (st.leadDays == null) st.leadDays = 3;       // zile de la comandă până ajunge marfa de la furnizor
    if (st.coverDays == null) st.coverDays = 7;     // pentru câte zile de vânzare se comandă
    if (st.pinAdmin == null) st.pinAdmin = ""; if (st.pinGest == null) st.pinGest = "";
    if (!db.baseRate) {                             // ritm de vânzare demonstrativ, până se strâng vânzări reale
      db.baseRate = {}; TD.seed.forEach(function (r) { db.baseRate[r[0]] = r2((r[7] || 20) / Math.max(4, Math.min(r[6], 30)) * 0.8); });
    }
    db.products.forEach(function (p, i) { if (!p.plu) p.plu = String(10001 + i); });
    // produse adăugate ulterior în catalogul de pornire: intră în gestiune fără resetarea datelor
    var added = 0; TD.seed.forEach(function (r) { if (!product(r[0])) { addSeed(r); added++; } });
    if (added) save();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }

  /* ---------- Produse și stoc ---------- */
  function product(id) { return db.products.filter(function (p) { return p.id === id; })[0]; }
  function lotsOf(pid, channel, minExp) {
    var min = channel === "online" ? db.settings.minDaysOnline : 0;
    return db.lots.filter(function (l) { return l.pid === pid && l.qty > 0 && (channel === "all" || daysLeft(l) >= min) && (!minExp || l.expires >= minExp); })
      .sort(function (a, b) { return a.expires < b.expires ? -1 : a.expires > b.expires ? 1 : 0; }); // FEFO: iese întâi ce expiră întâi
  }
  function stock(pid, channel, minExp) { return r2(lotsOf(pid, channel || "online", minExp).reduce(function (a, l) { return a + l.qty; }, 0)); }
  function avgCost(pid) {
    var ls = lotsOf(pid, "magazin"), q = 0, v = 0;
    ls.forEach(function (l) { q += l.qty; v += l.qty * l.cost; });
    return q ? v / q : product(pid).cost;
  }
  function minMargin(p) { return p.minMargin == null ? db.settings.minMargin : p.minMargin; }
  /* cel mai mic preț (cu TVA) la care marja minimă e respectată */
  function floorPrice(p) { return r2(avgCost(p.id) / (1 - minMargin(p) / 100) * (1 + db.settings.vat / 100)); }
  function margin(price, cost) { var net = price / (1 + db.settings.vat / 100); return net ? (net - cost) / net * 100 : 0; }
  /* ---------- Promoții pe marfa care se apropie de expirare ---------- */
  function promoOf(pid) {
    var pr = db.promos[pid]; if (!pr) return null;
    if (pr.until < iso(today()) || stock(pid, "magazin") <= 0) { delete db.promos[pid]; save(); return null; }
    return pr;
  }
  /* cea mai mare reducere care încă respectă marja minimă */
  /* promoțiile pe marfa aproape expirată pot coborî până la costul de achiziție (cu TVA), nu mai jos */
  function costFloor(p) { return r2(avgCost(p.id) * (1 + db.settings.vat / 100)); }
  function maxPromoPct(p) { return Math.max(0, Math.floor((1 - costFloor(p) / Math.min(p.priceOnline, p.priceShelf)) * 100)); }
  function priceOf(p, channel) {
    var base = channel === "magazin" ? p.priceShelf : p.priceOnline, pr = promoOf(p.id);
    return pr ? r2(Math.min(base, Math.max(base * (1 - pr.pct / 100), costFloor(p)))) : base;
  }
  function setPromo(pid, pct, until) { var p = product(pid); pct = Math.min(+pct, maxPromoPct(p)); if (pct <= 0) return null; db.promos[pid] = { pct: pct, until: until, at: iso(today()) }; save(); return db.promos[pid]; }
  function clearPromo(pid) { delete db.promos[pid]; save(); }
  /* loturi mari care se apropie de expirare: candidate la promoție */
  function alerts() {
    return db.lots.filter(function (l) { var s = lotState(l); return l.qty > 0 && (s === "repede" || s === "doar-magazin") && l.qty * l.cost >= db.settings.promoMinValue; })
      .sort(function (a, b) { return a.expires < b.expires ? -1 : 1; })
      .map(function (l) { var p = product(l.pid), mx = maxPromoPct(p); return { lot: l, product: p, days: daysLeft(l), value: r2(l.qty * l.cost), maxPct: mx, suggest: Math.min(mx, db.settings.promoPct), promo: promoOf(l.pid) }; });
  }
  function lotState(l) {
    var d = daysLeft(l), life = Math.max(1, Math.round((new Date(l.expires) - new Date(l.received)) / DAY));
    if (d < 0) return "expirat";
    if (d < db.settings.minDaysOnline) return "doar-magazin";
    if (d / life * 100 <= db.settings.warnPct) return "repede";
    return "ok";
  }

  function move(pid, lotId, qty, type, ref, cost) { db.movements.push({ id: uid("M"), at: new Date().toISOString(), pid: pid, lotId: lotId, qty: r2(qty), type: type, ref: ref || "", value: r2(qty * cost) }); }
  function receive(o) {
    var p = product(o.pid), rec = o.received || iso(today());
    var lot = { id: uid("L"), pid: o.pid, qty: +o.qty, qty0: +o.qty, cost: +o.cost, received: rec, expires: o.expires || addDays(rec, +(o.shelfDays || p.shelfDays)), doc: o.doc || "" };
    db.lots.push(lot); p.cost = +o.cost;
    move(o.pid, lot.id, +o.qty, "recepție", o.doc, +o.cost); save(); return lot;
  }
  /* scade din stoc în ordinea expirării; întoarce costul mărfii ieșite */
  function consume(pid, qty, type, ref, channel, minExp, picks) {
    var left = qty, cost = 0;
    lotsOf(pid, channel, minExp).forEach(function (l) {
      if (left <= 0) return;
      var take = Math.min(l.qty, left); l.qty = r2(l.qty - take); left = r2(left - take); cost += take * l.cost;
      move(pid, l.id, -take, type, ref, l.cost);
      if (picks) picks.push({ pid: pid, lotId: l.id, qty: take });
    });
    if (left > 0.0001) throw new Error("Stoc insuficient: " + product(pid).name);
    return r2(cost);
  }
  var REASONS = ["expirat", "lovit sau stricat", "uscare / scădere în greutate", "degustare", "lipsă la numărătoare", "alt motiv"];
  /* inventar: aduce stocul din sistem la cantitatea numărată; diferența se înregistrează ca mișcare */
  function inventory(pid, counted) {
    var p = product(pid), have = stock(pid, "all"), diff = r2(counted - have);
    if (Math.abs(diff) < 0.001) return 0;
    if (diff < 0) consume(pid, -diff, "inventar", "lipsă la numărătoare", "all");
    else {
      var ls = lotsOf(pid, "magazin"), l = ls[ls.length - 1];
      if (l) l.qty = r2(l.qty + diff);
      else { var t = iso(today()); l = { id: uid("L"), pid: pid, qty: diff, qty0: diff, cost: p.cost, received: t, expires: addDays(t, p.shelfDays), doc: "inventar" }; db.lots.push(l); }
      move(pid, l.id, diff, "inventar", "plus la numărătoare", l.cost);
    }
    save(); return diff;
  }
  /* cât se vinde pe zi: vânzările reale din ultimele 14 zile sau, până se strâng, ritmul demonstrativ */
  function salesRate(pid) {
    var from = new Date(Date.now() - 14 * DAY).toISOString(), sold = 0;
    db.movements.forEach(function (m) { if (m.pid === pid && (m.type === "online" || m.type === "magazin") && m.at >= from) sold += -m.qty; });
    return Math.max(r2(sold / 14), db.baseRate[pid] || 0);
  }
  /* propunere de comandă la furnizor */
  function reorder() {
    var s = db.settings;
    return db.products.filter(function (p) { return p.active; }).map(function (p) {
      var rate = salesRate(p.id), have = stock(p.id, "magazin"), cover = Math.min(s.coverDays, Math.max(1, Math.floor(p.shelfDays * 0.7)));
      var need = rate * (s.leadDays + cover) - have, qty = need <= 0 ? 0 : p.unit === "kg" ? Math.ceil(need * 2) / 2 : Math.ceil(need);
      return { product: p, rate: rate, stock: have, daysLeft: rate ? r2(have / rate) : null, cover: cover, qty: qty, cost: r2(qty * p.cost) };
    });
  }
  /* cantitate ținută pentru comenzi online încă nepredate */
  function reserved(pid) {
    var q = 0; db.orders.forEach(function (o) { if (o.channel === "online" && (o.status === "nouă" || o.status === "pregătită")) (o.picks || []).forEach(function (k) { if (k.pid === pid) q += k.qty; }); });
    return r2(q);
  }
  function setStatus(id, status) {
    var o = db.orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    if (status === "anulată" && o.status !== "anulată") {       // marfa se întoarce în loturile din care a fost luată
      (o.picks || []).forEach(function (k) { var l = db.lots.filter(function (x) { return x.id === k.lotId; })[0]; if (l) { l.qty = r2(l.qty + k.qty); move(k.pid, l.id, k.qty, "anulare", o.id, l.cost); } });
      o.picks = [];
    }
    o.status = status; save();
  }
  /* cod scanat la casă: lot, cod de produs, PLU sau etichetă de cântar (2x PPPPP GGGGG C) */
  function findByCode(code) {
    code = String(code || "").trim().toUpperCase(); if (!code) return null;
    var lot = db.lots.filter(function (l) { return l.id.toUpperCase() === code && l.qty > 0; })[0];
    if (lot) return { pid: lot.pid, qty: null };
    if (/^2\d{12}$/.test(code)) { var pw = db.products.filter(function (p) { return p.plu === code.slice(2, 7); })[0]; if (pw) return { pid: pw.id, qty: +code.slice(7, 12) / 1000 }; }
    var p = db.products.filter(function (x) { return x.sku.toUpperCase() === code || x.plu === code; })[0];
    return p ? { pid: p.id, qty: null } : null;
  }
  function writeOff(lotId, qty, note) {
    var l = db.lots.filter(function (x) { return x.id === lotId; })[0]; if (!l) return;
    var q = Math.min(l.qty, qty == null ? l.qty : +qty); l.qty = r2(l.qty - q);
    move(l.pid, l.id, -q, "pierdere", note || "", l.cost); save();
  }

  /* ---------- Pachete: compoziția se face doar din ce este în stoc ---------- */
  function sizeOf(sid) { return TD.sizes.filter(function (s) { return s.id === sid; })[0]; }
  function collection(cid) { return TD.collections.filter(function (c) { return c.id === cid; })[0]; }
  function packPrice(cid, sid) { return db.settings.sizes[sid] + (collection(cid).extra || 0); }
  function compose(cid, sid, n, due) {
    var c = collection(cid), s = sizeOf(sid), each = s.kg / s.count, lines = [], kg = 0, cost = 0; n = n || 1;
    c.fruits.forEach(function (fid) {
      if (lines.length >= s.count) return;
      var p = product(fid); if (!p || !p.active) return;
      var q = p.unit === "kg" ? Math.max(0.25, Math.round(each / 0.25) * 0.25) : Math.max(1, Math.round(each / p.unitKg));
      if (stock(fid, "online", due) < q * n) return;
      lines.push({ pid: fid, qty: q, name: p.name, unit: p.unit, step: p.unit === "kg" ? 0.25 : 1, w: p.unitKg });
    });
    // completează până la greutatea țintă, adăugând pe rând câte puțin din fiecare fruct aflat în stoc
    var sum = function () { return lines.reduce(function (a, l) { return a + l.qty * l.w; }, 0); }, grew = true;
    while (grew && sum() < s.kg * 0.97) {
      grew = false;
      lines.forEach(function (l) {
        if (sum() + l.step * l.w > s.kg * 1.04) return;
        if (stock(l.pid, "online", due) >= (l.qty + l.step) * n) { l.qty = r2(l.qty + l.step); grew = true; }
      });
    }
    kg = sum(); lines.forEach(function (l) { cost += l.qty * avgCost(l.pid); });
    var price = packPrice(cid, sid);
    return { ok: lines.length >= Math.ceil(s.count * 0.8), lines: lines, kg: r2(kg), cost: r2(cost), price: price, margin: margin(price, cost) };
  }
  function available(cid) { return TD.sizes.some(function (s) { return compose(cid, s.id).ok; }); }

  /* ---------- Cutia compusă de client: discount progresiv, fără să coboare sub marja minimă ---------- */
  function quoteCustom(lines) {
    var sub = 0; lines.forEach(function (l) { sub += priceOf(product(l.pid), "online") * l.qty; });
    var tiers = db.settings.tiers.slice().sort(function (a, b) { return a.min - b.min; }), pct = 0, next = null;
    tiers.forEach(function (t) { if (sub >= t.min) pct = t.pct; else if (!next) next = t; });
    var total = 0, out = lines.map(function (l) {
      var p = product(l.pid), full = priceOf(p, "online"), fl = floorPrice(p);
      var unit = Math.min(full, Math.max(r2(full * (1 - pct / 100)), fl));
      total += unit * l.qty;
      return { pid: l.pid, qty: l.qty, name: p.name, unit: p.unit, full: full, price: r2(unit), capped: unit > r2(full * (1 - pct / 100)) + 0.001 };
    });
    return { lines: out, subtotal: r2(sub), pct: pct, total: r2(total), discount: r2(sub - total), next: next, kg: r2(lines.reduce(function (a, l) { return a + l.qty * product(l.pid).unitKg; }, 0)) };
  }

  /* produse din cămară puse lângă un pachet */
  function extrasOf(it) { return (it.extras || []).filter(function (e) { return product(e.pid) && e.qty > 0; }); }
  function extrasTotal(it) { return r2(extrasOf(it).reduce(function (a, e) { return a + priceOf(product(e.pid), "online") * e.qty; }, 0)); }
  function itemPrice(it) { return it.type === "custom" ? quoteCustom(it.lines).total : r2(packPrice(it.cid, it.sid) + extrasTotal(it)); }
  function itemLines(it, due) { return it.type === "custom" ? it.lines : compose(it.cid, it.sid, it.qty, due).lines.concat(extrasOf(it).map(function (e) { return { pid: e.pid, qty: e.qty, name: product(e.pid).name }; })); }

  /* ---------- Comenzi ---------- */
  function placeOrder(items, customer, pay, delivery) {
    var need = {}, problem = null;
    // marfa se ține din loturi care sunt încă bune în ziua livrării; pachetele se compun din ce va fi bun atunci
    var due = ""; if (delivery !== "ridicare") items.forEach(function (it) { if (it.dateIso && it.dateIso > due) due = it.dateIso; });
    items.forEach(function (it) {
      if (it.type !== "custom" && !compose(it.cid, it.sid, it.qty, due).ok) problem = collection(it.cid).name + " nu mai este disponibil în această mărime" + (due ? " pentru ziua aleasă." : ".");
      itemLines(it, due).forEach(function (l) { need[l.pid] = (need[l.pid] || 0) + l.qty * it.qty; });
    });
    Object.keys(need).forEach(function (pid) { if (stock(pid, "online", due) < need[pid] - 0.0001) problem = problem || "Stoc insuficient pentru " + product(pid).name + (due ? " la data livrării. Alege ridicarea din magazin sau scoate produsul din coș." : "."); });
    if (problem) return { error: problem };
    var no = "IT-" + (++db.orderNo), sub = 0, cost = 0, rows = [], picks = [];
    items.forEach(function (it) {
      var price = itemPrice(it), lines = itemLines(it, due), c = 0;
      lines.forEach(function (l) { c += consume(l.pid, l.qty * it.qty, "online", no, "online", due, picks); });
      sub += price * it.qty; cost += c;
      rows.push({ label: it.type === "custom" ? (it.side ? "Din cămară" : "Cutia mea") : collection(it.cid).name + " · " + sizeOf(it.sid).name, qty: it.qty, price: price, lines: lines, msg: it.msg || "", date: it.date || "" });
    });
    var ship = delivery === "ridicare" || sub >= db.settings.freeShipping ? 0 : db.settings.shipping;
    var o = { id: no, at: new Date().toISOString(), channel: "online", customer: customer, pay: pay, delivery: delivery, rows: rows, picks: picks, due: due, subtotal: r2(sub), ship: ship, total: r2(sub + ship), cost: r2(cost), status: "nouă" };
    db.orders.unshift(o); save(); return { order: o };
  }
  /* vânzare la raft (casa din magazin) */
  function sell(lines, pay) {
    for (var i = 0; i < lines.length; i++) if (stock(lines[i].pid, "magazin") < lines[i].qty) return { error: "Stoc insuficient pentru " + product(lines[i].pid).name + "." };
    var no = "BF-" + (++db.orderNo), sub = 0, cost = 0, rows = [];
    lines.forEach(function (l) { var p = product(l.pid); cost += consume(l.pid, l.qty, "magazin", no, "magazin"); var pr = priceOf(p, "magazin"); sub += pr * l.qty; rows.push({ label: p.name, qty: l.qty, price: pr, lines: [] }); });
    var o = { id: no, at: new Date().toISOString(), channel: "magazin", customer: {}, pay: pay, rows: rows, subtotal: r2(sub), ship: 0, total: r2(sub), cost: r2(cost), status: "încasată" };
    db.orders.unshift(o); save(); return { order: o };
  }

  load();
  window.S = {
    get db() { return db; }, save: save, reset: function () { seed(); }, today: function () { return iso(today()); }, addDays: addDays, daysLeft: daysLeft, r2: r2,
    product: product, lotsOf: lotsOf, stock: stock, avgCost: avgCost, floorPrice: floorPrice, minMargin: minMargin, margin: margin, lotState: lotState,
    receive: receive, writeOff: writeOff, REASONS: REASONS, inventory: inventory, salesRate: salesRate, reorder: reorder, reserved: reserved, setStatus: setStatus, findByCode: findByCode, compose: compose, available: available, packPrice: packPrice, quoteCustom: quoteCustom,
    promoOf: promoOf, costFloor: costFloor, maxPromoPct: maxPromoPct, priceOf: priceOf, setPromo: setPromo, clearPromo: clearPromo, alerts: alerts,
    extrasOf: extrasOf, extrasTotal: extrasTotal, itemPrice: itemPrice, placeOrder: placeOrder, sell: sell, sizeOf: sizeOf, collection: collection
  };
})();
