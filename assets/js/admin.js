/* iTaste — panoul de gestiune (prototip, date în browser). Toată logica de stoc/preț este în store.js. */
(function () {
  "use strict";
  var TD = window.TD, S = window.S, root = document.getElementById("adm"), tab = (location.hash || "#panou").slice(1), open = {}, pos = {};
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var lei = function (n) { return (Math.round(n * 100) / 100).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " lei"; };
  var num = function (n) { return String(Math.round(n * 100) / 100).replace(".", ","); };
  var pc = function (n) { return Math.round(n) + "%"; };
  var dmy = function (s) { return s.slice(8, 10) + "." + s.slice(5, 7) + "." + s.slice(0, 4); };
  var TABS = [["panou", "Panou"], ["stoc", "Stoc și loturi"], ["receptie", "Recepție marfă"], ["inventar", "Inventar"], ["furnizor", "Comandă furnizor"], ["produse", "Produse și prețuri"], ["pachete", "Pachete"], ["comenzi", "Comenzi"], ["casa", "Casă magazin"], ["setari", "Setări"], ["export", "Export"]];
  var STATE = { ok: ["În termen", "ok"], repede: ["De vândut repede", "warn"], "doar-magazin": ["Doar la raft", "warn"], expirat: ["Expirat", "bad"] };
  var inv = null, showNew = false, flt = { q: "", cat: "toate" };
  /* filele sunt grupate pe ce faci de fapt: ce e urgent azi, marfa, catalogul, vânzările, administrarea */
  var GROUPS = [["Azi", ["panou"]], ["Marfă", ["receptie", "stoc", "inventar", "furnizor"]], ["Catalog", ["produse", "pachete"]], ["Vânzări", ["comenzi", "casa"]], ["Administrare", ["setari", "export"]]];
  /* roluri: ce vede fiecare. Parolele reale vin odată cu baza de date; aici e un comutator cu PIN opțional. */
  var ROLES = { admin: ["Administrator", null], gestionar: ["Gestionar", ["panou", "receptie", "stoc", "inventar", "furnizor", "produse", "pachete", "comenzi", "casa"]], vanzator: ["Vânzător", ["panou", "comenzi", "casa"]] };
  var role = "admin"; try { role = sessionStorage.getItem("itaste_role") || "admin"; } catch (e) {} if (!ROLES[role]) role = "admin";
  function can(t) { var a = ROLES[role][1]; return !a || a.indexOf(t) >= 0; }
  var cnt = {}, ro = {};
  var CATS = [["fructe", "Fructe proaspete"]].concat(TD.pantryGroups || []).concat([["altele", "Altele"]]);
  function catOf(p) { if (p.cat === "fructe") return "fructe"; var x = TD.pantry.filter(function (y) { return y.id === p.id; })[0]; return (x && x.group) || "altele"; }
  function needs(p) { var ls = allLots(p.id); return !ls.length || S.lotState(ls[0]) !== "ok"; }
  function pass(p) { return (flt.cat === "toate" || (flt.cat === "atentie" ? needs(p) : catOf(p) === flt.cat)) && (!flt.q || norm(p.name + " " + p.sku).indexOf(norm(flt.q)) >= 0); }
  function filterBar(attention) {
    var used = {}; db().products.forEach(function (p) { used[catOf(p)] = 1; });
    var chips = [["toate", "Toate"]].concat(attention ? [["atentie", "Cer atenție"]] : []).concat(CATS.filter(function (c) { return used[c[0]]; }));
    return '<div class="fbar">' + chips.map(function (c) { return '<button class="fchip" data-fc="' + c[0] + '" aria-pressed="' + (flt.cat === c[0]) + '">' + esc(c[1]) + "</button>"; }).join("") + '<input class="fsearch" type="search" data-fq placeholder="Caută produs sau cod" value="' + esc(flt.q) + '" aria-label="Caută produs"></div>';
  }
  function db() { return S.db; }
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  /* potrivește denumirea de pe factură cu un produs din gestiune */
  function match(name) {
    var n = norm(name), al = db().aliases[n]; if (al && S.product(al)) return al;
    var best = "", score = 0, tk = n.split(" ");
    db().products.forEach(function (p) {
      var pn = norm(p.name), sc = 0;
      if (n.indexOf(pn) >= 0 || pn.indexOf(n) >= 0) sc = 10 + pn.length;
      else pn.split(" ").forEach(function (w) { if (w.length >= 4 && tk.indexOf(w) >= 0) sc += w.length; });
      if (sc > score) { score = sc; best = p.id; }
    });
    return best || "nou";
  }
  function line(name, qty, unit, cost) { var pid = match(name), p = S.product(pid); return { name: name, qty: qty, unit: unit, cost: cost, pid: name ? pid : "", days: p ? p.shelfDays : 7 }; }
  function first(el, tag) { var x = el.getElementsByTagNameNS("*", tag); return x.length ? x[0] : null; }
  function txt(el, tag) { var x = el && first(el, tag); return x ? x.textContent.trim() : ""; }
  /* citește o factură în format e-Factura (UBL XML) */
  function parseXml(text, fileName) {
    var doc = new DOMParser().parseFromString(text, "application/xml"), rows = doc.getElementsByTagNameNS("*", "InvoiceLine");
    if (doc.getElementsByTagName("parsererror").length || !rows.length) return null;
    var head = function (tag) { var c = doc.documentElement.children; for (var i = 0; i < c.length; i++) if (c[i].localName === tag) return c[i].textContent.trim(); return ""; };
    var sup = first(doc, "AccountingSupplierParty");
    var out = { no: head("ID"), date: head("IssueDate"), supplier: txt(sup, "RegistrationName") || txt(sup, "Name"), file: fileName, auto: true, lines: [] };
    Array.prototype.forEach.call(rows, function (r) {
      var q = first(r, "InvoicedQuantity"), u = q ? (q.getAttribute("unitCode") || "") : "";
      out.lines.push(line(txt(r, "Name"), q ? +q.textContent : 0, /^(KGM|KG)$/i.test(u) ? "kg" : "buc", +txt(first(r, "Price") || r, "PriceAmount") || 0));
    });
    return out;
  }
  function loadFile(f) {
    if (!f) return;
    if (/\.xml$/i.test(f.name) || /xml/.test(f.type)) {
      var rd = new FileReader();
      rd.onload = function () { var x = parseXml(rd.result, f.name); if (!x) return flash("Fișierul nu pare o factură e-Factura (XML).", true); inv = x; flash("Factura " + x.no + " a fost citită: " + x.lines.length + " rânduri."); draw(); };
      rd.readAsText(f);
    } else {
      inv = { no: "", date: S.today(), supplier: "", file: f.name, auto: false, kind: /pdf/i.test(f.type) || /\.pdf$/i.test(f.name) ? "pdf" : "img", url: URL.createObjectURL(f), lines: [line("", 1, "buc", 0)] };
      draw();
    }
  }
  function chip(t, k) { return '<span class="tag ' + (k || "") + '">' + esc(t) + "</span>"; }
  function allLots(pid) { return db().lots.filter(function (l) { return l.qty > 0 && (!pid || l.pid === pid); }).sort(function (a, b) { return a.expires < b.expires ? -1 : 1; }); }
  function flash(m, bad) { var f = document.getElementById("flash"); f.textContent = m; f.className = "flash on" + (bad ? " bad" : ""); clearTimeout(flash.t); flash.t = setTimeout(function () { f.className = "flash"; }, 3500); }

  /* ---------- Panou ---------- */
  function vPanou() {
    var lots = allLots(), val = 0, exp = [], soon = [], out = [];
    lots.forEach(function (l) { val += l.qty * l.cost; var st = S.lotState(l); if (st === "expirat") exp.push(l); else if (st !== "ok") soon.push(l); });
    db().products.forEach(function (p) { if (p.active && S.stock(p.id, "online") <= 0) out.push(p); });
    var t = S.today(), today = db().orders.filter(function (o) { return o.status !== "anulată" && o.at.slice(0, 10) === new Date().toISOString().slice(0, 10); });
    var on = 0, mg = 0, cost = 0; today.forEach(function (o) { if (o.channel === "online") on += o.subtotal; else mg += o.subtotal; cost += o.cost; });
    var net = (on + mg) / (1 + db().settings.vat / 100), noi = db().orders.filter(function (o) { return o.status === "nouă"; }).length;
    var packsOff = []; TD.collections.forEach(function (c) { TD.sizes.forEach(function (s) { if (!S.compose(c.id, s.id).ok) packsOff.push(c.name + " · " + s.name); }); });
    var loss = 0; db().movements.forEach(function (m) { if (m.type === "pierdere") loss += -m.value; });
    var al = S.alerts(), promos = Object.keys(db().promos).filter(function (k) { return S.promoOf(k); });
    var seller = role === "vanzator", since = new Date(Date.now() - 30 * 86400000).toISOString(), byReason = {};
    db().movements.forEach(function (m) { if ((m.type === "pierdere" || (m.type === "inventar" && m.qty < 0)) && m.at >= since) { var k = m.type === "inventar" ? "lipsă la numărătoare" : (m.ref || "alt motiv"); byReason[k] = (byReason[k] || 0) - m.value; } });
    var lossRows = Object.keys(byReason).sort(function (a, b) { return byReason[b] - byReason[a]; });
    return '<div class="quick">' + (seller ? '<a class="abtn primary" href="#casa">Casă magazin</a><a class="abtn" href="#comenzi">Comenzi de pregătit</a>' : '<a class="abtn primary" href="#receptie" data-scan>Scanează factura furnizorului</a><a class="abtn" href="#receptie">+ Recepție marfă</a><a class="abtn" href="#produse" data-new>+ Produs nou</a><a class="abtn" href="#inventar">Inventar</a><a class="abtn" href="#furnizor">Comandă furnizor</a><a class="abtn" href="#casa">Casă magazin</a>') + "</div>" +
      '<section class="apanel alertbox' + (al.length ? " hot" : "") + '"><h3>Se apropie de expirare — de pus la promoție' + (al.length ? " " + chip(al.length + (al.length === 1 ? " lot" : " loturi"), "warn") : "") + "</h3>" +
      (al.length ? al.map(function (a) {
        var p = a.product, d = a.days, when = d <= 0 ? "expiră azi" : "mai are " + d + (d === 1 ? " zi" : " zile");
        var right = a.promo ? chip("Promoție −" + a.promo.pct + "% până la " + dmy(a.promo.until), "ok") + ' <button class="abtn sm" data-unpromo="' + p.id + '">Oprește</button>'
          : a.maxPct > 0 ? '<span class="promoset">−<input class="cell" type="number" min="1" max="' + a.maxPct + '" value="' + a.suggest + '" id="pp-' + a.lot.id + '">% <button class="abtn sm primary" data-promo="' + p.id + '" data-lot="' + a.lot.id + '" data-until="' + a.lot.expires + '">Pornește promoția</button></span>'
          : chip("prețul este deja la cost", "bad");
        return row3(p.name, num(a.lot.qty) + " " + p.unit + " · " + when + (seller ? "" : " · " + lei(a.value) + " la cost") + (a.promo ? " · acum " + lei(S.priceOf(p, "online")) + " online, " + lei(S.priceOf(p, "magazin")) + " la raft" + (S.priceOf(p, "magazin") < S.floorPrice(p) ? " · sub marja minimă" : "") : a.maxPct > 0 ? " · reducere maximă, până la cost: " + a.maxPct + "%" : ""), right);
      }).join("") : empty("Niciun lot mare aproape de expirare. Alerta apare când un lot de cel puțin " + lei(db().settings.promoMinValue) + " (la cost) intră în ultimele " + db().settings.warnPct + "% din valabilitate.")) +
      (promos.length ? '<p class="amuted">Promoții active: ' + promos.map(function (k) { return esc(S.product(k).name) + " −" + db().promos[k].pct + "%"; }).join(", ") + ". Se opresc singure la data expirării lotului sau când se termină stocul.</p>" : "") + "</section>" +
      '<div class="kpis">' +
      (seller ? "" : kpi("Valoare stoc (la cost)", lei(val), lots.length + " loturi active")) +
      kpi("Vânzări azi", lei(on + mg), "online " + lei(on) + " · magazin " + lei(mg)) +
      (seller ? "" : kpi("Marjă brută azi", net ? pc((net - cost) / net * 100) : "—", "țintă minimă " + db().settings.minMargin + "%")) +
      kpi("Comenzi de pregătit", noi, noi ? "vezi Vânzări → Comenzi" : "nimic în așteptare") +
      (seller ? "" : kpi("Pierderi înregistrate", lei(loss), "marfă scoasă din stoc")) + "</div>" +
      '<div class="acols">' +
      panel("Expirate — de scos din stoc", exp.length ? exp.map(function (l) { return row3(S.product(l.pid).name, num(l.qty) + " " + S.product(l.pid).unit + " · expirat " + dmy(l.expires), '<button class="abtn sm" data-off="' + l.id + '">Scoate</button>'); }).join("") : empty("Niciun lot expirat.")) +
      panel("De vândut repede", soon.length ? soon.map(function (l) { var d = S.daysLeft(l); return row3(S.product(l.pid).name, num(l.qty) + " " + S.product(l.pid).unit + " · " + (d === 0 ? "expiră azi" : "mai are " + d + (d === 1 ? " zi" : " zile")), chip(STATE[S.lotState(l)][0], "warn")); }).join("") : empty("Tot stocul e în termen.")) +
      panel("Fără stoc pentru online", out.length ? out.map(function (p) { return row3(p.name, "nu apare pe site și nu intră în pachete", seller ? "" : '<a class="abtn sm" href="#receptie" data-rec="' + p.id + '">Recepție</a>'); }).join("") : empty("Toate produsele active au stoc.")) +
      (seller ? "" : panel("Pierderi pe motive — ultimele 30 de zile", lossRows.length ? lossRows.map(function (k) { return row3(k.charAt(0).toUpperCase() + k.slice(1), "", lei(byReason[k])); }).join("") : empty("Nicio pierdere înregistrată."))) +
      panel("Pachete indisponibile azi", packsOff.length ? packsOff.map(function (x) { return row3(x, "fructe insuficiente în stoc", ""); }).join("") : empty("Toate pachetele pot fi vândute.")) +
      "</div>";
  }
  function kpi(l, v, s) { return '<div class="kpi"><span>' + esc(l) + "</span><b>" + v + "</b><small>" + esc(s) + "</small></div>"; }
  function panel(t, inner) { return '<section class="apanel"><h3>' + esc(t) + "</h3>" + inner + "</section>"; }
  function row3(a, b, c) { return '<div class="arow"><div><b>' + esc(a) + "</b><small>" + (/<input/.test(b) ? b : esc(b)) + "</small></div><div>" + c + "</div></div>"; }
  function empty(t) { return '<p class="amuted">' + esc(t) + "</p>"; }

  /* ---------- Stoc ---------- */
  function vStoc() {
    return '<p class="amuted">Stocul iese automat în ordinea expirării (primul care expiră, primul vândut). Marfa pentru comenzile online este ținută deoparte din clipa comenzii, din loturi care sunt încă bune în ziua livrării. Un lot se vinde online doar dacă mai are cel puțin ' + db().settings.minDaysOnline + " zile; după aceea rămâne doar pentru raft.</p>" + filterBar(true) +
      '<div class="atable"><table><thead><tr><th>Produs</th><th class="r">Stoc total</th><th class="r">Vandabil online</th><th class="r">Ținut pt. comenzi</th><th class="r">Cost mediu</th><th class="r">Valoare</th><th>Prima expirare</th><th></th></tr></thead><tbody>' +
      db().products.filter(pass).map(function (p) {
        var ls = allLots(p.id), tot = ls.reduce(function (a, l) { return a + l.qty; }, 0), on = S.stock(p.id, "online"), val = ls.reduce(function (a, l) { return a + l.qty * l.cost; }, 0);
        var worst = ls.length ? S.lotState(ls[0]) : null;
        var out = "<tr" + (tot ? "" : ' class="dim"') + "><td><b>" + esc(p.name) + "</b><small>" + esc(p.sku) + " · " + (p.cat === "fructe" ? "fructe" : "cămară") + '</small></td><td class="r">' + num(tot) + " " + p.unit + '</td><td class="r">' + num(on) + " " + p.unit + '</td><td class="r">' + (S.reserved(p.id) ? num(S.reserved(p.id)) + " " + p.unit : "—") + '</td><td class="r">' + lei(S.avgCost(p.id)) + '</td><td class="r">' + lei(val) + "</td><td>" + (ls.length ? dmy(ls[0].expires) + " " + chip(STATE[worst][0], STATE[worst][1]) : chip("Fără stoc", "bad")) + '</td><td class="r">' + (ls.length ? '<button class="abtn sm" data-open="' + p.id + '">' + (open[p.id] ? "Ascunde" : ls.length + (ls.length === 1 ? " lot" : " loturi")) + "</button>" : "") + "</td></tr>";
        if (open[p.id]) out += ls.map(function (l) { var st = S.lotState(l), d = S.daysLeft(l); return '<tr class="sub"><td>Lot ' + esc(l.id) + (l.doc ? " · " + esc(l.doc) : "") + "<small>recepționat " + dmy(l.received) + '</small></td><td class="r">' + num(l.qty) + " / " + num(l.qty0) + " " + p.unit + '</td><td></td><td></td><td class="r">' + lei(l.cost) + '</td><td class="r">' + lei(l.qty * l.cost) + "</td><td>" + dmy(l.expires) + " (" + (d < 0 ? "acum " + -d + " zile" : d + " zile") + ") " + chip(STATE[st][0], STATE[st][1]) + '</td><td class="r"><button class="abtn sm" data-label="' + l.id + '">Etichetă</button> <button class="abtn sm" data-off="' + l.id + '">Scoate</button></td></tr>'; }).join("");
        return out;
      }).join("") + "</tbody></table></div>";
  }

  /* ---------- Inventar ---------- */
  function vInventar() {
    var n = 0, dv = 0;
    var rows = db().products.filter(pass).map(function (p) {
      var have = S.stock(p.id, "all"), c = cnt[p.id], d = c == null ? null : S.r2(c - have); if (d) { n++; dv += d * S.avgCost(p.id); }
      return "<tr><td><b>" + esc(p.name) + "</b><small>" + esc(p.sku) + '</small></td><td class="r">' + num(have) + " " + p.unit + '</td><td class="r"><input class="cell" type="number" step="0.01" min="0" data-cnt="' + p.id + '" value="' + (c == null ? "" : c) + '" placeholder="' + num(have) + '"> ' + p.unit + '</td><td class="r">' + (d ? chip((d > 0 ? "+" : "") + num(d) + " " + p.unit, d < 0 ? "bad" : "warn") : d === 0 ? chip("corect", "ok") : "—") + '</td><td class="r">' + (d ? lei(d * S.avgCost(p.id)) : "—") + "</td></tr>";
    }).join("");
    return '<p class="amuted">Numeri ce e fizic pe raft și în camera frigorifică și scrii doar unde diferă. Lipsurile ies din loturile cele mai vechi și apar la pierderi cu motivul „lipsă la numărătoare”; plusurile intră în lotul cel mai nou. Merge și pe o singură categorie, ca numărătoare rapidă săptămânală.</p>' + filterBar(false) +
      '<div class="atable"><table><thead><tr><th>Produs</th><th class="r">În sistem</th><th class="r">Numărat</th><th class="r">Diferență</th><th class="r">Valoare la cost</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="quick" style="margin-top:16px"><button class="abtn primary" data-cntsave' + (n ? "" : " disabled") + ">Salvează inventarul (" + n + (n === 1 ? " diferență" : " diferențe") + (n ? " · " + lei(dv) : "") + ')</button><button class="abtn" data-cntx>Golește numărătoarea</button></div>';
  }

  /* ---------- Comandă la furnizor ---------- */
  function roList() { return S.reorder().filter(function (r) { return pass(r.product); }).sort(function (a, b) { return (b.qty > 0) - (a.qty > 0) || (a.daysLeft == null ? 99 : a.daysLeft) - (b.daysLeft == null ? 99 : b.daysLeft); }); }
  function roQty(r) { return ro[r.product.id] == null ? r.qty : ro[r.product.id]; }
  function vFurnizor() {
    var s = db().settings, tot = 0, n = 0, list = roList();
    var rows = list.map(function (r) {
      var p = r.product, q = roQty(r); if (q > 0) { n++; tot += q * p.cost; }
      return "<tr" + (q > 0 ? "" : ' class="dim"') + "><td><b>" + esc(p.name) + "</b><small>" + esc(p.sku) + " · valabilitate " + p.shelfDays + ' zile</small></td><td class="r">' + num(r.rate) + " " + p.unit + '</td><td class="r">' + num(r.stock) + " " + p.unit + '</td><td class="r">' + (r.daysLeft == null ? "—" : chip(num(Math.round(r.daysLeft * 10) / 10) + " zile", r.daysLeft < s.leadDays ? "bad" : r.daysLeft < s.leadDays + 2 ? "warn" : "ok")) + '</td><td class="r"><input class="cell" type="number" min="0" step="' + (p.unit === "kg" ? "0.5" : "1") + '" data-ro="' + p.id + '" value="' + q + '"> ' + p.unit + '</td><td class="r">' + lei(q * p.cost) + "</td></tr>";
    }).join("");
    return '<p class="amuted">Propunerea pornește de la cât se vinde pe zi (ultimele 14 zile) și acoperă cele ' + s.leadDays + " zile până ajunge marfa plus " + s.coverDays + " zile de vânzare, dar niciodată mai mult decât poate fi vândut înainte să expire. Până se strâng vânzări reale, ritmul este o estimare demonstrativă. Cantitățile se pot corecta înainte de trimitere.</p>" + filterBar(false) +
      '<div class="atable"><table><thead><tr><th>Produs</th><th class="r">Vândut pe zi</th><th class="r">Stoc bun</th><th class="r">Ajunge pentru</th><th class="r">De comandat</th><th class="r">Cost estimat</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="quick" style="margin-top:16px"><button class="abtn primary" data-rocsv' + (n ? "" : " disabled") + ">Descarcă comanda (" + n + " produse · " + lei(tot) + ' fără TVA)</button><button class="abtn" data-rox>Revino la propunere</button></div>';
  }

  /* ---------- Recepție ---------- */
  function vReceptie() {
    var pre = vReceptie.pid || db().products[0].id, p = S.product(pre);
    return vFactura() + '<div class="acols"><form class="apanel aform" id="f-rec"><h3>Intrare manuală în stoc</h3>' +
      fld("Produs", '<select name="pid">' + db().products.map(function (x) { return '<option value="' + x.id + '"' + (x.id === pre ? " selected" : "") + ">" + esc(x.name) + " (" + x.unit + ")</option>"; }).join("") + "</select>") +
      '<div class="two">' + fld("Cantitate", '<input name="qty" type="number" step="0.01" min="0.01" required>') + fld("Cost achiziție / unitate, fără TVA", '<input name="cost" type="number" step="0.01" min="0" value="' + p.cost + '" required>') + "</div>" +
      '<div class="two">' + fld("Data recepției", '<input name="received" type="date" value="' + S.today() + '" required>') + fld("Valabilitate (zile)", '<input name="shelfDays" type="number" min="1" value="' + p.shelfDays + '" required>') + "</div>" +
      fld("Document (factură / aviz)", '<input name="doc" placeholder="ex. F 1234 / 08.12.2026">') +
      '<button class="abtn primary">Înregistrează recepția</button><p class="amuted">Data expirării se calculează din data recepției plus valabilitatea. Costul introdus devine noul cost de achiziție al produsului.</p></form>' +
      panel("Ultimele recepții", db().movements.filter(function (m) { return m.type === "recepție"; }).slice(-8).reverse().map(function (m) { return row3(S.product(m.pid).name, num(m.qty) + " " + S.product(m.pid).unit + " · " + new Date(m.at).toLocaleString("ro-RO") + (m.ref ? " · " + m.ref : ""), lei(m.value)); }).join("") || empty("Nicio recepție înregistrată încă.")) + "</div>";
  }
  function vFactura() {
    var btns = '<div class="quick"><label class="abtn primary">Fotografiază factura<input type="file" accept="image/*" capture="environment" data-inv hidden></label><label class="abtn">Încarcă factură (XML e-Factura, PDF sau poză)<input type="file" accept=".xml,text/xml,application/xml,application/pdf,image/*" data-inv hidden></label><button class="abtn" data-demo>Încearcă cu o factură demonstrativă</button></div>';
    if (!inv) return '<section class="apanel" style="margin-bottom:16px"><h3>Recepție din factura furnizorului</h3>' + btns + '<p class="amuted">Factura în format e-Factura (fișierul XML din SPV) este citită automat: rândurile, cantitățile și costurile se completează singure, tu doar verifici. La poză sau PDF, documentul apare alături și completezi rândurile; citirea automată a pozelor se activează în versiunea pe server.</p></section>';
    var opts = function (l) { return '<option value=""' + (l.pid === "" ? " selected" : "") + ">— nu se recepționează</option>" + '<option value="nou"' + (l.pid === "nou" ? " selected" : "") + ">+ Produs nou</option>" + db().products.map(function (p) { return '<option value="' + p.id + '"' + (p.id === l.pid ? " selected" : "") + ">" + esc(p.name) + " (" + p.unit + ")</option>"; }).join(""); };
    var n = inv.lines.filter(function (l) { return l.pid && l.qty > 0; }).length, tot = 0;
    var rows = inv.lines.map(function (l, i) {
      var p = S.product(l.pid), exp = S.addDays(inv.date || S.today(), +l.days || 0); tot += l.qty * l.cost;
      var c = function (k, w, type) { return '<input class="cell" style="width:' + w + 'px;text-align:' + (type ? "left" : "right") + '" ' + (type ? "" : 'type="number" step="0.01" ') + 'data-il="' + i + '" data-k="' + k + '" value="' + esc(l[k]) + '">'; };
      return "<tr><td>" + c("name", 230, "text") + "</td><td>" + c("qty", 80) + '</td><td><select data-il="' + i + '" data-k="unit"><option' + (l.unit === "buc" ? " selected" : "") + ">buc</option><option" + (l.unit === "kg" ? " selected" : "") + ">kg</option></select>" + (p && p.unit !== l.unit ? " " + chip("în gestiune: " + p.unit, "warn") : "") + "</td><td>" + c("cost", 90) + '</td><td><select data-il="' + i + '" data-k="pid">' + opts(l) + "</select>" + (l.pid === "nou" ? " " + chip("se creează", "ok") : "") + "</td><td>" + c("days", 64) + "</td><td>" + (l.pid ? dmy(exp) : "—") + '</td><td class="r"><button class="abtn sm" data-ildel="' + i + '" aria-label="Șterge rândul">×</button></td></tr>';
    }).join("");
    return '<section class="apanel" style="margin-bottom:16px"><h3>Factură ' + (inv.auto ? chip("citită automat", "ok") : chip("de completat", "warn")) + "</h3>" +
      '<div class="aform four">' + fld("Număr factură", '<input data-ih="no" value="' + esc(inv.no) + '">') + fld("Data", '<input type="date" data-ih="date" value="' + esc(inv.date) + '">') + fld("Furnizor", '<input data-ih="supplier" value="' + esc(inv.supplier) + '">') + fld("Fișier", '<input value="' + esc(inv.file) + '" disabled>') + "</div>" +
      (inv.url ? '<div class="invdoc">' + (inv.kind === "pdf" ? '<iframe src="' + inv.url + '" title="Factura încărcată"></iframe>' : '<img src="' + inv.url + '" alt="Factura încărcată">') + "</div>" : "") +
      '<div class="atable"><table><thead><tr><th>Denumire pe factură</th><th>Cantitate</th><th>UM</th><th>Cost fără TVA</th><th>Produs în gestiune</th><th>Valab. zile</th><th>Expiră</th><th></th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="quick"><button class="abtn primary" data-invok' + (n ? "" : " disabled") + ">Înregistrează recepția (" + n + (n === 1 ? " rând" : " rânduri") + " · " + lei(tot) + ')</button><button class="abtn" data-iladd>+ Rând</button><button class="abtn" data-invx>Renunță</button></div>' +
      '<p class="amuted">Verifică potrivirea fiecărui rând. Potrivirile confirmate se țin minte pentru facturile următoare. Un produs nou primește un preț propus la marja de ' + db().settings.newMargin + "%, pe care îl poți schimba în „Produse și prețuri”.</p></section>";
  }
  function commitInvoice() {
    var doc = "F " + (inv.no || "fără număr") + (inv.supplier ? " · " + inv.supplier : ""), k = 0, s = db().settings;
    inv.lines.forEach(function (l) {
      if (!l.pid || !(l.qty > 0)) return;
      var pid = l.pid;
      if (pid === "nou") {
        pid = "x-" + Date.now().toString(36) + k; var pr = Math.ceil(l.cost / (1 - s.newMargin / 100) * (1 + s.vat / 100) * 2) / 2;
        db().products.push({ id: pid, name: l.name || "Produs nou", cat: "fructe", unit: l.unit, unitKg: l.unit === "kg" ? 1 : 0.2, cost: +l.cost, priceShelf: pr, priceOnline: pr, shelfDays: +l.days || 7, minMargin: null, active: true, sku: "IT-" + (100 + db().products.length) });
      }
      if (l.name) db().aliases[norm(l.name)] = pid;
      S.receive({ pid: pid, qty: +l.qty, cost: +l.cost, received: inv.date || S.today(), shelfDays: +l.days || S.product(pid).shelfDays, doc: doc }); k++;
    });
    inv = null; flash("Recepție înregistrată din factură: " + k + (k === 1 ? " lot nou." : " loturi noi.")); draw();
  }
  function fld(l, inner) { return "<label><span>" + esc(l) + "</span>" + inner + "</label>"; }

  /* ---------- Produse și prețuri ---------- */
  function vProduse() {
    var inp = function (p, k, step) { return '<input class="cell" type="number" step="' + (step || "0.01") + '" data-p="' + p.id + '" data-k="' + k + '" value="' + (p[k] == null ? "" : p[k]) + '"' + (k === "minMargin" ? ' placeholder="' + db().settings.minMargin + '"' : "") + ">"; };
    return '<p class="amuted">Costul este fără TVA; prețurile de vânzare includ TVA ' + db().settings.vat + "%. „Preț minim” este cel mai mic preț la care marja minimă e respectată — niciun discount de pe site nu coboară sub el.</p>" +
      '<div class="quick"><button class="abtn primary" data-new>' + (showNew ? "Ascunde formularul" : "+ Adaugă produs") + '</button><a class="abtn" href="#receptie">+ Recepție marfă</a></div>' + (showNew ? newForm() : "") + filterBar(false) +
      '<div class="atable"><table><thead><tr><th>Produs</th><th>Unit.</th><th class="r">Cost achiziție</th><th class="r">Preț raft</th><th class="r">Marjă raft</th><th class="r">Preț online</th><th class="r">Marjă online</th><th class="r">Marjă min. %</th><th class="r">Preț minim</th><th class="r">Valab. zile</th><th>Activ</th></tr></thead><tbody>' +
      db().products.filter(pass).map(function (p) {
        var c = S.avgCost(p.id), fl = S.floorPrice(p), ms = S.margin(p.priceShelf, c), mo = S.margin(p.priceOnline, c), mm = S.minMargin(p);
        return "<tr><td><b>" + esc(p.name) + "</b>" + (S.promoOf(p.id) ? " " + chip("promoție −" + S.promoOf(p.id).pct + "%", "warn") : "") + "<small>" + esc(p.sku) + '</small></td><td>' + p.unit + '</td><td class="r">' + inp(p, "cost") + '</td><td class="r">' + inp(p, "priceShelf") + '</td><td class="r">' + chip(pc(ms), ms < mm ? "bad" : "ok") + '</td><td class="r">' + inp(p, "priceOnline") + '</td><td class="r">' + chip(pc(mo), mo < mm ? "bad" : "ok") + '</td><td class="r">' + inp(p, "minMargin", "1") + '</td><td class="r">' + lei(fl) + '</td><td class="r">' + inp(p, "shelfDays", "1") + '</td><td><input type="checkbox" data-p="' + p.id + '" data-k="active"' + (p.active ? " checked" : "") + "></td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function newForm() {
    return '<form class="apanel aform" id="f-prod" style="margin-bottom:16px"><h3>Produs nou</h3><div class="four">' +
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
        return "<tr><td><b>" + esc(o.id) + "</b></td><td>" + new Date(o.at).toLocaleString("ro-RO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "</td><td>" + chip(o.channel, o.channel === "online" ? "ok" : "") + "</td><td>" + esc(c.name || "—") + "<small>" + esc(o.delivery === "ridicare" ? "ridicare din magazin" : c.address || "") + "</small></td><td><small>" + o.rows.map(function (r) { return r.qty + " × " + esc(r.label) + (r.lines.length ? " (" + r.lines.map(function (l) { return num(l.qty) + " " + esc(l.name || S.product(l.pid).name); }).join(", ") + ")" : "") + (r.msg ? " · mesaj: „" + esc(r.msg) + "”" : ""); }).join("<br>") + ((o.picks || []).length && (o.status === "nouă" || o.status === "pregătită") ? "<br><b>De luat din:</b> " + o.picks.map(function (k) { return esc(S.product(k.pid).name) + " " + num(k.qty) + " (lot " + esc(k.lotId) + ")"; }).join(", ") : "") + (o.due ? "<br>Livrare: " + dmy(o.due) : "") + '</small></td><td class="r">' + lei(o.total) + '</td><td class="r">' + (role === "vanzator" ? "—" : pc(m)) + "</td><td>" + esc(o.pay) + "</td><td>" + (o.channel === "online" ? '<select data-ord="' + o.id + '">' + ST.map(function (s) { return "<option" + (s === o.status ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select>" : chip(o.status, "ok")) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ---------- Casă magazin ---------- */
  function vCasa() {
    var prods = db().products.filter(function (p) { return p.active && S.stock(p.id, "magazin") > 0 && pass(p); }), tot = 0;
    var lines = Object.keys(pos).filter(function (k) { return pos[k] > 0; }).map(function (k) { var p = S.product(k); var ps = S.priceOf(p, "magazin"); tot += ps * pos[k]; return row3(p.name, (p.unit === "kg" ? '<input class="cell" type="number" step="0.005" min="0" data-posq="' + k + '" value="' + pos[k] + '" aria-label="Cantitate cântărită"> kg' : num(pos[k]) + " " + p.unit) + " × " + lei(ps), lei(ps * pos[k]) + ' <button class="abtn sm" data-pos="' + k + '" data-d="-1">−</button>'); });
    return '<div class="acols wide"><section class="apanel"><h3>Scanează sau atinge un produs</h3><input class="fsearch scan" data-code autocomplete="off" placeholder="Cod scanat: lot, cod produs sau etichetă de cântar — apoi Enter" aria-label="Cod scanat">' + filterBar(false) + '<div class="posgrid">' + prods.map(function (p) { return '<button class="posbtn" data-pos="' + p.id + '" data-d="1"><b>' + esc(p.name) + "</b><span>" + lei(S.priceOf(p, "magazin")) + " / " + p.unit + (S.promoOf(p.id) ? " · promoție" : "") + "</span><small>stoc " + num(S.stock(p.id, "magazin")) + "</small></button>"; }).join("") + "</div></section>" +
      '<section class="apanel"><h3>Bon curent</h3>' + (lines.join("") || empty("Niciun produs pe bon.")) + '<div class="arow total"><div><b>Total</b></div><div><b>' + lei(tot) + '</b></div></div><div class="two"><button class="abtn primary" data-sell="numerar"' + (tot ? "" : " disabled") + '>Încasează numerar</button><button class="abtn primary" data-sell="card"' + (tot ? "" : " disabled") + '>Încasează card</button></div><p class="amuted">Vânzarea scade stocul la prețul de raft. La produsele la kilogram scrii greutatea de pe cântar direct pe bon, sau scanezi eticheta cântarului. Bonul fiscal nu se tipărește încă: legătura cu casa de marcat se face după ce alegem modelul.</p></section></div>';
  }

  /* ---------- Setări ---------- */
  function vSetari() {
    var s = db().settings, n = function (k, l, step) { return fld(l, '<input type="number" step="' + (step || "1") + '" data-set="' + k + '" value="' + s[k] + '">'); };
    return '<div class="acols"><section class="apanel aform"><h3>Profitabilitate și valabilitate</h3>' +
      n("minMargin", "Marjă brută minimă (%) — sub ea nu coboară niciun discount") + n("minDaysOnline", "Zile minime rămase ca un lot să se vândă online") + n("warnPct", "Prag „de vândut repede” (% din valabilitate rămasă)") + n("vat", "TVA produse (%)") + "</section>" +
      '<section class="apanel aform"><h3>Alerte și promoții</h3>' + n("promoMinValue", "Alertă doar pentru loturi de cel puțin (lei, la cost)") + n("promoPct", "Reducere propusă la promoție (%)") + n("newMargin", "Marja folosită la prețul propus pentru un produs nou (%)") + '<p class="amuted">Alerta apare pe Panou când un lot destul de mare intră în ultima parte a valabilității (pragul de mai sus, „de vândut repede”). Promoția poate coborî sub marja minimă, până la costul de achiziție, dar nu mai jos. Reducerea progresivă de la cutia compusă rămâne limitată de marja minimă.</p></section>' +
      '<section class="apanel aform"><h3>Aprovizionare și acces</h3>' + n("leadDays", "Zile de la comandă până ajunge marfa de la furnizor") + n("coverDays", "Pentru câte zile de vânzare se comandă") + fld("PIN Administrator (gol = fără PIN)", '<input data-pin="pinAdmin" inputmode="numeric" autocomplete="off" value="' + esc(s.pinAdmin) + '">') + fld("PIN Gestionar (gol = fără PIN)", '<input data-pin="pinGest" inputmode="numeric" autocomplete="off" value="' + esc(s.pinGest) + '">') + '<p class="amuted">Rolul se alege din bara de sus. Vânzătorul vede doar casa, comenzile și alertele, fără costuri de achiziție și marje. PIN-ul de aici este doar pentru test; conturile cu parolă vin odată cu baza de date comună. Eticheta de cântar citită la casă are forma 2x + 5 cifre cod produs (PLU) + 5 cifre grame; se adaptează la modelul cântarului.</p></section>' +
      '<section class="apanel aform"><h3>Durata de viață pe produs (zile)</h3><p class="amuted">Timpul aproximativ de la recepție până la expirare. Se propune automat la fiecare recepție și îl poți schimba pe lot.</p>' + CATS.map(function (c) { var ps = db().products.filter(function (p) { return catOf(p) === c[0]; }); return ps.length ? "<details" + (c[0] === "fructe" ? " open" : "") + '><summary>' + esc(c[1]) + " (" + ps.length + ')</summary><div class="lifegrid">' + ps.map(function (p) { return "<label><span>" + esc(p.name) + '</span><input type="number" min="1" data-p="' + p.id + '" data-k="shelfDays" value="' + p.shelfDays + '"></label>'; }).join("") + "</div></details>" : ""; }).join("") + "</section>" +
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

  var VIEWS = { panou: vPanou, stoc: vStoc, receptie: vReceptie, inventar: vInventar, furnizor: vFurnizor, produse: vProduse, pachete: vPachete, comenzi: vComenzi, casa: vCasa, setari: vSetari, export: vExport };
  function draw() {
    if (!VIEWS[tab] || !can(tab)) tab = "panou";
    try {
      var na = S.alerts().filter(function (a) { return !a.promo; }).length, no = db().orders.filter(function (o) { return o.status === "nouă"; }).length;
      var grp = GROUPS.filter(function (g) { return g[1].indexOf(tab) >= 0; })[0], name = function (id) { return TABS.filter(function (t) { return t[0] === id; })[0][1]; };
      document.getElementById("atabs").innerHTML = GROUPS.filter(function (g) { return g[1].some(can); }).map(function (g) {
        var badge = g[0] === "Azi" && na ? na : g[0] === "Vânzări" && no ? no : 0;
        return '<a href="#' + g[1].filter(can)[0] + '"' + (g === grp ? ' aria-current="page"' : "") + ">" + g[0] + (badge ? ' <span class="tag warn">' + badge + "</span>" : "") + "</a>";
      }).join("");
      root.innerHTML = (grp[1].filter(can).length > 1 ? '<nav class="asub" aria-label="' + grp[0] + '">' + grp[1].filter(can).map(function (id) { return '<a href="#' + id + '"' + (id === tab ? ' aria-current="page"' : "") + ">" + name(id) + "</a>"; }).join("") + "</nav>" : "") +
        "<h1>" + esc(name(tab)) + "</h1>" + VIEWS[tab]();
    } catch (err) {
      root.innerHTML = '<section class="apanel"><h3>Gestiunea nu s-a putut afișa</h3><p class="amuted">' + esc(err && err.message) + '</p><button class="abtn" data-reset>Resetează datele de test</button></section>';
    }
  }
  window.addEventListener("hashchange", function () { tab = location.hash.slice(1); flt = { q: "", cat: "toate" }; draw(); window.scrollTo(0, 0); });

  root.addEventListener("click", function (e) {
    var t = e.target.closest("button, a"); if (!t) return; var d = t.dataset;
    if (d.off) { openLoss(d.off); }
    else if (d.label) { printLabel(d.label); }
    else if ("cntsave" in d) { var k = 0; Object.keys(cnt).forEach(function (pid) { if (cnt[pid] != null && S.inventory(pid, cnt[pid])) k++; }); cnt = {}; flash("Inventar salvat: " + k + (k === 1 ? " produs corectat." : " produse corectate.")); draw(); }
    else if ("cntx" in d) { cnt = {}; draw(); }
    else if ("rox" in d) { ro = {}; draw(); }
    else if ("rocsv" in d) { csv("comanda-furnizor", ["cod", "denumire", "um", "cantitate", "cost_unitar_estimat", "valoare_estimata"], roList().filter(function (r) { return roQty(r) > 0; }).map(function (r) { var p = r.product, q = roQty(r); return [p.sku, p.name, p.unit, num(q), num(p.cost), num(q * p.cost)]; })); }
    else if (d.fc) { flt.cat = d.fc; draw(); }
    else if (d.open) { open[d.open] = !open[d.open]; draw(); }
    else if (d.rec) { vReceptie.pid = d.rec; }
    else if ("new" in d) { showNew = t.tagName === "A" ? true : !showNew; if (t.tagName !== "A") draw(); }
    else if ("demo" in d) { fetch("assets/demo/factura-demo.xml").then(function (r) { return r.text(); }).then(function (x) { inv = parseXml(x, "factura-demo.xml"); flash("Factura demonstrativă a fost citită: " + inv.lines.length + " rânduri."); draw(); }).catch(function () { flash("Factura demonstrativă nu s-a putut încărca.", true); }); }
    else if ("invok" in d) { commitInvoice(); }
    else if ("invx" in d) { inv = null; draw(); }
    else if ("iladd" in d) { inv.lines.push(line("", 1, "buc", 0)); draw(); }
    else if (d.ildel) { inv.lines.splice(+d.ildel, 1); draw(); }
    else if (d.promo) { var pr = S.setPromo(d.promo, +document.getElementById("pp-" + d.lot).value, d.until); flash(pr ? "Promoție pornită: −" + pr.pct + "% la " + S.product(d.promo).name + ", pe site și la raft." : "Prețul este deja la cost; nu mai e loc de reducere.", !pr); draw(); }
    else if (d.unpromo) { S.clearPromo(d.unpromo); flash("Promoție oprită."); draw(); }
    else if (d.pos) { var p = S.product(d.pos), n = (pos[d.pos] || 0) + (p.unit === "kg" ? 0.5 : 1) * +d.d; if (n > S.stock(d.pos, "magazin")) return flash("Stoc insuficient.", true); pos[d.pos] = Math.max(0, n); draw(); }
    else if (d.sell) { var r = S.sell(Object.keys(pos).filter(function (k) { return pos[k] > 0; }).map(function (k) { return { pid: k, qty: pos[k] }; }), d.sell); if (r.error) return flash(r.error, true); pos = {}; flash("Vânzare " + r.order.id + " încasată: " + lei(r.order.total)); draw(); }
    else if ("reset" in d) { S.reset(); pos = {}; open = {}; flash("Datele de test au fost resetate."); draw(); }
    else if (d.exp) { EXP[d.exp](); }
  });
  root.addEventListener("change", function (e) {
    var t = e.target, d = t.dataset, s = db().settings;
    if ("fq" in d) return;
    if ("inv" in d) { loadFile(t.files[0]); return; }
    if (d.ih) { inv[d.ih] = t.value; draw(); return; }
    if (d.il) { var L = inv.lines[+d.il]; L[d.k] = d.k === "name" || d.k === "unit" || d.k === "pid" ? t.value : +t.value; if (d.k === "pid" && S.product(t.value)) L.days = S.product(t.value).shelfDays; if (d.k === "name" && !L.pid) L.pid = match(t.value); draw(); return; }
    if (t.id && t.id.indexOf("pp-") === 0) return;
    if (d.p) { var p = S.product(d.p); p[d.k] = d.k === "active" ? t.checked : t.value === "" ? null : +t.value; if (d.k !== "minMargin" && p[d.k] == null) p[d.k] = 0; S.save(); draw(); flash("Salvat."); }
    else if (d.set) { s[d.set] = +t.value; S.save(); flash("Salvat."); }
    else if (d.tier) { s.tiers[+d.tier][d.k] = +t.value; S.save(); flash("Salvat."); }
    else if (d.size) { s.sizes[d.size] = +t.value; S.save(); flash("Salvat."); }
    else if (d.ord) { S.setStatus(d.ord, t.value); flash(t.value === "anulată" ? "Comandă anulată; marfa s-a întors în stoc." : "Stare actualizată."); draw(); }
    else if (d.cnt) { cnt[d.cnt] = t.value === "" ? null : +t.value; draw(); }
    else if (d.ro) { ro[d.ro] = Math.max(0, +t.value || 0); draw(); }
    else if (d.posq) { var q = Math.max(0, +t.value || 0); if (q > S.stock(d.posq, "magazin")) { flash("Stoc insuficient.", true); draw(); return; } pos[d.posq] = q; draw(); }
    else if (d.pin) { s[d.pin] = t.value.trim(); S.save(); flash("Salvat."); }
    else if (t.name === "pid" && t.form && t.form.id === "f-rec") { vReceptie.pid = t.value; draw(); }
  });
  root.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || !("code" in e.target.dataset)) return;
    e.preventDefault(); var r = S.findByCode(e.target.value);
    if (!r) { flash("Cod necunoscut: " + e.target.value, true); e.target.select(); return; }
    var p = S.product(r.pid), q = S.r2((pos[r.pid] || 0) + (r.qty || (p.unit === "kg" ? 0.5 : 1)));
    if (q > S.stock(r.pid, "magazin")) { flash("Stoc insuficient pentru " + p.name + ".", true); return; }
    pos[r.pid] = q; draw(); root.querySelector("[data-code]").focus();
  });
  /* scoatere din stoc cu motiv și cantitate */
  var dlg = document.getElementById("dlg");
  function openLoss(lotId) {
    var l = db().lots.filter(function (x) { return x.id === lotId; })[0], p = S.product(l.pid), exp = S.daysLeft(l) < 0;
    dlg.innerHTML = '<form method="dialog" class="aform"><h3>Scoate din stoc — ' + esc(p.name) + '</h3><p class="amuted">Lot ' + esc(l.id) + " · " + num(l.qty) + " " + p.unit + " · expiră " + dmy(l.expires) + '</p><div class="two">' + fld("Cantitate (" + p.unit + ")", '<input name="qty" type="number" step="0.01" min="0.01" max="' + l.qty + '" value="' + l.qty + '" required>') + fld("Motiv", '<select name="why">' + S.REASONS.map(function (r) { return "<option" + ((exp ? r === "expirat" : r === "lovit sau stricat") ? " selected" : "") + ">" + r + "</option>"; }).join("") + "</select>") + '</div><div class="quick"><button class="abtn primary" value="ok">Scoate din stoc</button><button class="abtn" value="x" formnovalidate>Renunță</button></div></form>';
    dlg.onclose = function () { if (dlg.returnValue !== "ok") return; var f = dlg.querySelector("form"); S.writeOff(lotId, +f.qty.value, f.why.value); flash("Scos din stoc: " + num(+f.qty.value) + " " + p.unit + " " + p.name + " (" + f.why.value + ")."); draw(); };
    dlg.returnValue = ""; dlg.showModal();
  }
  /* etichetă de lot cu cod de bare Code 39 */
  var C39 = { "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn", K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn", "-": "nwnnnnwnw", "*": "nwnnwnwnn" };
  function code39(text) {
    var x = 0, out = "";
    ("*" + text.toUpperCase().replace(/[^0-9A-Z-]/g, "") + "*").split("").forEach(function (ch) {
      C39[ch].split("").forEach(function (e, i) { var w = e === "w" ? 6 : 2; if (i % 2 === 0) out += '<rect x="' + x + '" y="0" width="' + w + '" height="60"/>'; x += w; });
      x += 2;
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + x + ' 60" width="100%" height="60" preserveAspectRatio="none">' + out + "</svg>";
  }
  function printLabel(lotId) {
    var l = db().lots.filter(function (x) { return x.id === lotId; })[0], p = S.product(l.pid), w = window.open("", "_blank", "width=420,height=420");
    if (!w) return flash("Permite ferestrele pop-up ca să tipărești eticheta.", true);
    w.document.write('<!doctype html><meta charset="utf-8"><title>Etichetă ' + esc(l.id) + '</title><style>body{font:14px system-ui,sans-serif;margin:16px;width:320px}h1{font-size:22px;margin:0 0 4px}p{margin:2px 0}b{font-size:16px}.c{margin-top:10px;text-align:center;letter-spacing:.2em}</style><h1>' + esc(p.name) + "</h1><p>Lot <b>" + esc(l.id) + "</b> · " + esc(p.sku) + "</p><p>Recepție " + dmy(l.received) + " · <b>Expiră " + dmy(l.expires) + "</b></p>" + code39(l.id) + '<p class="c">' + esc(l.id) + "</p>");
    w.document.close(); w.focus(); w.print();
  }
  /* rolul curent */
  var rsel = document.getElementById("role");
  rsel.innerHTML = Object.keys(ROLES).map(function (k) { return '<option value="' + k + '">' + ROLES[k][0] + "</option>"; }).join(""); rsel.value = role;
  rsel.addEventListener("change", function () {
    var s = db().settings, want = rsel.value, pin = want === "admin" ? s.pinAdmin : want === "gestionar" && role === "vanzator" ? s.pinGest : "";
    if (pin && window.prompt("PIN pentru " + ROLES[want][0]) !== pin) { rsel.value = role; return flash("PIN greșit.", true); }
    role = want; try { sessionStorage.setItem("itaste_role", role); } catch (e) {} draw();
  });
  root.addEventListener("input", function (e) {
    if (!("fq" in e.target.dataset)) return;
    flt.q = e.target.value; draw();
    var i = root.querySelector("[data-fq]"); i.focus(); i.setSelectionRange(flt.q.length, flt.q.length);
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
