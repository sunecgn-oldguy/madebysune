// "Gem på hjemmeskærmen": én fælles vejledning til alle Sunes webapps.
//
// Brug i en app (virker også på apps, der ikke ligger på madebysune.com):
//   <script src="https://madebysune.com/installer/installer.js" defer></script>
//   <button data-installer>Download appen</button>
//
// Valgfrit på knappen: data-installer-name="Klippekort" og data-installer-icon="🎟"
// (emoji eller billed-adresse). Ellers gættes navn og ikon ud fra siden.
// data-installer-url="https://..." bruges, når knappen sidder et andet sted end selve appen
// (fx i App Store på madebysune.com/apps): Så bliver knappen nederst til "Åbn appen".
//
// Viser videoen video/iphone.mp4, hvis den findes. Ellers en tegnet guide.
(function () {
  'use strict';

  // Videoen findes ud fra scriptets egen adresse, så stien passer uanset hvilken side der bruger det.
  var BASE = new URL('.', document.currentScript.src).href;
  var VIDEO = BASE + 'video/iphone.mp4';

  // Trinene i den tegnede guide. Ret teksten her, hvis Apple ændrer menuerne.
  var STEPS = [
    { scene: 'page', text: 'Tryk på <b>☰</b> i adressefeltet nederst i Safari.',
      hint: 'Ældre iPhone: Tryk på Del-knappen <b>⬆︎</b> nederst, og spring næste trin over.' },
    { scene: 'menu', text: 'Tryk på <b>Del</b>.' },
    { scene: 'share', text: 'Tryk på <b>Se mere</b>.' },
    { scene: 'list', text: 'Tryk på <b>Føj til hjemmeskærm</b>.', hint: 'Rul lidt ned, hvis du ikke kan se den.' },
    { scene: 'add', text: 'Tryk på <b>Tilføj</b> øverst til højre.', hint: 'Du kan rette navnet først, hvis du vil.' },
    { scene: 'home', text: 'Færdig! Appen ligger nu på din hjemmeskærm, og du åbner den som alle andre apps.' }
  ];
  var STEP_MS = 3500;

  // Hvilken telefon og browser er det? Afgør hvilken besked der vises øverst.
  var ua = navigator.userAgent;
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  // Browsere inde i andre apps (Messenger, Facebook, Instagram ...) kan ikke gemme på hjemmeskærmen.
  var inApp = /FBAN|FBAV|Instagram|Messenger|Line\/|Snapchat|TikTok|GSA\//.test(ua);
  var otherIOSBrowser = isIOS && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  var installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  var CSS = '\
.ig-dlg{border:0;padding:0;border-radius:22px;width:min(420px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:#fff;color:#1c1c1e;font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:auto}\
.ig-dlg *{box-sizing:border-box}.ig-dlg :where(p,b,span,small){color:inherit;margin:0}.ig-dlg :focus:not(:focus-visible),.ig-dlg h2:focus{outline:none}\
.ig-dlg::backdrop{background:rgba(0,0,0,.55)}\
.ig-in{padding:22px 20px 20px;display:grid;gap:12px}\
@media (max-width:600px){.ig-dlg{width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;margin:0;border-radius:0}.ig-in{padding:14px 16px max(16px,env(safe-area-inset-bottom));height:100%;display:flex;flex-direction:column}\
.ig-media{flex:1;min-height:0}.ig-stage{flex:1;min-height:0;display:flex;justify-content:center}.ig-dlg .ig-media video{height:100%}}\
.ig-dlg h2{font-size:20px;line-height:1.2;margin:0;padding-right:34px}\
.ig-x{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;border:0;background:#eee;color:#333;font-size:18px;cursor:pointer}\
.ig-sub{font-size:15px;opacity:.8}\
.ig-note{background:#fff4d6;border-radius:12px;padding:12px 14px;font-size:15px}\
.ig-note .ig-row{margin-top:8px}\
.ig-media{display:flex;flex-direction:column;align-items:center;gap:8px}.ig-dlg [hidden]{display:none!important}\
.ig-media video{display:block;height:min(720px,calc(100dvh - 260px));max-width:100%;border-radius:20px;background:#000}\
.ig-row2{display:flex;gap:18px;justify-content:center}\
.ig-switch{border:0;background:none;color:#0a66d8;font:inherit;font-size:14px;cursor:pointer;padding:4px}\
.ig-cap{min-height:4.4em;text-align:center}\
.ig-cap small{display:block;opacity:.7;margin-top:4px;font-size:14px}\
.ig-dots{display:flex;justify-content:center;gap:6px}\
.ig-dots button{width:26px;height:26px;border-radius:50%;border:0;background:#e5e5ea;color:#555;font:600 12px/1 -apple-system,BlinkMacSystemFont,sans-serif;cursor:pointer;padding:0}\
.ig-dots button.on{background:#0a66d8;color:#fff}\
.ig-ok{border:0;border-radius:14px;background:#0a66d8;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,sans-serif;padding:14px;cursor:pointer;width:100%}\
.ig-btn{border:1px solid #ccc;border-radius:10px;background:#fff;font:inherit;font-size:15px;padding:8px 12px;cursor:pointer}\
.ig-phone{position:relative;width:180px;height:min(360px,44dvh);border-radius:34px;background:#111;padding:9px;cursor:pointer;user-select:none}\
.ig-scr{position:relative;width:100%;height:100%;border-radius:26px;overflow:hidden;background:#f2f2f7;font-size:11px}\
.ig-pg{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:6px;padding-bottom:40px}\
.ig-pg .ig-ico{width:64px;height:64px;font-size:38px;border-radius:16px}\
.ig-pg b{font-size:15px}\
.ig-ico{display:grid;place-items:center;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);overflow:hidden}\
.ig-ico img{width:100%;height:100%;object-fit:cover}\
.ig-bar{position:absolute;left:8px;right:8px;bottom:12px;height:34px;display:flex;align-items:center;gap:6px}\
.ig-bar span{background:rgba(255,255,255,.95);box-shadow:0 1px 4px rgba(0,0,0,.18);border-radius:17px;height:34px;display:grid;place-items:center}\
.ig-bar .ig-back{width:34px}.ig-bar .ig-url{flex:1;font-size:10px;color:#333;display:flex;justify-content:space-between;padding:0 9px}.ig-url i{font-style:normal;font-size:12px;border-radius:6px;padding:0 2px}\
.ig-dim{position:absolute;inset:0;background:rgba(0,0,0,.25)}\
.ig-pop{position:absolute;left:30px;bottom:52px;width:120px;background:rgba(255,255,255,.97);border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.25);overflow:hidden}\
.ig-pop div,.ig-list div{padding:8px 10px;border-bottom:1px solid #e5e5ea;display:flex;justify-content:space-between}\
.ig-sheet{position:absolute;left:0;right:0;bottom:0;height:72%;background:#f2f2f7;border-radius:16px 16px 0 0;box-shadow:0 -2px 12px rgba(0,0,0,.2);padding:10px 8px}\
.ig-shead{display:flex;gap:8px;align-items:center;font-size:9px;color:#666;margin-bottom:8px}.ig-shead .ig-ico{width:28px;height:28px;font-size:16px;border-radius:7px}.ig-shead b{font-size:11px;color:#1c1c1e}\
.ig-apps{display:flex;justify-content:space-around;margin:6px 0 10px}.ig-apps i{width:30px;height:30px;border-radius:50%;background:#d1d1d6}.ig-apps+.ig-apps i{border-radius:8px}\
.ig-acts{display:flex;justify-content:space-around;text-align:center;font-size:8px;line-height:1.3}.ig-acts span{padding:3px;border-radius:8px}\
.ig-list{background:#fff;border-radius:10px;overflow:hidden}\
.ig-full{position:absolute;inset:0;background:#f2f2f7;padding:30px 10px}\
.ig-head{display:flex;justify-content:space-between;align-items:center;font-size:9px;margin-bottom:14px}.ig-circ{width:22px;height:22px;border-radius:50%;background:#e5e5ea;display:grid;place-items:center}.ig-dlg .ig-pill{background:#0a66d8;color:#fff;border-radius:11px;padding:4px 8px;font-weight:600}\
.ig-form{background:#fff;border-radius:10px;padding:10px;display:flex;gap:10px;align-items:center}\
.ig-form .ig-ico{width:44px;height:44px;font-size:26px;border-radius:11px}\
.ig-tog{margin-top:10px;background:#fff;border-radius:10px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center}\
.ig-tog i{width:28px;height:16px;border-radius:8px;background:#34c759}\
.ig-home{position:absolute;inset:0;background:linear-gradient(160deg,#5b7cfa,#9b6bd8);display:grid;grid-template-columns:repeat(4,1fr);align-content:start;gap:14px 6px;padding:36px 10px}\
.ig-home i,.ig-home .ig-ico{width:30px;height:30px;border-radius:10px;justify-self:center}\
.ig-home i{background:rgba(255,255,255,.35)}\
.ig-home .ig-ico{font-size:18px;animation:ig-pop .6s .3s both}\
.ig-new{display:grid;justify-items:center;gap:3px;color:#fff;font-size:8px;white-space:nowrap}\
.ig-new .ig-ico{outline:2px solid #fff}.ig-hl{outline:2px solid #0a66d8;outline-offset:-2px;font-weight:700;color:#0a66d8}\
.ig-tap{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:rgba(10,102,216,.35);border:2px solid #0a66d8;animation:ig-tap 1.4s ease-out infinite;pointer-events:none}\
@keyframes ig-tap{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.6);opacity:0}}\
@keyframes ig-pop{0%{transform:scale(0)}70%{transform:scale(1.15)}100%{transform:scale(1)}}\
.ig-pointer{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 70px);transform:translateX(-50%);z-index:2147483647;background:#0a66d8;color:#fff;font:600 15px/1.3 -apple-system,BlinkMacSystemFont,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.3);text-align:center;animation:ig-bob 1.2s ease-in-out infinite;max-width:90vw}\
@keyframes ig-bob{50%{transform:translate(-50%,6px)}}\
@media (prefers-color-scheme:dark){.ig-dlg{background:#1c1c1e;color:#f2f2f7}.ig-x{background:#333;color:#eee}.ig-note{background:#3a3220}.ig-cap small{color:#a1a1a6}.ig-dots button{background:#333;color:#ccc}.ig-btn{background:#2c2c2e;color:#f2f2f7;border-color:#444}}\
@media (prefers-reduced-motion:reduce){.ig-tap,.ig-pointer,.ig-home .ig-ico{animation:none}}';

  // Appens navn og ikon: fra knappen, ellers fra siden selv.
  function appInfo(btn) {
    var meta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    var touch = document.querySelector('link[rel="apple-touch-icon"]');
    return {
      name: btn.getAttribute('data-installer-name') || (meta && meta.content) || document.title.split(/ [–—-] /)[0],
      icon: btn.getAttribute('data-installer-icon') || (touch && touch.href) || '✦',
      url: btn.getAttribute('data-installer-url') || ''
    };
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function iconHTML(icon) {
    return /^(https?:|\/|data:)/.test(icon) ? '<span class="ig-ico"><img src="' + esc(icon) + '" alt=""></span>'
                                           : '<span class="ig-ico">' + esc(icon) + '</span>';
  }

  // Hver scene i den tegnede telefon. Den blå "tryk her"-ring sættes på det element, der har klassen ig-hl.
  function scene(name, app) {
    var ico = iconHTML(app.icon), host = esc(location.hostname || 'madebysune.com');
    var page = '<div class="ig-pg">' + ico + '<b>' + esc(app.name) + '</b></div>' +
               '<div class="ig-bar"><span class="ig-back">‹</span><span class="ig-url"><i class="PAGEHL">☰</i>' + host + '<i>↻</i></span><span class="ig-back">⧉</span></div>';
    var bg = page.replace('PAGEHL', '') + '<div class="ig-dim"></div>';
    var head = '<div class="ig-shead">' + ico + '<span><b>' + esc(app.name) + '</b><br>' + host + '</span></div>';
    switch (name) {
      case 'page': return page.replace('PAGEHL', 'ig-hl');
      case 'menu': return bg + '<div class="ig-pop"><div>Vis læsefunktion</div><div>Opsummer</div><div class="ig-hl">Del <span>⬆︎</span></div><div>Find på side</div></div>';
      case 'share': return bg + '<div class="ig-sheet">' + head + '<div class="ig-apps"><i></i><i></i><i></i><i></i></div><div class="ig-apps"><i></i><i></i><i></i><i></i></div>' +
        '<div class="ig-acts"><span>⧉<br>Kopier</span><span>⎙<br>Udskriv</span><span>☆<br>Bogmærke</span><span class="ig-hl">⌄<br>Se mere</span></div></div>';
      case 'list': return bg + '<div class="ig-sheet">' + head + '<div class="ig-list"><div>Føj til læselisten</div><div>Føj bogmærke til ...</div><div>Find på side</div><div class="ig-hl">Føj til hjemmeskærm <span>⊞</span></div></div></div>';
      case 'add': return '<div class="ig-full"><div class="ig-head"><span class="ig-circ">✕</span><b>Føj til hjemmeskærm</b><span class="ig-pill ig-hl">Tilføj</span></div><div class="ig-form">' + ico + '<span>' + esc(app.name) + '</span></div><div class="ig-tog"><span>Åbn som webapp</span><i></i></div></div>';
      default: return '<div class="ig-home"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><span class="ig-new">' + ico + esc(app.name) + '</span></div>';
    }
  }

  // Den tegnede guide: skifter selv trin, eller man trykker på telefonen/tallene.
  function drawnGuide(root, cap, dots, app) {
    root.innerHTML = '<div class="ig-phone" role="img" aria-label="Tegning af iPhone-skærmen"><div class="ig-scr"></div></div>';
    var scr = root.querySelector('.ig-scr');
    var i = 0, timer = null;
    dots.innerHTML = STEPS.map(function (_, n) { return '<button type="button" aria-label="Trin ' + (n + 1) + '">' + (n + 1) + '</button>'; }).join('');
    dots.hidden = false;
    function show(n) {
      i = (n + STEPS.length) % STEPS.length;
      scr.innerHTML = scene(STEPS[i].scene, app);
      var hl = scr.querySelector('.ig-hl');
      if (hl) { // ringen midt på det, man skal trykke på
        var r = hl.getBoundingClientRect(), o = scr.getBoundingClientRect(), ring = document.createElement('span');
        ring.className = 'ig-tap';
        ring.style.left = (r.left - o.left + r.width / 2) + 'px';
        ring.style.top = (r.top - o.top + r.height / 2) + 'px';
        scr.appendChild(ring);
      }
      cap.innerHTML = '<p><b>' + (i + 1) + '.</b> ' + STEPS[i].text + '</p>' + (STEPS[i].hint ? '<small>' + STEPS[i].hint + '</small>' : '');
      [].forEach.call(dots.children, function (d, k) { d.classList.toggle('on', k === i); });
    }
    function restart() { clearInterval(timer); timer = setInterval(function () { show(i + 1); }, STEP_MS); }
    root.querySelector('.ig-phone').onclick = function () { show(i + 1); restart(); };
    dots.onclick = function (e) { var k = [].indexOf.call(dots.children, e.target); if (k >= 0) { show(k); restart(); } };
    show(0); restart();
    return function stop() { clearInterval(timer); };
  }

  // Beskeden øverst, afhængigt af hvor man åbner siden fra.
  function noteHTML() {
    if (inApp || otherIOSBrowser) return '<div class="ig-note"><b>Åbn siden i Safari først.</b> Det kan ikke lade sig gøre herfra. Kopiér linket, åbn Safari, og sæt det ind i adressefeltet.<div class="ig-row"><button type="button" class="ig-btn" data-ig-copy>Kopiér linket</button></div></div>';
    if (isAndroid) return '<div class="ig-note"><b>Android:</b> Tryk på <b>⋮</b> øverst til højre i Chrome, og vælg <b>Føj til startskærm</b> eller <b>Installer app</b>. Vejledningen herunder er til iPhone.</div>';
    if (!isIOS) return '<div class="ig-note">Du er på en computer. Åbn denne side på din iPhone, og følg vejledningen herunder.<div class="ig-row"><button type="button" class="ig-btn" data-ig-copy>Kopiér linket</button></div></div>';
    return '';
  }

  var dlg, stopGuide = function () {};

  function open(btn) {
    var app = appInfo(btn);
    // Står man et andet sted end i selve appen (fx i App Store), skal man åbne appen bagefter,
    // for "Føj til hjemmeskærm" gemmer altid den side, man står på.
    var elsewhere = app.url && new URL(app.url, location.href).href.split('#')[0] !== location.href.split('#')[0];
    var link = elsewhere ? new URL(app.url, location.href).href : location.href;
    if (!dlg) {
      var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      dlg = document.createElement('dialog'); dlg.className = 'ig-dlg'; document.body.appendChild(dlg);
      dlg.addEventListener('close', function () { stopGuide(); var v = dlg.querySelector('video'); if (v) v.pause(); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); }); // klik udenfor lukker
    }

    if (installed && !elsewhere) {
      dlg.innerHTML = '<div class="ig-in"><button class="ig-x" type="button" aria-label="Luk">✕</button><h2 tabindex="-1">Appen er allerede gemt 👍</h2><p>Du har åbnet ' + esc(app.name) + ' fra hjemmeskærmen, så du er helt klar.</p><button class="ig-ok" type="button">OK</button></div>';
    } else {
      dlg.innerHTML = '<div class="ig-in"><button class="ig-x" type="button" aria-label="Luk">✕</button>' +
        '<h2 tabindex="-1">Gem ' + esc(app.name) + ' på hjemmeskærmen</h2>' +
        (elsewhere ? '<p class="ig-sub">Se, hvordan man gør. Tryk så på knappen nederst for at åbne ' + esc(app.name) + ', og gør det samme dér. Videoen viser Klippekortet, men det er ens for alle apps.</p>' : '') +
        noteHTML() +
        '<div class="ig-media"><div class="ig-stage"></div><div class="ig-row2"><button class="ig-switch" type="button" hidden></button><button class="ig-switch ig-fs" type="button" hidden>⤢ Fuld skærm</button></div></div>' +
        '<div class="ig-cap"></div><div class="ig-dots" hidden></div>' +
        '<button class="ig-ok" type="button">' + (elsewhere ? 'Åbn ' + esc(app.name) + ' →' : 'Forstået, jeg prøver nu') + '</button></div>';
      startMedia(app);
    }

    dlg.querySelector('.ig-x').onclick = function () { dlg.close(); };
    dlg.querySelector('.ig-ok').onclick = function () {
      if (elsewhere) { location.href = link; return; }
      dlg.close();
      if (isIOS && !installed && !inApp && !otherIOSBrowser) pointer();
    };
    var copy = dlg.querySelector('[data-ig-copy]');
    if (copy) copy.onclick = function () {
      navigator.clipboard.writeText(link).then(function () { copy.textContent = 'Kopieret ✓'; }, function () { prompt('Kopiér linket:', link); });
    };
    dlg.showModal();
    dlg.querySelector('h2').focus(); // ellers får luk-knappen fokus og en blå ring
  }

  // Video først. Findes den ikke (eller kan den ikke afspilles), vises den tegnede guide i stedet.
  function startMedia(app) {
    var stage = dlg.querySelector('.ig-stage'), sw = dlg.querySelector('.ig-switch'), fs = dlg.querySelector('.ig-fs'),
        cap = dlg.querySelector('.ig-cap'), dots = dlg.querySelector('.ig-dots');
    function showDrawn() { stopGuide(); fs.hidden = true; cap.hidden = false; stopGuide = drawnGuide(stage, cap, dots, app); }
    function showVideo() {
      stopGuide(); stopGuide = function () {};
      dots.hidden = true;
      cap.hidden = true;   // videoen viser det hele, så teksten må vige for en større video
      stage.innerHTML = '<video muted playsinline autoplay loop controls preload="auto"></video>';
      var v = stage.firstChild;
      v.onerror = function () { sw.hidden = true; showDrawn(); };
      v.src = VIDEO;
      fs.hidden = false;
      // iPhone bruger sin egen funktion til fuld skærm for video; andre browsere den almindelige.
      fs.onclick = function () { v.play(); v.webkitEnterFullscreen ? v.webkitEnterFullscreen() : v.requestFullscreen && v.requestFullscreen(); };
    }
    var onVideo = true;
    sw.onclick = function () { onVideo = !onVideo; sw.textContent = onVideo ? 'Vis som tegning' : 'Vis videoen'; onVideo ? showVideo() : showDrawn(); };
    sw.textContent = 'Vis som tegning';
    sw.hidden = false;
    showVideo();
  }

  // Efter vejledningen: en blå boble peger ned mod Safaris knapper, så man ved hvor man skal trykke.
  function pointer() {
    var p = document.createElement('div');
    p.className = 'ig-pointer';
    p.innerHTML = 'Tryk på <b>☰</b> i adressefeltet nederst ↓';
    document.body.appendChild(p);
    var remove = function () { p.remove(); };
    setTimeout(remove, 10000);
    p.onclick = remove;
  }

  // Ét klik-lyt for hele siden, så knapper der tilføjes senere også virker.
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-installer]');
    if (btn) { e.preventDefault(); open(btn); }
  });
  window.Installer = { open: function (opts) {
    var fake = document.createElement('button');
    if (opts && opts.name) fake.setAttribute('data-installer-name', opts.name);
    if (opts && opts.icon) fake.setAttribute('data-installer-icon', opts.icon);
    if (opts && opts.url) fake.setAttribute('data-installer-url', opts.url);
    open(fake);
  } };
})();
