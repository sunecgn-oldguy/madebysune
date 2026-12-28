// App Store på madebysune.com/apps.
// Listen APPS er det eneste, der skal rettes for at tilføje, fjerne eller ændre en app.
// Siden tegnes ud fra listen: forsiden (#) og en side pr. app (#yatzy osv.).
// "Hent" åbner den fælles vejledning fra /installer/installer.js med appens egen adresse.

const APPS = [
  {
    id: 'klippekort', name: 'Klippekortet', subtitle: 'Giv et klippekort til en, du holder af',
    url: 'https://madebysune.com/klippekort/', category: 'Livsstil', lang: 'Dansk', offline: false,
    shots: 2, featured: 'NY APP',
    text: [
      'Lav et digitalt klippekort på fx 10 × morgenmad på sengen eller 5 × fodmassage, og send det til en, du holder af.',
      'Modtageren foreslår en dag og et tidspunkt, du siger ja, og kortet klippes, når det er sket. I kan begge se, hvor mange klip der er tilbage.',
      'Inspireret af de gule klippekort fra bus og tog. Gratis, uden konto og uden reklamer.',
    ],
  },
  {
    id: 'stifinder', name: 'Stifinder', subtitle: 'Find vej ad stier, også uden net',
    url: 'https://stifinder.madebysune.com', category: 'Navigation', lang: 'Dansk', offline: true, shots: 2,
    note: 'Prototype. Indtil videre er der kort over Linderödsåsen i Skåne, Københavns-området og Stevns. Hent dem på Wi-Fi, før du går.',
    text: [
      'Tryk på kortet, hvor du vil gå, og få en rute ad stier og grusveje. Sæt flere punkter, og lav en rundtur om skoven eller søen.',
      'Zoom ind på Europakortet, og hent de felter på 25 × 25 km, du skal bruge. Et felt fylder typisk 5-11 MB på landet og op til 30 MB i en storby.',
      'Følg vejvisningen, mens du går: næste sving, hvor langt der er, og hvilken vej telefonen peger.',
      'Kortet ligger på telefonen, og ruten beregnes dér. Derfor kan du ombestemme dig midt i skoven, også uden dækning.',
      'Kortet er lavet af frivillige (OpenStreetMap), så stier kan mangle eller være ændret. Følg altid skiltningen.',
    ],
  },
  {
    id: 'yatzy', name: 'Yatzy', subtitle: 'Pointblok, hvor appen regner',
    url: 'https://yatzy-vxkh.onrender.com', category: 'Spil', lang: 'Dansk', offline: true, slow: true, shots: 2,
    text: [
      'En digital pointblok til Yatzy (5 terninger) og Maxi Yatzy (6 terninger).',
      'Appen lægger sammen, giver bonus og markerer umulige tal med rødt, fx 8 i 3\'erne. Spil med "frit valg" eller "oppefra og ned", og se highscore.',
      'Bedst på iPad: Skriv tallene med Apple Pencil direkte i felterne.',
    ],
  },
  {
    id: 'interval', name: 'Interval', subtitle: 'Interval-timer til træning',
    url: 'https://interval-zd08.onrender.com', category: 'Sundhed og fitness', lang: 'Dansk, engelsk, tysk, spansk',
    offline: true, slow: true, shots: 2,
    text: [
      'En interval-timer til træning: arbejde og pause, et antal runder eller uendeligt.',
      'Store tal, farveskift og bip som en Formel 1-start, der spiller sammen med din egen musik. Gem dine yndlingsintervaller.',
    ],
  },
  {
    id: 'duelighed', name: 'Duelighed', subtitle: 'Søvejsregler og eksamenstræning',
    url: 'https://duelighed.onrender.com', category: 'Uddannelse', lang: 'Dansk', offline: true, shots: 1,
    note: 'Kræver en holdkode fra underviseren.',
    text: [
      'Øve-app til Dugnaskaparroynd í sigling, den færøske duelighedsprøve.',
      'Læs søvejsreglerne i et letlæst sprog, tag quizzer, og træn til eksamen. Appen husker, hvad du har styr på.',
    ],
  },
  {
    id: 'stoddfrodi', name: 'Støddfrøði', subtitle: 'Øv matematik før eksamen',
    url: 'https://stoddfrodi.onrender.com', category: 'Uddannelse', lang: 'Færøsk', offline: true, slow: true, shots: 2,
    text: [
      'Øve-app til matematik (støddfrøði) på Glasir, EL.',
      'Emnerne følger opgavearkene: brøkar, roknireglur, prosentrokning, rúmmát og vekt. Nye opgaver hver gang, og appen retter med det samme.',
    ],
  },
  {
    id: 'notam', name: 'NOTAM & WX', subtitle: 'Rute-briefing for piloter',
    url: 'https://notam-ai.onrender.com', category: 'Navigation', lang: 'Engelsk', offline: true, shots: 1,
    text: [
      'Skriv din rute, og få de NOTAMs og den vejrudsigt, der gælder for dine lufthavne og din flyvetid.',
      'Al sortering sker i almindelig kode, så intet bliver gættet. AI bruges kun til at omskrive NOTAM-teksten, så den er lettere at læse. Gemte briefinger virker offline.',
    ],
  },
];

