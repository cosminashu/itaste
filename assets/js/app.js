/* iTaste — site: header, footer, coș, pachete legate la stoc, cutia compusă, comandă.
   Datele de stoc și preț vin din store.js (window.S). */
(function () {
  "use strict";
  var TD = window.TD, S = window.S;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var lei = function (n) { n = Math.round(n * 100) / 100; return n.toLocaleString("ro-RO", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " lei"; };
  var qf = function (q, unit) { return String(q).replace(".", ",") + " " + unit; };
  /* câte bucăți intră, aproximativ, într-o cantitate la kilogram */
  var est = function (pid, kg) {
    var pk = (TD.pieceKg || {})[pid]; if (!pk || !kg) return "";
    var n = kg / pk, lo = Math.max(1, Math.floor(n * 0.9)), hi = Math.max(lo, Math.ceil(n * 1.1));
    return "≈ " + (lo === hi ? lo : lo + "–" + hi) + " buc";
  };
  var grams = function (kg) { return kg < 1 ? Math.round(kg * 1000) + " g" : String(kg).replace(".", ",") + " kg"; };
  var byId = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };
  var img = function (key) { return "assets/img/" + (TD.img[key] || key); };
  var page = document.body.dataset.page || "";
  var set = S.db.settings;

  /* ---------- Coș ---------- */
  var KEY = "itaste_cart";
  var cart = {
    get: function () { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
    set: function (items) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} cart.badge(); },
    add: function (it) { var items = cart.get(); it.qty = it.qty || 1; items.push(it); cart.set(items); },
    count: function () { return cart.get().reduce(function (a, x) { return a + x.qty; }, 0); },
    total: function () { return cart.get().reduce(function (a, x) { return a + S.itemPrice(x) * x.qty; }, 0); },
    badge: function () { var b = $(".cart-count"); if (!b) return; var n = cart.count(); b.textContent = n; b.hidden = !n; }
  };
  function shipFor(sub, delivery) { return delivery === "ridicare" || sub >= set.freeShipping ? 0 : set.shipping; }

  function toast(html) {
    var t = $(".toast") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "toast" }));
    t.setAttribute("role", "status"); t.innerHTML = html; t.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("on"); }, 4200);
  }

  /* ---------- Header + footer ---------- */
  var LOGO = '<svg class="logo-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><defs><linearGradient id="lg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff2d87"/><stop offset=".55" stop-color="#ff7a1a"/><stop offset="1" stop-color="#ffd23f"/></linearGradient></defs><circle cx="20" cy="20" r="17" fill="url(#lg)"/><path d="M11 29C11 17.5 18.5 10.5 29.5 11 30 22 23 29.5 11 29Z" fill="#0c0716"/><path d="M11.6 28.4 24.5 15.5" stroke="url(#lg)" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var NAV = [
    ["pachete.html", "Pachete", "pachete"],
    ["cutia-mea.html", "Compune cutia ta", "cutia"],
    ["camara.html", "Cămară", "camara"],
    ["craciun.html", "Crăciun", "craciun"],
    ["fructe.html", "Ghidul fructelor", "fructe"],
    ["corporate.html", "Pentru companii", "corporate"]
  ];
  function header() {
    var h = document.createElement("div");
    h.innerHTML =
      '<a class="skip" href="#main">Sari la conținut</a>' +
      '<div class="topbar">🎄 Pentru livrare înainte de Crăciun, comandă până <b>joi, 17 decembrie</b> · <a href="livrare.html">Detalii livrare</a></div>' +
      '<header class="header"><div class="wrap">' +
      '<a class="logo" href="index.html" aria-label="iTaste — acasă">' + LOGO + "<span>i<b>Taste</b></span></a>" +
      '<nav class="nav" id="nav" aria-label="Meniu principal">' +
      NAV.map(function (n) { return '<a href="' + n[0] + '"' + (page === n[2] ? ' aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") + "</nav>" +
      '<div class="header-actions">' +
      '<a class="btn btn-primary btn-sm cta-desktop" href="pachete.html">Alege un pachet</a>' +
      '<a class="cart-btn" href="cos.html" aria-label="Coșul meu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg><span class="cart-count" hidden>0</span></a>' +
      '<button class="burger" aria-label="Deschide meniul" aria-expanded="false" aria-controls="nav"><span></span></button>' +
      "</div></div></header>";
    document.body.prepend.apply(document.body, Array.prototype.slice.call(h.childNodes));
    var b = $(".burger"), n = $("#nav");
    b.addEventListener("click", function () { var o = n.classList.toggle("open"); b.setAttribute("aria-expanded", o); });
  }
  function footer() {
    var co = TD.company, f = document.createElement("footer");
    f.className = "footer";
    f.innerHTML =
      '<div class="wrap"><div class="footer-grid">' +
      '<div class="footer-brand"><a class="logo" href="index.html">' + LOGO + "<span>i<b>Taste</b></span></a>" +
      "<p>Fructe exotice alese, explicate pe înțelesul tuturor și livrate oriunde în România — sau ridicate direct din magazin.</p>" +
      '<div class="pay" aria-label="Metode de plată"><span>Visa</span><span>Mastercard</span><span>Apple Pay</span><span>Google Pay</span><span>Ramburs</span><span>OP pentru firme</span></div></div>' +
      '<div><h4>Cumpără</h4><ul><li><a href="pachete.html">Toate pachetele</a></li><li><a href="cutia-mea.html">Compune cutia ta</a></li><li><a href="index.html#vizita">Mergi în vizită?</a></li><li><a href="craciun.html">Colecția de Crăciun</a></li><li><a href="corporate.html">Pentru companii</a></li><li><a href="fructe.html">Ghidul fructelor</a></li></ul></div>' +
      '<div><h4>Ajutor</h4><ul><li><a href="livrare.html">Livrare și plată</a></li><li><a href="retur.html">Retur și reclamații</a></li><li><a href="index.html#faq">Întrebări frecvente</a></li><li><a href="contact.html">Contact</a></li><li><a href="despre.html">Povestea noastră</a></li></ul></div>' +
      '<div><h4>Legal</h4><ul><li><a href="termeni.html">Termeni și condiții</a></li><li><a href="confidentialitate.html">Politica de confidențialitate</a></li><li><a href="cookies.html">Politica de cookies</a></li><li><a href="#" data-cookie-settings>Setări cookies</a></li><li><a href="https://anpc.ro" target="_blank" rel="noopener">ANPC</a></li><li><a href="gestiune.html">Gestiune (intern)</a></li></ul></div>' +
      "</div>" +
      '<div class="company"><div><b>' + esc(co.name) + "</b> · CUI: " + esc(co.cui) + " · Nr. Reg. Com.: " + esc(co.reg) + " · Capital social: " + esc(co.capital) + "<br>Sediu social: " + esc(co.address) +
      "<br>Telefon: " + esc(co.phone) + ' · E-mail: <a href="mailto:' + esc(co.email) + '">' + esc(co.email) + "</a> · Program: " + esc(co.hours) + "</div>" +
      '<div class="anpc"><a href="https://reclamatiisal.anpc.ro" target="_blank" rel="noopener" aria-label="ANPC — Soluționarea alternativă a litigiilor (SAL)"><img src="assets/img/anpc-sal.svg" width="250" height="50" alt="ANPC — Soluționarea alternativă a litigiilor" style="height:50px;width:250px"></a></div></div>' +
      '<div class="footer-bottom"><span>© ' + new Date().getFullYear() + " iTaste — marcă operată de " + esc(co.name) + '. Toate prețurile includ TVA.</span><span>Fotografii: Unsplash, Wikimedia Commons · <a href="assets/img/CREDITS.md">credite</a></span></div>' +
      '<div class="footer-word" aria-hidden="true">iTaste</div></div>';
    document.body.appendChild(f);
  }

  /* ---------- Cookies ---------- */
  var CK = "itaste_cookies";
  function cookieBanner(force) {
    var saved; try { saved = localStorage.getItem(CK); } catch (e) {}
    if (saved && !force) return;
    var old = $(".cookie"); if (old) old.remove();
    var c = document.createElement("div");
    c.className = "cookie"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", "Preferințe cookies");
    c.innerHTML = "<h3>Un strop de cookies? 🍪</h3>" +
      '<p>Folosim cookies strict necesare pentru coș și comandă. Cu acordul tău, folosim și cookies de analiză ca să îmbunătățim site-ul. Detalii în <a href="cookies.html" style="text-decoration:underline">Politica de cookies</a>.</p>' +
      '<div class="cookie-actions"><button class="btn btn-ghost btn-sm" data-ck="necesare">Doar necesare</button><button class="btn btn-light btn-sm" data-ck="toate">Accept toate</button></div>';
    document.body.appendChild(c);
    c.addEventListener("click", function (e) { var v = e.target.getAttribute && e.target.getAttribute("data-ck"); if (!v) return; try { localStorage.setItem(CK, v); } catch (err) {} c.remove(); });
  }
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-cookie-settings]"); if (a) { e.preventDefault(); cookieBanner(true); } });

  /* ---------- Șabloane ---------- */
  function packCard(c) {
    var ok = S.available(c.id), first = TD.sizes.filter(function (s) { return S.compose(c.id, s.id).ok; })[0] || TD.sizes[0];
    var comp = S.compose(c.id, first.id).lines;
    return '<a class="pack reveal' + (ok ? "" : " soldout") + '" href="configurator.html?colectie=' + c.id + '" style="--glow:' + c.glow + ";--tint:" + c.tint + '" data-benefit="' + c.benefit + '">' +
      '<div class="pack-img"><img src="' + img(c.img) + '" alt="' + esc(c.alt) + '" loading="lazy"></div>' +
      '<div class="pack-top"><span class="chip">' + esc(c.benefitLabel) + "</span>" + (!ok ? '<span class="chip chip-solid">Revine curând</span>' : c.badge ? '<span class="chip chip-solid">' + esc(c.badge) + "</span>" : "") + "</div>" +
      '<div class="pack-body"><h3>' + esc(c.name) + "</h3><p>" + esc(c.short) + "</p>" +
      '<div class="chips">' + comp.slice(0, 4).map(function (l) { return '<span class="chip">' + esc(l.name) + "</span>"; }).join("") + (comp.length > 4 ? '<span class="chip">+' + (comp.length - 4) + "</span>" : "") + "</div>" +
      '<div class="pack-foot"><div class="price"><small>de la</small>' + lei(S.packPrice(c.id, TD.sizes[0].id)) + '</div><span class="round-arrow" aria-hidden="true">→</span></div></div></a>';
  }
  function fruitCard(f) {
    var inStock = S.stock(f.id, "online") > 0;
    return '<article class="fruit reveal" id="' + f.id + '">' +
      '<div class="fruit-img"><img src="' + img(f.img) + '" alt="' + esc(f.name) + '" loading="lazy"><span class="chip">' + esc(f.origin) + '</span><span class="chip stockchip' + (inStock ? " in" : "") + '">' + (inStock ? "În stoc" : "Revine curând") + "</span></div>" +
      '<div class="fruit-body"><h3>' + esc(f.name) + '</h3><div class="fruit-nick">„' + esc(f.nick) + '”</div><p>' + esc(f.taste) + "</p>" +
      '<dl class="fruit-meta"><div><dt>Cum îl mănânci</dt><dd>' + esc(f.eat) + "</dd></div><div><dt>E copt când</dt><dd>" + esc(f.ripe) + "</dd></div><div><dt>Se remarcă prin</dt><dd>" + esc(f.good) + "</dd></div><div><dt>Păstrare</dt><dd>" + esc(f.keep) + "</dd></div></dl>" +
      (f.warn ? '<p class="small"><b>Atenție:</b> ' + esc(f.warn) + "</p>" : "") + "</div></article>";
  }

  function mount() {
    $$("[data-packs]").forEach(function (el) {
      var only = el.getAttribute("data-packs");
      el.innerHTML = TD.collections.filter(function (c) { return !only || only === "all" || only.split(",").indexOf(c.id) > -1; }).map(packCard).join("");
    });
    $$("[data-fruits]").forEach(function (el) { var n = parseInt(el.getAttribute("data-fruits"), 10); el.innerHTML = (n ? TD.fruits.slice(0, n) : TD.fruits).map(fruitCard).join(""); });
    $$("[data-sizes]").forEach(function (el) {
      var cls = ["", "t-sunset", ""];
      el.innerHTML = TD.sizes.map(function (s, i) {
        var pr = set.sizes[s.id];
        return '<article class="tile reveal ' + cls[i] + '" style="min-height:400px"><div class="chips">' + (i === 1 ? '<span class="chip" style="background:#1a0714;color:#fff;border-color:transparent">Cea mai aleasă</span>' : "") + '<span class="chip"' + (i === 1 ? ' style="background:rgba(0,0,0,.12);border-color:rgba(0,0,0,.18)"' : "") + ">" + esc(s.serves.split(" · ")[0]) + "</span></div>" +
          "<h3>" + esc(s.name) + '</h3><div class="big">~' + s.kg + '<span style="font-size:.4em;letter-spacing:-.02em"> kg</span></div><p>' + esc(s.varieties) + " soiuri de fructe" + (pr >= set.freeShipping ? " · livrare inclusă" : "") + "</p>" +
          '<div class="pack-foot" style="margin-top:auto"><div class="price">' + lei(pr) + "<small>" + (pr / s.kg).toFixed(2).replace(".", ",") + ' lei/kg · TVA inclus</small></div><a class="btn ' + (i === 1 ? "btn-dark" : "btn-ghost") + ' btn-sm" href="configurator.html?marime=' + s.id + '">Alege</a></div></article>';
      }).join("");
    });
    $$("[data-img]").forEach(function (el) { el.src = img(el.getAttribute("data-img")); });
    $$("[data-co]").forEach(function (el) { el.textContent = TD.company[el.getAttribute("data-co")]; });
    $$("[data-from]").forEach(function (el) { el.textContent = lei(set.sizes[TD.sizes[0].id]); });
    $$("[data-tiers]").forEach(function (el) {
      el.innerHTML = set.tiers.map(function (t) { return '<div class="stat reveal"><b class="grad">−' + t.pct + "%</b><span>la cutii de peste " + lei(t.min) + "</span></div>"; }).join("");
    });
    var filters = $("[data-filters]");
    if (filters) {
      var seen = {}, opts = [["toate", "Toate"]];
      TD.collections.forEach(function (c) { if (!seen[c.benefit]) { seen[c.benefit] = 1; opts.push([c.benefit, c.benefitLabel]); } });
      filters.innerHTML = opts.map(function (o, i) { return '<button class="filter" aria-pressed="' + (i === 0) + '" data-f="' + o[0] + '">' + esc(o[1]) + "</button>"; }).join("");
      filters.addEventListener("click", function (e) {
        var b = e.target.closest(".filter"); if (!b) return;
        $$(".filter", filters).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        $$(".pack[data-benefit]").forEach(function (p) { p.style.display = b.dataset.f === "toate" || p.dataset.benefit === b.dataset.f ? "" : "none"; });
      });
    }
  }

  function isoOf(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function deliveryDays(asIso) {
    var days = [], d = new Date(); d.setDate(d.getDate() + 1);
    while (days.length < 8) { d.setDate(d.getDate() + 1); var wd = d.getDay(); if (wd >= 2 && wd <= 5 && !(d.getMonth() === 11 && d.getDate() >= 25 && d.getDate() <= 27)) days.push(new Date(d)); }
    return days.map(function (x) { return asIso ? isoOf(x) : x.toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" }); });
  }

  /* ---------- Configurator: colecție → mărime → mesaj și zi ---------- */
  function configurator() {
    var root = $("#config"); if (!root) return;
    var q = new URLSearchParams(location.search);
    var st = { cid: byId(TD.collections, q.get("colectie")) ? q.get("colectie") : TD.collections[0].id, sid: byId(TD.sizes, q.get("marime")) ? q.get("marime") : TD.sizes[1].id, msg: "", date: "", ex: {} };
    var pantry = TD.pantry.filter(function (x) { var p = S.product(x.id); return p && p.active && S.stock(x.id, "online") > 0; });
    function extras() { return Object.keys(st.ex).filter(function (k) { return st.ex[k] > 0; }).map(function (k) { return { pid: k, qty: st.ex[k] }; }); }
    var days = deliveryDays(), isos = deliveryDays(true); st.date = days[0]; st.dateIso = isos[0];
    $("#c-date").innerHTML = days.map(function (x) { return "<option>" + x + "</option>"; }).join("");
    var radio = function (name, val, cur, inner, cls, dis) {
      return '<div class="opt ' + (cls || "") + '"><input type="radio" name="' + name + '" id="' + name + "-" + val + '" value="' + val + '"' + (val === cur ? " checked" : "") + (dis ? " disabled" : "") + '><label class="lbl" for="' + name + "-" + val + '">' + inner + "</label></div>";
    };
    function draw() {
      var c = byId(TD.collections, st.cid);
      if (!S.compose(st.cid, st.sid).ok) { var alt = TD.sizes.filter(function (s) { return S.compose(st.cid, s.id).ok; })[0]; if (alt) st.sid = alt.id; }
      var s = byId(TD.sizes, st.sid), comp = S.compose(st.cid, st.sid, 1, st.dateIso);
      $("#c-collections").innerHTML = TD.collections.map(function (x) {
        var ok = S.available(x.id);
        return radio("cid", x.id, st.cid, "<b>" + esc(x.name) + "</b><span>" + esc(x.benefitLabel) + " · " + esc(ok ? x.tag : "revine curând") + "</span>" + (x.extra ? "<em>+" + lei(x.extra) + "</em>" : ""), "opt-row", !ok);
      }).join("");
      $("#c-sizes").innerHTML = TD.sizes.map(function (x) {
        var ok = S.compose(st.cid, x.id).ok;
        return radio("sid", x.id, st.sid, "<b>" + esc(x.name) + "</b><span>~" + x.kg + " kg · " + esc(x.varieties) + " soiuri<br>" + esc(ok ? x.serves.split(" · ")[0] : "stoc epuizat azi") + "</span><em>" + lei(S.packPrice(st.cid, x.id)) + "</em>", "", !ok);
      }).join("");
      $("#c-inside").innerHTML = comp.ok
        ? "<b>Ce pleacă azi în " + esc(c.name) + " · " + esc(s.name) + "</b>" +
          '<div class="chips">' + comp.lines.map(function (l) { var f = byId(TD.fruits, l.pid); return '<a class="chip" href="fructe.html#' + l.pid + '" title="' + esc(f ? f.nick : "") + '">' + esc(l.name) + " · " + (l.unit === "kg" && est(l.pid, l.qty) ? grams(l.qty) + " (" + est(l.pid, l.qty) + ")" : "") + (l.unit === "kg" && est(l.pid, l.qty) ? "" : qf(l.qty, l.unit)) + "" + "</a>"; }).join("") + "</div>" +
          "<span>" + esc(c.claim) + "</span>" +
          '<span class="small">Compoziția se face automat din fructele aflate acum în stoc, în jur de ' + String(comp.kg).replace(".", ",") + " kg. Țara de origine a fiecărui fruct este trecută pe fișa din cutie.</span>"
        : "<b>Această colecție nu este disponibilă azi.</b><span>Fructele ei nu sunt în stoc. Alege altă colecție sau <a href='cutia-mea.html' style='text-decoration:underline'>compune-ți singur cutia</a>.</span>";
      var p = S.packPrice(st.cid, st.sid), ex = extras(), exT = S.extrasTotal({ extras: ex });
      $("#c-extras").innerHTML = pantry.map(function (x) {
        var pr = S.product(x.id), n = st.ex[x.id] || 0;
        return '<div class="xitem' + (n ? " on" : "") + '"><div class="xitem-img"><span>' + esc(x.name.charAt(0)) + '</span><img src="' + img(x.img) + '" alt="" loading="lazy" onerror="this.remove()"></div><b>' + esc(x.name) + "</b><small>" + esc(x.pack) + " · " + lei(S.priceOf(pr, "online")) + "</small>" +
          (n ? '<span class="qty"><button type="button" data-x="-1" data-p="' + x.id + '" aria-label="Scade">−</button><span>' + n + '</span><button type="button" data-x="1" data-p="' + x.id + '" aria-label="Adaugă">+</button></span>' : '<button type="button" class="btn btn-ghost btn-sm" data-x="1" data-p="' + x.id + '">Adaugă</button>') + "</div>";
      }).join("");
      $("#c-price").innerHTML = "<small>Total, TVA inclus" + (ex.length ? " · cutie " + lei(p) + " + cămară " + lei(exT) : " · " + (p / s.kg).toFixed(2).replace(".", ",") + " lei/kg") + "</small>" + lei(p + exT);
      $("#c-add").disabled = !comp.ok; $("#c-add").style.opacity = comp.ok ? "" : ".45";
      $("#c-title").textContent = c.name; $("#c-sub").textContent = c.desc;
      var stage = $("#stage"), want = img(c.img), cur = $("img.on", stage);
      if (!cur || cur.getAttribute("src") !== want) {
        var ni = document.createElement("img"); ni.src = want; ni.alt = c.alt; stage.appendChild(ni);
        requestAnimationFrame(function () { requestAnimationFrame(function () { ni.classList.add("on"); if (cur) { cur.classList.remove("on"); setTimeout(function () { cur.remove(); }, 800); } }); });
      }
      $("#stage-chips").innerHTML = '<span class="chip">' + esc(c.benefitLabel) + '</span><span class="chip">' + esc(s.name) + " · ~" + s.kg + ' kg</span><span class="chip">' + comp.lines.length + " soiuri</span>";
    }
    root.addEventListener("change", function (e) {
      var t = e.target;
      if (t.name === "cid" || t.name === "sid") { st[t.name] = t.value; draw(); }
      if (t.id === "c-date") { st.date = t.value; st.dateIso = isos[t.selectedIndex]; draw(); }
    });
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-x]"); if (!b) return;
      var n = (st.ex[b.dataset.p] || 0) + +b.dataset.x;
      if (n > S.stock(b.dataset.p, "online")) { toast("Atât avem în stoc azi."); return; }
      st.ex[b.dataset.p] = Math.max(0, n); var sc = $("#c-extras").scrollLeft; draw(); $("#c-extras").scrollLeft = sc;
    });
    $("#c-msg").addEventListener("input", function (e) { st.msg = e.target.value; $("#c-msg-n").textContent = e.target.value.length; });
    $("#c-add").addEventListener("click", function () {
      cart.add({ type: "pack", cid: st.cid, sid: st.sid, msg: st.msg.trim(), date: st.date, dateIso: st.dateIso, extras: extras() }); st.ex = {}; draw();
      toast('Adăugat în coș ✓ <a href="cos.html">Vezi coșul →</a>');
    });
    draw();
  }

  /* ---------- Categorii: bară fixă sus, toate categoriile una sub alta, se marchează cea la care ai ajuns ---------- */
  function catSections(bar, list, groups, itemsOf, card) {
    var used = groups.filter(function (g) { return itemsOf(g[0]).length; });
    if (!bar.dataset.ready) {
      bar.dataset.ready = "1"; bar.classList.add("catbar"); list.className = "catlist";
      bar.innerHTML = used.map(function (g, i) { return '<button class="filter" data-go="' + g[0] + '" aria-pressed="' + (i === 0) + '">' + esc(g[1]) + "</button>"; }).join("");
      bar.addEventListener("click", function (e) {
        var b = e.target.closest("[data-go]"); if (!b) return;
        var sec = $('[data-sec="' + b.dataset.go + '"]', list); if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      var tick = false, spy = function () {
        tick = false;
        var line = bar.getBoundingClientRect().bottom + 24, cur = null;
        $$("[data-sec]", list).forEach(function (s) { if (s.getBoundingClientRect().top <= line) cur = s.dataset.sec; });
        cur = cur || (used[0] && used[0][0]);
        $$("[data-go]", bar).forEach(function (b) {
          var on = b.dataset.go === cur; if (String(on) === b.getAttribute("aria-pressed")) return;
          b.setAttribute("aria-pressed", on);
          if (on) bar.scrollTo({ left: b.offsetLeft - bar.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" });
        });
      };
      window.addEventListener("scroll", function () { if (!tick) { tick = true; setTimeout(spy, 60); } }, { passive: true });
    }
    list.innerHTML = used.map(function (g) { return '<section class="catsec" data-sec="' + g[0] + '"><h2 class="catsec-h">' + esc(g[1]) + ' <span>' + itemsOf(g[0]).length + '</span></h2><div class="bgrid">' + itemsOf(g[0]).map(card).join("") + "</div></section>"; }).join("");
  }

  /* ---------- Cutia mea: orice produs din stoc, cu discount progresiv ---------- */
  function builder() {
    var root = $("#builder"); if (!root) return;
    var sel = {};
    var groups = [["fructe", "Fructe proaspete"]].concat(TD.pantryGroups).concat([["altele", "Altele"]]);
    function groupOf(p) { return p.cat === "fructe" ? "fructe" : (byId(TD.pantry, p.id) || {}).group || "altele"; }
    var prods = S.db.products.filter(function (p) { return p.active && S.stock(p.id, "online") > 0; });
    function step(p) { return p.unit === "kg" ? 0.25 : 1; }
    function lines() { return Object.keys(sel).filter(function (k) { return sel[k] > 0; }).map(function (k) { return { pid: k, qty: sel[k] }; }); }
    function card(p) {
      var f = byId(TD.fruits, p.id), pa = byId(TD.pantry, p.id) || { pack: "", desc: "" }, q = sel[p.id] || 0, st = S.stock(p.id, "online");
      return '<article class="bitem' + (q ? " on" : "") + '">' +
        '<div class="bitem-img">' + "<span>" + esc(p.name.charAt(0)) + "</span>" + (f || pa.img ? '<img src="' + img(f ? f.img : pa.img) + '" alt="" loading="lazy" onerror="this.remove()">' : "") + (st <= step(p) * 5 ? "<em>ultimele " + qf(st, p.unit) + "</em>" : "") + (S.promoOf(p.id) ? '<em class="promo">−' + Math.round((1 - S.priceOf(p, "online") / p.priceOnline) * 100) + "%</em>" : "") + "</div>" +
        '<div class="bitem-body"><h3>' + esc(p.name) + "</h3><p>" + esc(f ? "„" + f.nick + "”" : [pa.pack, pa.desc].filter(Boolean).join(" · ")) + "</p>" +
        (p.cat !== "fructe" ? "" : '<small class="est">' + (p.unit === "kg" ? (est(p.id, q || 0.25) ? grams(q || 0.25) + " " + est(p.id, q || 0.25) : "se adaugă câte 250 g") : "≈ " + grams(p.unitKg) + " · " + lei(S.priceOf(p, "online") / p.unitKg) + "/kg") + "</small>") +
        '<div class="bitem-foot"><div class="price">' + (S.promoOf(p.id) ? '<s class="was">' + lei(p.priceOnline) + "</s> " : "") + lei(S.priceOf(p, "online")) + "<small>/ " + (p.unit === "kg" ? "kg" : "bucată") + "</small></div>" +
        (q ? '<span class="qty"><button data-b="-1" data-p="' + p.id + '" aria-label="Scade">−</button><span>' + String(q).replace(".", ",") + '</span><button data-b="1" data-p="' + p.id + '" aria-label="Adaugă">+</button></span>'
           : '<button class="btn btn-ghost btn-sm" data-b="1" data-p="' + p.id + '">Adaugă</button>') + "</div></div></article>";
    }
    function draw() {
      catSections($("#b-filters"), $("#b-grid"), groups, function (g) { return prods.filter(function (p) { return groupOf(p) === g; }); }, card);
      var ls = lines(), q = S.quoteCustom(ls), tiers = set.tiers, max = tiers[tiers.length - 1].min * 1.1;
      $("#b-sum").innerHTML =
        '<h2 class="h3">Cutia ta</h2>' +
        (ls.length ? '<div class="blines">' + q.lines.map(function (l) { return '<div class="sumrow"><span>' + qf(l.qty, l.unit) + " × " + esc(l.name) + "</span><span>" + (l.price < l.full ? '<s class="muted">' + lei(l.full * l.qty) + "</s> " : "") + lei(l.price * l.qty) + "</span></div>"; }).join("") + "</div>"
                   : '<p class="muted">Adaugă primul produs. Poți amesteca fructe proaspete cu produse din cămară.</p>') +
        '<div class="tierbar" aria-hidden="true"><i style="width:' + Math.min(100, q.subtotal / max * 100) + '%"></i>' + tiers.map(function (t) { return '<b style="left:' + t.min / max * 100 + '%" class="' + (q.subtotal >= t.min ? "hit" : "") + '">−' + t.pct + "%</b>"; }).join("") + "</div>" +
        '<p class="small">' + (q.next ? "Mai adaugă <b>" + lei(q.next.min - q.subtotal) + "</b> și primești <b>−" + q.next.pct + "%</b> la toată cutia." : "Ai atins reducerea maximă: <b>−" + q.pct + "%</b>.") + "</p>" +
        (q.discount ? '<div class="sumrow"><span>Reducere' + (q.pct ? " −" + q.pct + "%" : "") + "</span><span>−" + lei(q.discount) + "</span></div>" : "") +
        '<div class="sumrow total"><span>Total</span><span>' + lei(q.total) + "</span></div>" +
        '<p class="small muted">' + (ls.length ? "Aproximativ " + String(q.kg).replace(".", ",") + " kg · TVA inclus" : "TVA inclus") + (q.total >= set.freeShipping ? " · livrare gratuită" : "") + "</p>" +
        '<button class="btn btn-primary btn-block" id="b-add"' + (ls.length ? "" : " disabled style='opacity:.45'") + '>Adaugă cutia în coș <span class="arr">→</span></button>';
      $("#b-mobile").innerHTML = '<div class="price"><small>' + (ls.length === 1 ? "1 produs" : ls.length + " produse") + (q.pct ? " · −" + q.pct + "%" : "") + "</small>" + lei(q.total) + '</div><a class="btn btn-primary" href="#b-sum">Vezi cutia</a>';
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-b]");
      if (b) {
        var p = S.product(b.dataset.p), n = S.r2((sel[p.id] || 0) + step(p) * +b.dataset.b);
        if (n > S.stock(p.id, "online")) { toast("Atât avem în stoc azi."); return; }
        sel[p.id] = Math.max(0, n); draw(); return;
      }
      if (e.target.closest("#b-add") && lines().length) {
        cart.add({ type: "custom", lines: lines(), msg: "", date: deliveryDays()[0], dateIso: deliveryDays(true)[0] }); sel = {}; draw();
        toast('Cutia ta e în coș ✓ <a href="cos.html">Vezi coșul →</a>');
      }
    });
    draw();
  }

  /* ---------- Cămară: produse care se pun direct în coș, lângă cutie ---------- */
  function addSide(pid, n) {
    var items = cart.get(), side = items.filter(function (x) { return x.side; })[0];
    if (!side) { side = { type: "custom", side: true, lines: [], msg: "", date: "", qty: 1 }; items.push(side); }
    var l = side.lines.filter(function (x) { return x.pid === pid; })[0];
    if (!l) { l = { pid: pid, qty: 0 }; side.lines.push(l); }
    if (l.qty + n > S.stock(pid, "online")) { toast("Atât avem în stoc azi."); return false; }
    l.qty = Math.max(0, l.qty + n); side.lines = side.lines.filter(function (x) { return x.qty > 0; });
    if (!side.lines.length) items.splice(items.indexOf(side), 1);
    cart.set(items); return true;
  }
  function pantryPage() {
    var root = $("#pantry"); if (!root) return;
    function inCart(pid) { var side = cart.get().filter(function (x) { return x.side; })[0], l = side && side.lines.filter(function (x) { return x.pid === pid; })[0]; return l ? l.qty : 0; }
    function draw() {
      var list = TD.pantry.filter(function (x) { var p = S.product(x.id); return p && p.active; });
      catSections($("#p-filters"), $("#p-grid"), TD.pantryGroups, function (g) { return list.filter(function (x) { return x.group === g; }); }, function (x) {
        var p = S.product(x.id), st = S.stock(x.id, "online"), q = inCart(x.id);
        return '<article class="bitem' + (q ? " on" : "") + '"><div class="bitem-img"><span>' + esc(x.name.charAt(0)) + '</span><img src="' + img(x.img) + '" alt="' + esc(x.name) + '" loading="lazy" onerror="this.remove()">' + (S.promoOf(p.id) ? '<em class="promo">−' + Math.round((1 - S.priceOf(p, "online") / p.priceOnline) * 100) + "%</em>" : "") + "</div>" +
          '<div class="bitem-body"><h3>' + esc(x.name) + "</h3><p>" + esc(x.pack + " · " + x.desc) + "</p>" +
          '<div class="bitem-foot"><div class="price">' + (S.promoOf(p.id) ? '<s class="was">' + lei(p.priceOnline) + "</s> " : "") + lei(S.priceOf(p, "online")) + "</div>" +
          (st <= 0 ? '<span class="stockchip">Revine curând</span>' : q ? '<span class="qty"><button data-pa="-1" data-p="' + x.id + '" aria-label="Scade">−</button><span>' + q + '</span><button data-pa="1" data-p="' + x.id + '" aria-label="Adaugă">+</button></span>' : '<button class="btn btn-ghost btn-sm" data-pa="1" data-p="' + x.id + '">Adaugă în coș</button>') + "</div></div></article>";
      });
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pa]"); if (!b) return;
      if (addSide(b.dataset.p, +b.dataset.pa) && +b.dataset.pa > 0 && inCart(b.dataset.p) === 1) toast('Adăugat în coș ✓ <a href="cos.html">Vezi coșul →</a>');
      draw();
    });
    draw();
  }

  /* ---------- Coș ---------- */
  function itemView(x) {
    if (x.type === "custom") {
      var q = S.quoteCustom(x.lines);
      return { title: x.side ? "Din cămară" : "Cutia mea", meta: q.lines.map(function (l) { return qf(l.qty, l.unit) + " " + esc(l.name); }).join(", ") + (q.pct ? "<br>Reducere −" + q.pct + "% aplicată" : ""), im: img(x.side && x.lines[0] && (byId(TD.pantry, x.lines[0].pid) || {}).img || "builder") };
    }
    var c = byId(TD.collections, x.cid), s = byId(TD.sizes, x.sid), ok = S.compose(x.cid, x.sid, x.qty).ok;
    return { title: c.name + " · " + s.name, meta: "~" + s.kg + " kg · " + s.varieties + " soiuri" + (x.date ? "<br>Livrare: " + esc(x.date) : "") + (x.msg ? "<br>Mesaj: „" + esc(x.msg) + "”" : "") + (S.extrasOf(x).length ? "<br>Din cămară: " + S.extrasOf(x).map(function (e) { return e.qty + " × " + esc(S.product(e.pid).name); }).join(", ") : "") + (ok ? "" : '<br><b style="color:var(--sun)">Nu mai este în stoc în această cantitate.</b>'), im: img(c.img) };
  }
  function cartPage() {
    var root = $("#cart"); if (!root) return;
    function draw() {
      var items = cart.get();
      if (!items.length) {
        root.innerHTML = '<div class="card center stack" style="justify-items:center;padding:64px 24px"><h2 class="h3">Coșul tău e gol — deocamdată.</h2><p class="muted">Alege un pachet gata făcut sau compune-ți singur cutia.</p><div class="row"><a class="btn btn-primary" href="pachete.html">Vezi pachetele <span class="arr">→</span></a><a class="btn btn-ghost" href="cutia-mea.html">Compune cutia ta</a></div></div>';
        return;
      }
      var sub = cart.total(), ship = shipFor(sub), have = {};
      items.forEach(function (x) { (x.type === "custom" ? x.lines : S.extrasOf(x)).forEach(function (l) { have[l.pid] = 1; }); });
      var sug = TD.pantry.filter(function (x) { var p = S.product(x.id); return p && p.active && !have[x.id] && S.stock(x.id, "online") > 0; }).slice(0, 8);
      var upsell = sug.length ? '<div class="card upsell"><h2 class="h3">Pune ceva și din cămară</h2><p class="small muted">Pleacă în același colet, fără cost de livrare în plus.</p><div class="xrow">' + sug.map(function (x) {
        return '<div class="xitem"><div class="xitem-img"><span>' + esc(x.name.charAt(0)) + '</span><img src="' + img(x.img) + '" alt="" loading="lazy" onerror="this.remove()"></div><b>' + esc(x.name) + "</b><small>" + esc(x.pack) + " · " + lei(S.priceOf(S.product(x.id), "online")) + '</small><button class="btn btn-ghost btn-sm" data-side="' + x.id + '">Adaugă</button></div>';
      }).join("") + '</div><a class="link" href="camara.html">Vezi toată cămara <span class="arr">→</span></a></div>' : "";
      root.innerHTML = '<div class="cart-layout"><div class="stack">' + items.map(function (x, i) {
        var v = itemView(x);
        return '<div class="cart-item"><img src="' + v.im + '" alt=""><div><h3>' + esc(v.title) + '</h3><div class="meta">' + v.meta + "</div>" +
          '<div><span class="qty"><button data-q="-1" data-i="' + i + '" aria-label="Scade cantitatea">−</button><span>' + x.qty + '</span><button data-q="1" data-i="' + i + '" aria-label="Crește cantitatea">+</button></span><button class="remove" data-rm="' + i + '">Șterge</button></div></div>' +
          '<div class="price">' + lei(S.itemPrice(x) * x.qty) + "</div></div>";
      }).join("") + upsell + "</div>" +
        '<aside class="card summary"><h2 class="h3">Sumar comandă</h2>' +
        '<div class="sumrow"><span>Produse</span><span>' + lei(sub) + "</span></div>" +
        '<div class="sumrow"><span>Livrare prin curier</span><span>' + (ship ? lei(ship) : "gratuită") + "</span></div>" +
        (ship ? '<p class="small muted">Mai adaugă ' + lei(set.freeShipping - sub) + " pentru livrare gratuită, sau ridică gratuit din magazin.</p>" : "") +
        '<div class="sumrow total"><span>Total</span><span>' + lei(sub + ship) + "</span></div>" +
        '<p class="small muted">Prețurile includ TVA. Fructele proaspete sunt produse perisabile, exceptate de la dreptul de retragere de 14 zile — vezi <a href="retur.html" style="text-decoration:underline">Garanția de prospețime</a>.</p>' +
        '<a class="btn btn-primary btn-block" href="comanda.html">Continuă spre comandă <span class="arr">→</span></a>' +
        '<a class="btn btn-ghost btn-block" href="pachete.html">Mai adaugă un pachet</a></aside></div>';
    }
    root.addEventListener("click", function (e) {
      var t = e.target, items = cart.get();
      if (t.dataset.q) { var it = items[+t.dataset.i]; it.qty = Math.max(1, it.qty + +t.dataset.q); cart.set(items); draw(); }
      if (t.dataset.rm) { items.splice(+t.dataset.rm, 1); cart.set(items); draw(); }
      if (t.dataset.side) {
        addSide(t.dataset.side, 1); draw();
      }
    });
    draw();
  }

  /* ---------- Comandă ---------- */
  function checkoutPage() {
    var form = $("#checkout"); if (!form) return;
    var sum = $("#checkout-summary");
    function delivery() { return (form.querySelector("[name=delivery]:checked") || {}).value || "curier"; }
    function draw() {
      var items = cart.get(), sub = cart.total(), d = delivery(), ship = items.length ? shipFor(sub, d) : 0;
      sum.innerHTML = '<h2 class="h3">Comanda ta</h2>' + (items.length ? items.map(function (x) { return '<div class="sumrow"><span>' + x.qty + " × " + esc(itemView(x).title) + "</span><span>" + lei(S.itemPrice(x) * x.qty) + "</span></div>"; }).join("")
        : '<p class="muted">Coșul este gol. <a href="pachete.html" style="text-decoration:underline">Alege un pachet</a>.</p>') +
        '<div class="sumrow"><span>' + (d === "ridicare" ? "Ridicare din magazin" : "Livrare prin curier") + "</span><span>" + (ship ? lei(ship) : "gratuită") + '</span></div><div class="sumrow total"><span>Total de plată</span><span>' + lei(sub + ship) + '</span></div><p class="small muted">TVA inclus.</p>';
      $$("[data-only]", form).forEach(function (el) { var on = el.getAttribute("data-only") === d; el.hidden = !on; $$("input", el).forEach(function (i) { i.disabled = !on; }); });
    }
    form.addEventListener("change", draw);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var items = cart.get(), old = $(".note[role=alert]", form); if (old) old.remove();
      var fail = function (m) { var n = document.createElement("div"); n.className = "note"; n.setAttribute("role", "alert"); n.innerHTML = "<b>Nu am putut plasa comanda.</b> " + esc(m); form.appendChild(n); n.scrollIntoView({ behavior: "smooth", block: "center" }); };
      if (!items.length) return fail("Coșul este gol.");
      var v = function (id) { var el = $("#" + id); return el ? el.value.trim() : ""; };
      var res = S.placeOrder(items, { name: v("k-n"), email: v("k-e"), phone: v("k-t"), recipient: v("k-dn"), recipientPhone: v("k-dt"), address: [v("k-da"), v("k-dl"), v("k-dj")].filter(Boolean).join(", ") },
        (form.querySelector("[name=pay]:checked") || {}).value || "card", delivery());
      if (res.error) return fail(res.error + " Verifică coșul și încearcă din nou.");
      cart.set([]);
      var o = res.order;
      $("#main").innerHTML = '<section class="page-hero"><div class="aurora soft"><i></i><i></i><i></i><i></i></div><div class="wrap"><span class="eyebrow">Comanda ' + esc(o.id) + '</span><h1>Mulțumim. <span class="serif grad">Am primit comanda.</span></h1>' +
        '<p class="lead">' + (o.delivery === "ridicare" ? "Te anunțăm prin SMS când cutia e gata de ridicat din magazin." : "Pregătim cutia și îți trimitem pe e-mail confirmarea, cu numărul de urmărire al coletului.") + "</p></div></section>" +
        '<section class="section section-tight" style="padding-top:0"><div class="wrap" style="max-width:760px"><div class="card stack"><h2 class="h3">Rezumat</h2>' +
        o.rows.map(function (r) { return '<div class="sumrow"><span>' + r.qty + " × " + esc(r.label) + "<br><span class='small'>" + r.lines.map(function (l) { return qf(l.qty, l.unit || S.product(l.pid).unit) + " " + esc(l.name || S.product(l.pid).name); }).join(", ") + "</span></span><span>" + lei(r.price * r.qty) + "</span></div>"; }).join("") +
        '<div class="sumrow"><span>' + (o.delivery === "ridicare" ? "Ridicare din magazin" : "Livrare") + "</span><span>" + (o.ship ? lei(o.ship) : "gratuită") + '</span></div><div class="sumrow total"><span>Total</span><span>' + lei(o.total) + "</span></div>" +
        '<p class="note"><b>Versiune de test.</b> Comanda a fost înregistrată în gestiune și stocul a fost scăzut, dar nu s-a încasat nimic și nu s-a trimis niciun e-mail. O poți vedea în <a href="gestiune.html">panoul de gestiune</a>.</p>' +
        '<a class="btn btn-primary" href="index.html" style="justify-self:start">Înapoi la prima pagină</a></div></div></section>';
      window.scrollTo(0, 0);
    });
    draw();
  }

  function forms() {
    $$("form[data-demo]").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var box = document.createElement("div"); box.className = "note"; box.setAttribute("role", "status");
        box.innerHTML = "<b>Versiune de test.</b> " + esc(f.getAttribute("data-demo")) + " Nicio informație nu a fost trimisă sau salvată.";
        var old = $(".note[role=status]", f); if (old) old.remove();
        f.appendChild(box); box.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }
  function reveal() {
    var els = $$(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (ents) { ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (e, i) { e.style.transitionDelay = Math.min(i % 6, 5) * 70 + "ms"; io.observe(e); });
  }

  document.addEventListener("error", function (e) { if (e.target && e.target.tagName === "IMG") e.target.classList.add("broken"); }, true);
  header(); mount(); configurator(); builder(); pantryPage(); cartPage(); checkoutPage(); forms(); footer(); cart.badge(); reveal(); cookieBanner();
})();
