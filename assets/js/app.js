/* Tropilife — logică comună: header, footer, coș, cookies, randări.
   Site static de concept: coșul se ține în localStorage, comanda nu se trimite nicăieri. */
(function () {
  "use strict";
  var TD = window.TD;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var lei = function (n) { return n.toLocaleString("ro-RO") + " lei"; };
  var byId = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };
  var img = function (key) { return "assets/img/" + (TD.img[key] || key); };
  var page = document.body.dataset.page || "";

  /* ---------- Preț ---------- */
  function priceOf(cid, sid, wid) {
    var c = byId(TD.collections, cid), s = byId(TD.sizes, sid), w = byId(TD.wraps, wid);
    var p = s.price + (c.extra || 0);
    if (w && !(s.includes || []).includes(w.id)) p += w.price;
    return p;
  }
  TD.priceOf = priceOf;

  /* ---------- Coș ---------- */
  var KEY = "tropilife_cart";
  var cart = {
    get: function () { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
    set: function (items) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} cart.badge(); },
    add: function (it) {
      var items = cart.get();
      var same = items.filter(function (x) { return x.cid === it.cid && x.sid === it.sid && x.wid === it.wid && x.msg === it.msg && x.date === it.date; })[0];
      if (same) same.qty += it.qty || 1; else { it.qty = it.qty || 1; items.push(it); }
      cart.set(items);
    },
    count: function () { return cart.get().reduce(function (a, x) { return a + x.qty; }, 0); },
    total: function () { return cart.get().reduce(function (a, x) { return a + priceOf(x.cid, x.sid, x.wid) * x.qty; }, 0); },
    badge: function () { var b = $(".cart-count"); if (!b) return; var n = cart.count(); b.textContent = n; b.hidden = !n; }
  };
  TD.cart = cart;

  function toast(html) {
    var t = $(".toast") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "toast" }));
    t.setAttribute("role", "status");
    t.innerHTML = html; t.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("on"); }, 4200);
  }
  TD.toast = toast;

  /* ---------- Header + footer ---------- */
  var LOGO = '<svg class="logo-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><defs><linearGradient id="lg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff2d87"/><stop offset=".55" stop-color="#ff7a1a"/><stop offset="1" stop-color="#ffd23f"/></linearGradient></defs><circle cx="20" cy="20" r="17" fill="url(#lg)"/><path d="M11 29C11 17.5 18.5 10.5 29.5 11 30 22 23 29.5 11 29Z" fill="#0c0716"/><path d="M11.6 28.4 24.5 15.5" stroke="url(#lg)" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var NAV = [
    ["pachete.html", "Pachete", "pachete"],
    ["craciun.html", "Crăciun", "craciun"],
    ["fructe.html", "Ghidul fructelor", "fructe"],
    ["corporate.html", "Pentru companii", "corporate"],
    ["despre.html", "Povestea", "despre"]
  ];

  function header() {
    var h = document.createElement("div");
    h.innerHTML =
      '<a class="skip" href="#main">Sari la conținut</a>' +
      '<div class="topbar">🎄 Pentru livrare înainte de Crăciun, comandă până <b>joi, 17 decembrie</b> · <a href="livrare.html">Detalii livrare</a></div>' +
      '<header class="header"><div class="wrap">' +
      '<a class="logo" href="index.html" aria-label="Tropilife — acasă">' + LOGO + '<span>tropi<b>life</b></span></a>' +
      '<nav class="nav" id="nav" aria-label="Meniu principal">' +
      NAV.map(function (n) { return '<a href="' + n[0] + '"' + (page === n[2] ? ' aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") +
      "</nav>" +
      '<div class="header-actions">' +
      '<a class="btn btn-primary btn-sm cta-desktop" href="configurator.html">Compune cutia</a>' +
      '<a class="cart-btn" href="cos.html" aria-label="Coșul meu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg><span class="cart-count" hidden>0</span></a>' +
      '<button class="burger" aria-label="Deschide meniul" aria-expanded="false" aria-controls="nav"><span></span></button>' +
      "</div></div></header>";
    document.body.prepend.apply(document.body, Array.prototype.slice.call(h.childNodes));
    var b = $(".burger"), n = $("#nav");
    b.addEventListener("click", function () { var o = n.classList.toggle("open"); b.setAttribute("aria-expanded", o); });
  }

  function footer() {
    var co = TD.company;
    var f = document.createElement("footer");
    f.className = "footer";
    f.innerHTML =
      '<div class="wrap">' +
      '<div class="footer-grid">' +
      '<div class="footer-brand"><a class="logo" href="index.html">' + LOGO + "<span>tropi<b>life</b></span></a>" +
      "<p>Soare proaspăt, în plină iarnă. Fructe tropicale alese, explicate pe înțelesul tuturor și livrate oriunde în România.</p>" +
      '<div class="pay" aria-label="Metode de plată"><span>Visa</span><span>Mastercard</span><span>Apple Pay</span><span>Google Pay</span><span>Ramburs</span><span>OP pentru firme</span></div></div>' +
      "<div><h4>Cumpără</h4><ul>" +
      '<li><a href="pachete.html">Toate pachetele</a></li><li><a href="configurator.html">Compune cutia</a></li><li><a href="craciun.html">Colecția de Crăciun</a></li><li><a href="corporate.html">Pentru companii</a></li><li><a href="fructe.html">Ghidul fructelor</a></li></ul></div>' +
      "<div><h4>Ajutor</h4><ul>" +
      '<li><a href="livrare.html">Livrare și plată</a></li><li><a href="retur.html">Retur și reclamații</a></li><li><a href="index.html#faq">Întrebări frecvente</a></li><li><a href="contact.html">Contact</a></li><li><a href="despre.html">Povestea noastră</a></li></ul></div>' +
      "<div><h4>Legal</h4><ul>" +
      '<li><a href="termeni.html">Termeni și condiții</a></li><li><a href="confidentialitate.html">Politica de confidențialitate</a></li><li><a href="cookies.html">Politica de cookies</a></li><li><a href="#" data-cookie-settings>Setări cookies</a></li><li><a href="https://anpc.ro" target="_blank" rel="noopener">ANPC</a></li></ul></div>' +
      "</div>" +
      '<div class="company"><div>' +
      "<b>" + esc(co.name) + "</b> · CUI: " + esc(co.cui) + " · Nr. Reg. Com.: " + esc(co.reg) + " · Capital social: " + esc(co.capital) + "<br>" +
      "Sediu social: " + esc(co.address) + "<br>" +
      'Telefon: <a href="tel:' + esc(co.phoneHref) + '">' + esc(co.phone) + '</a> · E-mail: <a href="mailto:' + esc(co.email) + '">' + esc(co.email) + "</a> · Program: " + esc(co.hours) +
      "</div>" +
      '<div class="anpc"><a href="https://reclamatiisal.anpc.ro" target="_blank" rel="noopener" aria-label="ANPC — Soluționarea alternativă a litigiilor (SAL)"><img src="assets/img/anpc-sal.svg" width="250" height="50" alt="ANPC — Soluționarea alternativă a litigiilor" style="height:50px;width:250px"></a></div>' +
      "</div>" +
      '<div class="footer-bottom"><span>© ' + new Date().getFullYear() + " Tropilife — marcă operată de " + esc(co.name) + '. Toate prețurile includ TVA.</span><span>Fotografii: Unsplash, Wikimedia Commons · <a href="assets/img/CREDITS.md">credite</a></span></div>' +
      '<div class="footer-word" aria-hidden="true">tropilife</div>' +
      "</div>";
    document.body.appendChild(f);
  }

  /* ---------- Cookies (Legea 506/2004: opt-in, refuzul la fel de vizibil) ---------- */
  var CK = "tropilife_cookies";
  function cookieBanner(force) {
    var saved; try { saved = localStorage.getItem(CK); } catch (e) {}
    if (saved && !force) return;
    var old = $(".cookie"); if (old) old.remove();
    var c = document.createElement("div");
    c.className = "cookie"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", "Preferințe cookies");
    c.innerHTML =
      "<h3>Un strop de cookies? 🍪</h3>" +
      '<p>Folosim cookies strict necesare pentru coș și comandă. Cu acordul tău, folosim și cookies de analiză ca să îmbunătățim site-ul. Detalii în <a href="cookies.html" style="text-decoration:underline">Politica de cookies</a>.</p>' +
      '<div class="cookie-actions"><button class="btn btn-ghost btn-sm" data-ck="necesare">Doar necesare</button><button class="btn btn-light btn-sm" data-ck="toate">Accept toate</button></div>';
    document.body.appendChild(c);
    c.addEventListener("click", function (e) {
      var v = e.target.getAttribute && e.target.getAttribute("data-ck");
      if (!v) return;
      try { localStorage.setItem(CK, v); } catch (err) {}
      c.remove();
    });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-cookie-settings]");
    if (a) { e.preventDefault(); cookieBanner(true); }
  });

  /* ---------- Șabloane ---------- */
  function packCard(c) {
    var from = priceOf(c.id, TD.sizes[0].id, "cutie");
    return '<a class="pack reveal" href="configurator.html?colectie=' + c.id + '" style="--glow:' + c.glow + ";--tint:" + c.tint + '" data-benefit="' + c.benefit + '">' +
      '<div class="pack-img"><img src="' + img(c.img) + '" alt="' + esc(c.alt) + '" loading="lazy"></div>' +
      '<div class="pack-top"><span class="chip">' + esc(c.benefitLabel) + "</span>" + (c.badge ? '<span class="chip chip-solid">' + esc(c.badge) + "</span>" : "") + "</div>" +
      '<div class="pack-body"><h3>' + esc(c.name) + "</h3><p>" + esc(c.short) + "</p>" +
      '<div class="chips">' + c.fruits.slice(0, 4).map(function (id) { var f = byId(TD.fruits, id); return f ? '<span class="chip">' + esc(f.name) + "</span>" : ""; }).join("") + (c.fruits.length > 4 ? '<span class="chip">+' + (c.fruits.length - 4) + "</span>" : "") + "</div>" +
      '<div class="pack-foot"><div class="price"><small>de la</small>' + lei(from) + '</div><span class="round-arrow" aria-hidden="true">→</span></div></div></a>';
  }
  function fruitCard(f) {
    return '<article class="fruit reveal" id="' + f.id + '">' +
      '<div class="fruit-img"><img src="' + img(f.img) + '" alt="' + esc(f.name) + '" loading="lazy"><span class="chip">' + esc(f.origin) + "</span></div>" +
      '<div class="fruit-body"><h3>' + esc(f.name) + '</h3><div class="fruit-nick">„' + esc(f.nick) + '”</div><p>' + esc(f.taste) + "</p>" +
      '<dl class="fruit-meta"><div><dt>Cum îl mănânci</dt><dd>' + esc(f.eat) + "</dd></div><div><dt>E copt când</dt><dd>" + esc(f.ripe) + "</dd></div><div><dt>Se remarcă prin</dt><dd>" + esc(f.good) + "</dd></div><div><dt>Păstrare</dt><dd>" + esc(f.keep) + "</dd></div></dl>" +
      (f.warn ? '<p class="small"><b>Atenție:</b> ' + esc(f.warn) + "</p>" : "") +
      "</div></article>";
  }
  function wrapCard(w) {
    return '<article class="wrapcard reveal' + (w.rec ? " rec" : "") + '"><div class="wrapcard-img"><img src="' + img(w.img) + '" alt="' + esc(w.name) + '" loading="lazy"></div>' +
      '<div class="wrapcard-body"><div class="chips">' + (w.rec ? '<span class="chip chip-solid">Recomandarea noastră</span>' : "") + '<span class="chip">' + esc(w.priceLabel) + "</span></div><h3>" + esc(w.name) + "</h3><p>" + esc(w.desc) + '</p><p class="small muted">' + esc(w.best) + "</p></div></article>";
  }

  function mount() {
    $$("[data-packs]").forEach(function (el) {
      var only = el.getAttribute("data-packs");
      var list = TD.collections.filter(function (c) { return !only || only === "all" || only.split(",").indexOf(c.id) > -1; });
      el.innerHTML = list.map(packCard).join("");
    });
    $$("[data-fruits]").forEach(function (el) {
      var n = parseInt(el.getAttribute("data-fruits"), 10);
      el.innerHTML = (n ? TD.fruits.slice(0, n) : TD.fruits).map(fruitCard).join("");
    });
    $$("[data-wraps]").forEach(function (el) { el.innerHTML = TD.wraps.map(wrapCard).join(""); });
    $$("[data-sizes]").forEach(function (el) {
      var cls = ["", "t-sunset", ""];
      el.innerHTML = TD.sizes.map(function (s, i) {
        return '<article class="tile reveal ' + cls[i] + '" style="min-height:400px">' +
          '<div class="chips">' + (i === 1 ? '<span class="chip" style="background:#1a0714;color:#fff;border-color:transparent">Cea mai aleasă</span>' : "") + '<span class="chip"' + (i === 1 ? ' style="background:rgba(0,0,0,.12);border-color:rgba(0,0,0,.18)"' : "") + ">" + esc(s.serves.split(" · ")[0]) + "</span></div>" +
          "<h3>" + esc(s.name) + '</h3><div class="big">~' + s.kg + '<span style="font-size:.4em;letter-spacing:-.02em"> kg</span></div>' +
          "<p>" + esc(s.varieties) + " soiuri de fructe" + (s.serves.split(" · ")[1] ? " · " + esc(s.serves.split(" · ")[1]) : "") + "</p>" +
          '<div class="pack-foot" style="margin-top:auto"><div class="price">' + lei(s.price) + "<small>" + (s.price / s.kg).toFixed(2).replace(".", ",") + ' lei/kg · TVA inclus</small></div><a class="btn ' + (i === 1 ? "btn-dark" : "btn-ghost") + ' btn-sm" href="configurator.html?marime=' + s.id + '">Alege</a></div></article>';
      }).join("");
    });
    $$("[data-img]").forEach(function (el) { el.src = img(el.getAttribute("data-img")); });
    $$("[data-co]").forEach(function (el) { el.textContent = TD.company[el.getAttribute("data-co")]; });

    // filtre pe beneficii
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

  /* ---------- Configurator ---------- */
  function configurator() {
    var root = $("#config"); if (!root) return;
    var q = new URLSearchParams(location.search);
    var st = {
      cid: byId(TD.collections, q.get("colectie")) ? q.get("colectie") : TD.collections[0].id,
      sid: byId(TD.sizes, q.get("marime")) ? q.get("marime") : TD.sizes[1].id,
      wid: "cutie", msg: "", date: ""
    };
    var radio = function (name, val, cur, inner, cls) {
      return '<div class="opt ' + (cls || "") + '"><input type="radio" name="' + name + '" id="' + name + "-" + val + '" value="' + val + '"' + (val === cur ? " checked" : "") + '><label class="lbl" for="' + name + "-" + val + '">' + inner + "</label></div>";
    };
    // primele zile de livrare: marți–vineri (expediem luni–joi)
    var days = [], d = new Date(); d.setDate(d.getDate() + 1);
    while (days.length < 8) { d.setDate(d.getDate() + 1); var wd = d.getDay(); if (wd >= 2 && wd <= 5 && !(d.getMonth() === 11 && d.getDate() >= 25 && d.getDate() <= 27)) days.push(new Date(d)); }
    var fmt = function (x) { return x.toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" }); };
    st.date = fmt(days[0]);

    $("#c-collections").innerHTML = TD.collections.map(function (c) {
      return radio("cid", c.id, st.cid, "<b>" + esc(c.name) + "</b><span>" + esc(c.benefitLabel) + " · " + esc(c.tag) + "</span>" + (c.extra ? "<em>+" + lei(c.extra) + "</em>" : ""), "opt-row");
    }).join("");
    $("#c-sizes").innerHTML = TD.sizes.map(function (s) {
      return radio("sid", s.id, st.sid, "<b>" + esc(s.name) + "</b><span>~" + s.kg + " kg · " + esc(s.varieties) + " soiuri<br>" + esc(s.serves) + "</span><em>" + lei(s.price) + "</em>");
    }).join("");
    $("#c-date").innerHTML = days.map(function (x) { return "<option>" + fmt(x) + "</option>"; }).join("");

    function draw() {
      var c = byId(TD.collections, st.cid), s = byId(TD.sizes, st.sid);
      if (!byId(TD.wraps, st.wid)) st.wid = "cutie";
      $("#c-wraps").innerHTML = TD.wraps.map(function (w) {
        var inc = (s.includes || []).includes(w.id);
        return radio("wid", w.id, st.wid, "<b>" + esc(w.name) + "</b><span>" + esc(w.short) + "</span><em>" + (inc || !w.price ? "inclus" : "+" + lei(w.price)) + "</em>", "opt-row");
      }).join("");
      var n = Math.min(c.fruits.length, s.count);
      $("#c-inside").innerHTML = "<b>Ce găsești în " + esc(c.name) + " · " + esc(s.name) + "</b>" +
        '<div class="chips">' + c.fruits.slice(0, n).map(function (id) { var f = byId(TD.fruits, id); return '<a class="chip" href="fructe.html#' + id + '" title="' + esc(f.nick) + '">' + esc(f.name) + "</a>"; }).join("") + "</div>" +
        "<span>" + esc(c.claim) + "</span>" +
        '<span class="small">Selecția exactă poate varia în funcție de sezon și de coacere; păstrăm mereu profilul colecției. Țara de origine a fiecărui fruct este trecută pe fișa din cutie.</span>';
      var p = priceOf(st.cid, st.sid, st.wid);
      $("#c-price").innerHTML = "<small>Total, TVA inclus · " + (p / s.kg).toFixed(2).replace(".", ",") + " lei/kg</small>" + lei(p);
      $("#c-title").textContent = c.name;
      $("#c-sub").textContent = c.desc;
      var stage = $("#stage"), w = byId(TD.wraps, st.wid);
      var want = draw.last === "wid" ? img(w.img) : img(c.img);
      var cur = $("img.on", stage);
      if (!cur || cur.getAttribute("src") !== want) {
        var ni = document.createElement("img"); ni.src = want; ni.alt = draw.last === "wid" ? w.name : c.alt;
        stage.appendChild(ni); requestAnimationFrame(function () { requestAnimationFrame(function () { ni.classList.add("on"); if (cur) { cur.classList.remove("on"); setTimeout(function () { cur.remove(); }, 800); } }); });
      }
      $("#stage-chips").innerHTML = '<span class="chip">' + esc(c.benefitLabel) + '</span><span class="chip">' + esc(s.name) + " · ~" + s.kg + ' kg</span><span class="chip">' + esc(w.name) + "</span>";
    }
    root.addEventListener("change", function (e) {
      var t = e.target;
      if (t.name === "cid" || t.name === "sid" || t.name === "wid") { st[t.name] = t.value; draw.last = t.name; draw(); }
      if (t.id === "c-date") st.date = t.value;
    });
    $("#c-msg").addEventListener("input", function (e) { st.msg = e.target.value; $("#c-msg-n").textContent = e.target.value.length; });
    $("#c-add").addEventListener("click", function () {
      cart.add({ cid: st.cid, sid: st.sid, wid: st.wid, msg: st.msg.trim(), date: st.date });
      toast('Adăugat în coș ✓ <a href="cos.html">Vezi coșul →</a>');
    });
    draw();
  }

  /* ---------- Pagina de coș ---------- */
  function cartPage() {
    var root = $("#cart"); if (!root) return;
    function draw() {
      var items = cart.get();
      if (!items.length) {
        root.innerHTML = '<div class="card center stack" style="justify-items:center;padding:64px 24px"><h2 class="h3">Coșul tău e gol — deocamdată.</h2><p class="muted">Alege o colecție și compune prima cutie în mai puțin de un minut.</p><a class="btn btn-primary" href="configurator.html">Compune cutia <span class="arr">→</span></a></div>';
        return;
      }
      var sub = cart.total(), ship = sub >= TD.freeShipping ? 0 : TD.shipping;
      root.innerHTML = '<div class="cart-layout"><div class="stack">' + items.map(function (x, i) {
        var c = byId(TD.collections, x.cid), s = byId(TD.sizes, x.sid), w = byId(TD.wraps, x.wid);
        return '<div class="cart-item"><img src="' + img(c.img) + '" alt=""><div><h3>' + esc(c.name) + " · " + esc(s.name) + '</h3><div class="meta">~' + s.kg + " kg · " + esc(w.name) + "<br>Livrare: " + esc(x.date) + (x.msg ? "<br>Mesaj: „" + esc(x.msg) + "”" : "") + "</div>" +
          '<div><span class="qty"><button data-q="-1" data-i="' + i + '" aria-label="Scade cantitatea">−</button><span>' + x.qty + '</span><button data-q="1" data-i="' + i + '" aria-label="Crește cantitatea">+</button></span><button class="remove" data-rm="' + i + '">Șterge</button></div></div>' +
          '<div class="price">' + lei(priceOf(x.cid, x.sid, x.wid) * x.qty) + "</div></div>";
      }).join("") + "</div>" +
        '<aside class="card summary"><h2 class="h3">Sumar comandă</h2>' +
        '<div class="sumrow"><span>Produse</span><span>' + lei(sub) + "</span></div>" +
        '<div class="sumrow"><span>Livrare prin curier rapid</span><span>' + (ship ? lei(ship) : "gratuită") + "</span></div>" +
        (ship ? '<p class="small muted">Mai adaugă ' + lei(TD.freeShipping - sub) + " pentru livrare gratuită.</p>" : "") +
        '<div class="sumrow total"><span>Total</span><span>' + lei(sub + ship) + "</span></div>" +
        '<p class="small muted">Prețurile includ TVA. Fructele proaspete sunt produse perisabile, exceptate de la dreptul de retragere de 14 zile (art. 16 lit. d) din OUG 34/2014) — vezi <a href="retur.html" style="text-decoration:underline">Garanția de prospețime</a>.</p>' +
        '<a class="btn btn-primary btn-block" href="comanda.html">Continuă spre comandă <span class="arr">→</span></a>' +
        '<a class="btn btn-ghost btn-block" href="pachete.html">Mai adaugă un pachet</a></aside></div>';
    }
    root.addEventListener("click", function (e) {
      var t = e.target, items = cart.get();
      if (t.dataset.q) { var it = items[+t.dataset.i]; it.qty = Math.max(1, it.qty + +t.dataset.q); cart.set(items); draw(); }
      if (t.dataset.rm) { items.splice(+t.dataset.rm, 1); cart.set(items); draw(); }
    });
    draw();
  }

  /* ---------- Sumar pe pagina de comandă ---------- */
  function checkoutPage() {
    var el = $("#checkout-summary"); if (!el) return;
    var items = cart.get(), sub = cart.total(), ship = !items.length || sub >= TD.freeShipping ? 0 : TD.shipping;
    el.innerHTML = '<h2 class="h3">Comanda ta</h2>' + (items.length ? items.map(function (x) {
      var c = byId(TD.collections, x.cid), s = byId(TD.sizes, x.sid);
      return '<div class="sumrow"><span>' + x.qty + " × " + esc(c.name) + " · " + esc(s.name) + "</span><span>" + lei(priceOf(x.cid, x.sid, x.wid) * x.qty) + "</span></div>";
    }).join("") : '<p class="muted">Coșul este gol. <a href="pachete.html" style="text-decoration:underline">Alege un pachet</a>.</p>') +
      '<div class="sumrow"><span>Livrare</span><span>' + (ship ? lei(ship) : "gratuită") + '</span></div><div class="sumrow total"><span>Total de plată</span><span>' + lei(sub + ship) + '</span></div><p class="small muted">TVA inclus.</p>';
  }

  /* ---------- Formulare demonstrative ---------- */
  function forms() {
    $$("form[data-demo]").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var box = document.createElement("div");
        box.className = "note"; box.setAttribute("role", "status");
        box.innerHTML = "<b>Versiune de concept.</b> " + esc(f.getAttribute("data-demo")) + " Nicio informație nu a fost trimisă sau salvată.";
        var old = $(".note[role=status]", f); if (old) old.remove();
        f.appendChild(box); box.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  function reveal() {
    var els = $$(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (e, i) { e.style.transitionDelay = Math.min(i % 6, 5) * 70 + "ms"; io.observe(e); });
  }

  document.addEventListener("error", function (e) { if (e.target && e.target.tagName === "IMG") e.target.classList.add("broken"); }, true);

  header(); mount(); configurator(); cartPage(); checkoutPage(); forms(); footer(); cart.badge(); reveal(); cookieBanner();
})();