// Lille hjælper: laver et HTML-element med klasser og indhold. Al tekst sættes som tekst, aldrig som HTML.
function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k != null) e.append(k);
  return e;
}

const icon = (a, size) => {
  const img = el('img', 'icon ' + size);
  img.src = `/apps/img/${a.id}.png`; img.alt = '';
  return img;
};

// "Hent"-knappen: den fælles vejledning læser data-installer-* og viser videoen.
function getButton(a, big) {
  const b = el('button', big ? 'get big' : 'get', 'HENT');
  b.type = 'button';
  b.dataset.installer = '';
  b.dataset.installerName = a.name;
  b.dataset.installerIcon = `/apps/img/${a.id}.png`;
  b.dataset.installerUrl = a.url;
  b.setAttribute('aria-label', 'Hent ' + a.name);
  return b;
}

function row(a) {
  const link = el('a', 'row', icon(a, 'm'), el('div', 'row-text', el('b', null, a.name), el('span', null, a.subtitle)));
  link.href = '#' + a.id;
  return el('li', null, link, getButton(a));
}

function home() {
  const f = APPS.find((a) => a.featured);
  const date = new Date().toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
  const card = el('a', 'feature',
    el('span', 'eyebrow', f.featured),
    el('h2', null, f.name),
    el('p', null, f.subtitle),
    el('img', 'feature-shot'));
  card.href = '#' + f.id;
  card.querySelector('.feature-shot').src = `/apps/img/${f.id}-1.jpg`;
  card.querySelector('.feature-shot').alt = '';
  return el('main', 'home',
    el('header', 'top', el('span', 'date', date), el('h1', null, 'App Store'), el('span', 'by', 'Made by Sune')),
    card,
    el('h3', 'section', 'Alle apps'),
    el('ul', 'list', ...APPS.map(row)),
    el('p', 'help', 'Mine apps hentes ikke fra Apples App Store. Tryk på HENT, så viser en kort video, hvordan du lægger appen på hjemmeskærmen. Det er gratis og tager under et minut.'),
    backHome());
}

function detail(a) {
  const back = el('a', 'back', '‹ Apps'); back.href = '#';
  const facts = [['KATEGORI', a.category], ['SPROG', a.lang.split(',')[0] + (a.lang.includes(',') ? ' +' : '')], ['PRIS', 'Gratis'], ['OFFLINE', a.offline ? 'Ja' : 'Nej']];
  const shots = el('div', 'shots');
  for (let n = 1; n <= a.shots; n++) {
    const img = el('img'); img.src = `/apps/img/${a.id}-${n}.jpg`; img.alt = `Skærmbillede ${n} af ${a.name}`; img.loading = 'lazy';
    shots.append(img);
  }
  const open = el('a', 'open-link', 'Åbn i browseren'); open.href = a.url;
  const info = [['Udvikler', 'Made by Sune'], ['Kategori', a.category], ['Sprog', a.lang], ['Virker offline', a.offline ? 'Ja' : 'Nej, kræver internet'], ['Adresse', new URL(a.url).host + new URL(a.url).pathname.replace(/\/$/, '')]];
  return el('main', 'detail',
    el('nav', 'nav', back),
    el('header', 'app-head', icon(a, 'l'),
      el('div', 'app-title', el('h1', null, a.name), el('p', null, a.subtitle), el('div', 'actions', getButton(a, true), open))),
    el('div', 'facts', ...facts.map(([k, v]) => el('div', null, el('small', null, k), el('b', null, v)))),
    a.note ? el('p', 'note', 'ℹ︎ ' + a.note) : null,
    a.slow ? el('p', 'note', '⏳ Første gang kan det tage op til et minut, før appen åbner. Den kører på en gratis server, der sover, når ingen bruger den.') : null,
    shots,
    el('section', 'desc', ...a.text.map((t) => el('p', null, t))),
    el('h3', 'section', 'Oplysninger'),
    el('dl', 'info', ...info.flatMap(([k, v]) => [el('dt', null, k), el('dd', null, v)])),
    backHome());
}

function backHome() {
  const a = el('a', null, '← madebysune.com'); a.href = '/';
  return el('footer', 'foot', a);
}

// Simpel "router": adressens #-del afgør, om vi viser forsiden eller en app.
function render() {
  const a = APPS.find((x) => '#' + x.id === location.hash);
  document.getElementById('app').replaceChildren(a ? detail(a) : home());
  document.title = a ? `${a.name} – App Store – Made by Sune` : 'App Store – Made by Sune';
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);
render();
