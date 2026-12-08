/* iTaste — panoul de gestiune (prototip, date în browser). Toată logica de stoc/preț este în store.js. */
(function () {
  "use strict";
  var TD = window.TD, S = window.S, root = document.getElementById("adm"), tab = (location.hash || "#panou").slice(1), open = {}, pos = {};
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var lei = function (n) { return (Math.round(n * 100) / 100).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " lei"; };
  var num = function (n) { return String(Math.round(n * 100) / 100).replace(".", ","); };
  var pc = function (n) { return Math.round(n) + "%"; };
  var dmy = function (s) { return s.slice(8, 10) + "." + s.slice(5, 7) + "." + s.slice(0, 4); };
  var TABS = [["panou", "Panou"], ["stoc", "Stoc și loturi"], ["receptie", "Recepție marfă"], ["produse", "Produse și prețuri"], ["pachete", "Pachete"], ["comenzi", "Comenzi"], ["casa", "Casă magazin"], ["setari", "Setări"], ["export", "Export"]];
  var STATE = { ok: ["În termen", "ok"], repede: ["De vândut repede", "warn"], "doar-magazin": ["Doar la raft", "warn"], expirat: ["Expirat", "bad"] };
  function db() { return S.db; }
  function chip(t, k) { return '<span class="tag ' + (k || "") + '">' + esc(t) + "</span>"; }
  function allLots(pid) { return db().lots.filter(function (l) { return l.qty > 0 && (!pid || l.pid === pid); }).sort(function (a, b) { return a.expires < b.expires ? -1 : 1; }); }
  function flash(m, bad) { var f = document.getElementById("flash"); f.textContent = m; f.className = "flash on" + (bad ? " bad" : ""); clearTimeout(flash.t); flash.t = setTimeout(function () { f.className = "flash"; }, 3500); }

  /* ---------- Panou ---------- */
  function vPanou() {
    var lots = allLots(), val = 0, exp = [], soon = [], out = [];
    lots.forEach(function (l) { val += l.qty * l.cost; var st = S.lotState(l); if (st === "expirat") exp.push(l); else if (st !== "ok") soon.push(l); });
    db().products.forEach(function (p) { if (p.active && S.stock(p.id, "online") <= 0) out.push(p); });
    var t = S.today(), today = db().orders.filter(function (o) { return o.at.slice(0, 10) === new Date().toISOString().slice(0, 10); });
    var on = 0, mg = 0, cost = 0; today.forEach(function (o) { if (o.channel === "online") on += o.subtotal; else mg += o.subtotal; cost += o.cost; });
    var net = (on + mg) / (1 + db().settings.vat / 100), noi = db().orders.filter(function (o) { return o.status === "nouă"; }).length;
    var packsOff = []; TD.collections.forEach(function (c) { TD.sizes.forEach(function (s) { if (!S.compose(c.id, s.id).ok) packsOff.push(c.name + " · " + s.name); }); });
    var loss = 0; db().movements.forEach(function (m) { if (m.type === "pierdere") loss += -m.value; });
    return '<div class="kpis">' +
      kpi("Valoare stoc (la cost)", lei(val), lots.length + " loturi active") +
      kpi("Vânzări azi", lei(on + mg), "online " + lei(on) + " · magazin " + lei(mg)) +
      kpi("Marjă brută azi", net ? pc((net - cost) / net * 100) : "—", "țintă minimă " + db().settings.minMargin + "%") +
      kpi("Comenzi de pregătit", noi, noi ? "vezi fila Comenzi" : "nimic în așteptare") +
      kpi("Pierderi înregistrate", lei(loss), "marfă scoasă din stoc") + "</div>" +
      '<div class="acols">' +
      panel("Expirate — de scos din stoc", exp.length ? exp.map(function (l) { return row3(S.product(l.pid).name, num(l.qty) + " " + S.product(l.pid).unit + " · expirat " + dmy(l.expires), '<button class="abtn sm" data-off="' + l.id + '">Scoate</button>'); }).join("") : empty("Niciun lot expirat.")) +
      panel("De vândut repede", soon.length ? soon.map(function (l) { var d = S.daysLeft(l); return row3(S.product(l.pid).name, num(l.qty) + " " + S.product(l.pid).unit + " · " + (d === 0 ? "expiră azi" : "mai are " + d + (d === 1 ? " zi" : " zile")), chip(STATE[S.lotState(l)][0], "warn")); }).join("") : empty("Tot stocul e în termen.")) +
      panel("Fără stoc pentru online", out.length ? out.map(function (p) { return row3(p.name, "nu apare pe site și nu intră în pachete", '<a class="abtn sm" href="#receptie" data-rec="' + p.id + '">Recepție</a>'); }).join("") : empty("Toate produsele active au stoc.")) +
      panel("Pachete indisponibile azi", packsOff.length ? packsOff.map(function (x) { return row3(x, "fructe insuficiente în stoc", ""); }).join("") : empty("Toate pachetele pot fi vândute.")) +
      "</div>";
  }
  function kpi(l, v, s) { return '<div class="kpi"><span>' + esc(l) + "</span><b>" + v + "</b><small>" + esc(s) + "</small></div>"; }
  function panel(t, inner) { return '<section class="apanel"><h3>' + esc(t) + "</h3>" + inner + "</section>"; }
  function row3(a, b, c) { return '<div class="arow"><div><b>' + esc(a) + "</b><small>" + esc(b) + "</small></div><div>" + c + "</div></div>"; }
  function empty(t) { return '<p class="amuted">' + esc(t) + "</p>"; }

  /* ---------- Stoc ---------- */
  function vStoc() {
    return '<p class="amuted">Stocul iese automat în ordinea expirării (primul care expiră, primul vândut). Un lot se vinde online doar dacă mai are cel puțin ' + db().settings.minDaysOnline + " zile; după aceea rămâne doar pentru raft.</p>" +
      '<div class="atable"><table><thead><tr><th>Produs</th><th class="r">Stoc total</th><th class="r">Vandabil online</th><th class="r">Cost mediu</th><th class="r">Valoare</th><th>Prima expirare</th><th></th></tr></thead><tbody>' +
      db().products.map(function (p) {
        var ls = allLots(p.id), tot = ls.reduce(function (a, l) { return a + l.qty; }, 0), on = S.stock(p.id, "online"), val = ls.reduce(function (a, l) { return a + l.qty * l.cost; }, 0);
        var worst = ls.length ? S.lotState(ls[0]) : null;
        var out = "<tr" + (tot ? "" : ' class="dim"') + "><td><b>" + esc(p.name) + "</b><small>" + esc(p.sku) + " · " + (p.cat === "fructe" ? "fructe" : "cămară") + '</small></td><td class="r">' + num(tot) + " " + p.unit + '</td><td class="r">' + num(on) + " " + p.unit + '</td><td class="r">' + lei(S.avgCost(p.id)) + '</td><td class="r">' + lei(val) + "</td><td>" + (ls.length ? dmy(ls[0].expires) + " " + chip(STATE[worst][0], STATE[worst][1]) : chip("Fără stoc", "bad")) + '</td><td class="r">' + (ls.length ? '<button class="abtn sm" data-open="' + p.id + '">' + (open[p.id] ? "Ascunde" : ls.length + (ls.length === 1 ? " lot" : " loturi")) + "</button>" : "") + "</td></tr>";
        if (open[p.id]) out += ls.map(function (l) { var st = S.lotState(l), d = S.daysLeft(l); return '<tr class="sub"><td>Lot ' + esc(l.id) + (l.doc ? " · " + esc(l.doc) : "") + "<small>recepționat " + dmy(l.received) + '</small></td><td class="r">' + num(l.qty) + " / " + num(l.qty0) + " " + p.unit + '</td><td></td><td class="r">' + lei(l.cost) + '</td><td class="r">' + lei(l.qty * l.cost) + "</td><td>" + dmy(l.expires) + " (" + (d < 0 ? "acum " + -d + " zile" : d + " zile") + ") " + chip(STATE[st][0], STATE[st][1]) + '</td><td class="r"><button class="abtn sm" data-off="' + l.id + '">Scoate ca pierdere</button></td></tr>'; }).join("");
        return out;
      }).join("") + "</tbody></table></div>";
  }

  /* ---------- Recepție ---------- */
  function vReceptie() {
    var pre = vReceptie.pid || db().products[0].id, p = S.product(pre);
    return '<div class="acols"><form class="apanel aform" id="f-rec"><h3>Intrare nouă în stoc</h3>' +
      fld("Produs", '<select name="pid">' + db().products.map(function (x) { return '<option value="' + x.id + '"' + (x.id === pre ? " selected" : "") + ">" + esc(x.name) + " (" + x.unit + ")</option>"; }).join("") + "</select>") +
      '<div class="two">' + fld("Cantitate", '<input name="qty" type="number" step="0.01" min="0.01" required>') + fld("Cost achiziție / unitate, fără TVA", '<input name="cost" type="number" step="0.01" min="0" value="' + p.cost + '" required>') + "</div>" +
      '<div class="two">' + fld("Data recepției", '<input name="received" type="date" value="' + S.today() + '" required>') + fld("Valabilitate (zile)", '<input name="shelfDays" type="number" min="1" value="' + p.shelfDays + '" required>') + "</div>" +
      fld("Document (factură / aviz)", '<input name="doc" placeholder="ex. F 1234 / 08.12.2026">') +
      '<button class="abtn primary">Înregistrează recepția</button><p class="amuted">Data expirării se calculează din data recepției plus valabilitatea. Costul introdus devine noul cost de achiziție al produsului.</p></form>' +
      panel("Ultimele recepții", db().movements.filter(function (m) { return m.type === "recepție"; }).slice(-8).reverse().map(function (m) { return row3(S.product(m.pid).name, num(m.qty) + " " + S.product(m.pid).unit + " · " + new Date(m.at).toLocaleString("ro-RO") + (m.ref ? " · " + m.ref : ""), lei(m.value)); }).join("") || empty("Nicio recepție înregistrată încă.")) + "</div>";
  }
  function fld(l, inner) { return "<label><span>" + esc(l) + "</span>" + inner + "</label>"; }

  /* ---------- Produse și prețuri ---------- */
  function vProduse() {
    var inp = function (p, k, step) { return '<input class="cell" type="number" step="' + (step || "0.01") + '" data-p="' + p.id + '" data-k="' + k + '" value="' + (p[k] == null ? "" : p[k]) + '"' + (k === "minMargin" ? ' placeholder="' + db().settings.minMargin + '"' : "") + ">"; };
    return '<p class="amuted">Costul este fără TVA; prețurile de vânzare includ TVA ' + db().settings.vat + "%. „Preț minim” este cel mai mic preț la care marja minimă e respectată — niciun discount de pe site nu coboară sub el.</p>" +
      '<div class="atable"><table><thead><tr><th>Produs</th><th>Unit.</th><th class="r">Cost achiziție</th><th class="r">Preț raft</th><th class="r">Marjă raft</th><th class="r">Preț online</th><th class="r">Marjă online</th><th class="r">Marjă min. %</th><th class="r">Preț minim</th><th class="r">Valab. zile</th><th>Activ</th></tr></thead><tbody>' +
      db().products.map(function (p) {
        var c = S.avgCost(p.id), fl = S.floorPrice(p), ms = S.margin(p.priceShelf, c), mo = S.margin(p.priceOnline, c), mm = S.minMargin(p);
        return "<tr><td><b>" + esc(p.name) + "</b><small>" + esc(p.sku) + '</small></td><td>' + p.unit + '</td><td class="r">' + inp(p, "cost") + '</td><td class="r">' + inp(p, "priceShelf") + '</td><td class="r">' + chip(pc(ms), ms < mm ? "bad" : "ok") + '</td><td class="r">' + inp(p, "priceOnline") + '</td><td class="r">' + chip(pc(mo), mo < mm ? "bad" : "ok") + '</td><td class="r">' + inp(p, "minMargin", "1") + '</td><td class="r">' + lei(fl) + '</td><td class="r">' + inp(p, "shelfDays", "1") + '</td><td><input type="checkbox" data-p="' + p.id + '" data-k="active"' + (p.active ? " checked" : "") + "></td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<form class="apanel aform" id="f-prod" style="margin-top:20px"><h3>Produs nou</h3><div class="four">' +
      fld("Denumire", '<input name="name" required>') + fld("Categorie", '<select name="cat"><option value="fructe">Fructe proaspete</option><option value="camara">Cămară</option></select>') + fld("Unitate", '<select name="unit"><option value="buc">bucată</option><option value="kg">kg</option></select>') + fld("Greutate / unitate (kg)", '<input name="unitKg" type="number" step="0.01" value="0.2" required>') +
      fld("Cost achiziție", '<input name="cost" type="number" step="0.01" required>') + fld("Preț raft", '<input name="priceShelf" type="number" step="0.01" required>') + fld("Preț online", '<input name="priceOnline" type="number" step="0.01" required>') + fld("Valabilitate (zile)", '<input name="shelfDays" type="number" value="7" required>') +
      '</div><button class="abtn primary">Adaugă produsul</button></form>';
  }

  /* ---------- Pachete ---------- */
  function vPachete() {
    return '<p class="amuted">Compoziția fiecărui pachet se calculează automat din fructele aflate în stoc, în ordinea de prioritate a colecției. Dacă mai puțin de 80% din soiuri sunt disponibile, pachetul dispare de pe site.</p>' +
      '<div class="atable"><table><thead><tr><th>Colecție · mărime</th><th>Stare</th><th>Compoziție azi</th><th class="r">Greutate</th><th class="r">Cost marfă</th><th class="r">Preț</th><th class="r">Marjă</th></tr></thead><tbody>' +
      TD.collections.map(function (c) { return TD.sizes.map(function (s) {
        var x = S.compose(c.id, s.id);
        return "<tr" + (x.ok ? "" : ' class="dim"') + "><td><b>" + esc(c.name) + "</b><small>" + esc(s.name) + " · țintă ~" + s.kg + " kg</small></td><td>" + chip(x.ok ? "Pe site" : "Indisponibil", x.ok ? "ok" : "bad") + "</td><td><small>" + x.lines.map(function (l) { return num(l.qty) + " " + l.unit + " " + esc(l.name); }).join(", ") + '</small></td><td class="r">' + num(x.kg) + ' kg</td><td class="r">' + lei(x.cost) + '</td><td class="r">' + lei(x.price) + '</td><td class="r">' + chip(pc(x.margin), x.margin < db().settings.minMargin ? "bad" : "ok") + "</td></tr>";
      }).join(""); }).join("") + "</tbody></table></div>";
  }

  /* ---------- Comenzi ---------- */
  function vComenzi() {
    var ST = ["nouă", "pregătită", "expediată", "livrată", "anulată"];
    if (!db().orders.length) return empty("Nicio comandă încă. Plasează una de pe site sau vinde din fila „Casă magazin”.");
    return '<div class="atable"><table><thead><tr><th>Nr.</th><th>Data</th><th>Canal</th><th>Client</th><th>Conținut</th><th class="r">Total</th><th class="r">Marjă</th><th>Plată</th><th>Stare</th></tr></thead><tbody>' +
      db().orders.map(function (o) {
        var net = o.subtotal / (1 + db().settings.vat / 100), m = net ? (net - o.cost) / net * 100 : 0, c = o.customer || {};
        return "<tr><td><b>" + esc(o.id) + "</b></td><td>" + new Date(o.at).toLocaleString("ro-RO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "</td><td>" + chip(o.channel, o.channel === "online" ? "ok" : "") + "</td><td>" + esc(c.name || "—") + "<small>" + esc(o.delivery === "ridicare" ? "ridicare din magazin" : c.address || "") + "</small></td><td><small>" + o.rows.map(function (r) { return r.qty + " × " + esc(r.label) + (r.lines.length ? " (" + r.lines.map(function (l) { return num(l.qty) + " " + esc(l.name || S.product(l.pid).name); }).join(", ") + ")" : "") + (r.msg ? " · mesaj: „" + esc(r.msg) + "”" : ""); }).join("<br>") + '</small></td><td class="r">' + lei(o.total) + '</td><td class="r">' + pc(m) + "</td><td>" + esc(o.pay) + "</td><td>" + (o.channel === "online" ? '<select data-ord="' + o.id + '">' + ST.map(function (s) { return "<option" + (s === o.status ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select>" : chip(o.status, "ok")) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ---------- Casă magazin ---------- */
  function vCasa() {
    var prods = db().products.filter(function (p) { return p.active && S.stock(p.id, "magazin") > 0; }), tot = 0;
    var lines = Object.keys(pos).filter(function (k) { return pos[k] > 0; }).map(function (k) { var p = S.product(k); tot += p.priceShelf * pos[k]; return row3(p.name, num(pos[k]) + " " + p.unit + " × " + lei(p.priceShelf), lei(p.priceShelf * pos[k]) + ' <button class="abtn sm" data-pos="' + k + '" data-d="-1">−</button>'); });
    return '<div class="acols wide"><section class="apanel"><h3>Atinge un produs ca să-l adaugi</h3><div class="posgrid">' + prods.map(function (p) { return '<button class="posbtn" data-pos="' + p.id + '" data-d="1"><b>' + esc(p.name) + "</b><span>" + lei(p.priceShelf) + " / " + p.unit + "</span><small>stoc " + num(S.stock(p.id, "magazin")) + "</small></button>"; }).join("") + "</div></section>" +
      '<section class="apanel"><h3>Bon curent</h3>' + (lines.join("") || empty("Niciun produs pe bon.")) + '<div class="arow total"><div><b>Total</b></div><div><b>' + lei(tot) + '</b></div></div><div class="two"><button class="abtn primary" data-sell="numerar"' + (tot ? "" : " disabled") + '>Încasează numerar</button><button class="abtn primary" data-sell="card"' + (tot ? "" : " disabled") + '>Încasează card</button></div><p class="amuted">Vânzarea scade stocul la prețul de raft. Bonul fiscal nu se tipărește încă: legătura cu casa de marcat se face după ce alegem modelul.</p></section></div>';
  }

  /* ---------- Setări ---------- */
  function vSetari() {
    var s = db().settings, n = function (k, l, step) { return fld(l, '<input type="number" step="' + (step || "1") + '" data-set="' + k + '" value="' + s[k] + '">'); };
    return '<div class="acols"><section class="apanel aform"><h3>Profitabilitate și valabilitate</h3>' +
      n("minMargin", "Marjă brută minimă (%) — sub ea nu coboară niciun discount") + n("minDaysOnline", "Zile minime rămase ca un lot să se vândă online") + n("warnPct", "Prag „de vândut repede” (% din valabilitate rămasă)") + n("vat", "TVA produse (%)") + "</section>" +
      '<section class="apanel aform"><h3>Discount progresiv — cutia compusă de client</h3>' + s.tiers.map(function (t, i) { return '<div class="two">' + fld("De la valoarea (lei)", '<input type="number" data-tier="' + i + '" data-k="min" value="' + t.min + '">') + fld("Reducere (%)", '<input type="number" data-tier="' + i + '" data-k="pct" value="' + t.pct + '">') + "</div>"; }).join("") + '<p class="amuted">Reducerea se aplică întregii cutii, dar fiecare produs se oprește la prețul lui minim.</p></section>' +
      '<section class="apanel aform"><h3>Prețurile pachetelor și livrarea</h3>' + TD.sizes.map(function (z) { return fld("Preț " + z.name + " (~" + z.kg + " kg), lei cu TVA", '<input type="number" data-size="' + z.id + '" value="' + s.sizes[z.id] + '">'); }).join("") + n("shipping", "Cost livrare curier (lei)") + n("freeShipping", "Livrare gratuită de la (lei)") + "</section>" +
      '<section class="apanel"><h3>Date de test</h3><p class="amuted">Readuce gestiunea la datele demonstrative inițiale. Șterge comenzile, recepțiile și modificările de preț făcute în acest browser.</p><button class="abtn" data-reset>Resetează datele de test</button></section></div>';
  }

  /* ---------- Export ---------- */
  function csv(name, head, rows) {
    var out = [head].concat(rows).map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[";\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + out], { type: "text/csv;charset=utf-8" })); a.download = name + "-" + S.today() + ".csv"; a.click();
  }
  var EXP = {
    produse: function () { csv("produse", ["cod", "denumire", "categorie", "um", "cost_achizitie", "pret_raft", "pret_online", "pret_minim", "valabilitate_zile", "stoc"], db().products.map(function (p) { return [p.sku, p.name, p.cat, p.unit, num(S.avgCost(p.id)), num(p.priceShelf), num(p.priceOnline), num(S.floorPrice(p)), p.shelfDays, num(S.stock(p.id, "all"))]; })); },
    stoc: function () { csv("stoc-loturi", ["lot", "cod", "denumire", "um", "cantitate", "cost_unitar", "valoare", "receptie", "expira", "stare", "document"], allLots().map(function (l) { var p = S.product(l.pid); return [l.id, p.sku, p.name, p.unit, num(l.qty), num(l.cost), num(l.qty * l.cost), l.received, l.expires, STATE[S.lotState(l)][0], l.doc || ""]; })); },
    miscari: function () { csv("miscari-stoc", ["data", "tip", "cod", "denumire", "lot", "cantitate", "valoare_cost", "referinta"], db().movements.map(function (m) { var p = S.product(m.pid); return [m.at, m.type, p.sku, p.name, m.lotId, num(m.qty), num(m.value), m.ref]; })); },
    comenzi: function () { csv("vanzari", ["numar", "data", "canal", "client", "plata", "livrare", "subtotal", "transport", "total", "cost_marfa", "stare"], db().orders.map(function (o) { return [o.id, o.at, o.channel, (o.customer || {}).name || "", o.pay, o.delivery || "", num(o.subtotal), num(o.ship), num(o.total), num(o.cost), o.status]; })); }
  };
  function vExport() {
    return '<p class="amuted">Fișiere CSV (separator punct și virgulă, se deschid direct în Excel) pentru contabilitate sau pentru import în alt program de gestiune.</p><div class="acols">' +
      [["produse", "Nomenclator produse", "coduri, prețuri, preț minim, stoc"], ["stoc", "Stoc pe loturi", "cantități, cost, valoare, date de expirare"], ["miscari", "Mișcări de stoc", "recepții, vânzări, pierderi — fișa de magazie"], ["comenzi", "Vânzări", "comenzi online și vânzări la raft, cu cost și plată"]].map(function (e) { return '<section class="apanel"><h3>' + e[1] + '</h3><p class="amuted">' + e[2] + '</p><button class="abtn" data-exp="' + e[0] + '">Descarcă CSV</button></section>'; }).join("") + "</div>";
  }

  var VIEWS = { panou: vPanou, stoc: vStoc, receptie: vReceptie, produse: vProduse, pachete: vPachete, comenzi: vComenzi, casa: vCasa, setari: vSetari, export: vExport };
  function draw() {
    if (!VIEWS[tab]) tab = "panou";
    document.getElementById("atabs").innerHTML = TABS.map(function (t) { return '<a href="#' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : "") + ">" + t[1] + "</a>"; }).join("");
    root.innerHTML = "<h1>" + esc(TABS.filter(function (t) { return t[0] === tab; })[0][1]) + "</h1>" + VIEWS[tab]();
  }
  window.addEventListener("hashchange", function () { tab = location.hash.slice(1); draw(); window.scrollTo(0, 0); });

  root.addEventListener("click", function (e) {
    var t = e.target.closest("button, a"); if (!t) return; var d = t.dataset;
    if (d.off) { S.writeOff(d.off, null, "scos din gestiune"); flash("Lotul a fost scos din stoc ca pierdere."); draw(); }
    else if (d.open) { open[d.open] = !open[d.open]; draw(); }
    else if (d.rec) { vReceptie.pid = d.rec; }
    else if (d.pos) { var p = S.product(d.pos), n = (pos[d.pos] || 0) + (p.unit === "kg" ? 0.5 : 1) * +d.d; if (n > S.stock(d.pos, "magazin")) return flash("Stoc insuficient.", true); pos[d.pos] = Math.max(0, n); draw(); }
    else if (d.sell) { var r = S.sell(Object.keys(pos).filter(function (k) { return pos[k] > 0; }).map(function (k) { return { pid: k, qty: pos[k] }; }), d.sell); if (r.error) return flash(r.error, true); pos = {}; flash("Vânzare " + r.order.id + " încasată: " + lei(r.order.total)); draw(); }
    else if ("reset" in d) { S.reset(); pos = {}; open = {}; flash("Datele de test au fost resetate."); draw(); }
    else if (d.exp) { EXP[d.exp](); }
  });
  root.addEventListener("change", function (e) {
    var t = e.target, d = t.dataset, s = db().settings;
    if (d.p) { var p = S.product(d.p); p[d.k] = d.k === "active" ? t.checked : t.value === "" ? null : +t.value; if (d.k !== "minMargin" && p[d.k] == null) p[d.k] = 0; S.save(); draw(); flash("Salvat."); }
    else if (d.set) { s[d.set] = +t.value; S.save(); flash("Salvat."); }
    else if (d.tier) { s.tiers[+d.tier][d.k] = +t.value; S.save(); flash("Salvat."); }
    else if (d.size) { s.sizes[d.size] = +t.value; S.save(); flash("Salvat."); }
    else if (d.ord) { db().orders.filter(function (o) { return o.id === d.ord; })[0].status = t.value; S.save(); flash("Stare actualizată."); }
    else if (t.name === "pid" && t.form && t.form.id === "f-rec") { vReceptie.pid = t.value; draw(); }
  });
  root.addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, v = {}; Array.prototype.forEach.call(f.elements, function (el) { if (el.name) v[el.name] = el.value; });
    if (f.id === "f-rec") { var l = S.receive(v); flash("Recepție înregistrată: lot " + l.id + ", expiră " + dmy(l.expires) + "."); draw(); }
    if (f.id === "f-prod") {
      var id = "x-" + Date.now().toString(36);
      db().products.push({ id: id, name: v.name, cat: v.cat, unit: v.unit, unitKg: +v.unitKg, cost: +v.cost, priceShelf: +v.priceShelf, priceOnline: +v.priceOnline, shelfDays: +v.shelfDays, minMargin: null, active: true, sku: "IT-" + (100 + db().products.length) });
      if (v.cat === "camara") TD.pantry.push({ id: id, name: v.name, pack: v.unit, desc: "" });
      S.save(); flash("Produs adăugat. Fă-i recepție ca să apară pe site."); draw();
    }
  });
  draw();
})();
