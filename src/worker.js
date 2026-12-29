// Klippekortets API (madebysune.com/api/...).
//
// Koden kører KUN for adresser under /api/ og /installer/video/ (se "run_worker_first" i wrangler.jsonc).
// Alle andre sider (HTML, billeder) udleveres direkte fra mappen site/, som før.
//
// Adgang: Der er ingen konti. Hvert kort har to hemmelige nøgler, én til giveren og én
// til modtageren. Den, der kender en nøgle, må bruge kortet med den rolle.
//
// Hæfter: Alle kort mellem to personer ligger i et fælles hæfte med en side 'a' og en side 'b'.
// En nøgle til ét kort giver også adgang til de andre kort på SAMME side af hæftet. Derfor
// virker ét link på hjemmeskærmen for alle jeres kort, også dem, der laves senere.

const MAX_BODY = 4096;          // største tilladte forespørgsel i tegn
const MAX_BOOKINGS = 300;       // loft over rækker pr. kort (mod misbrug)
const MAX_CARDS = 200;          // loft over kort pr. hæfte (også slettede)
const ONE_DAY = 86_400_000;     // millisekunder
const KEY_RE = /^[A-Za-z0-9_-]{22}$/;
const START_RE = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;

// Hvilke statusskift er tilladt, og hvem må lave dem?
// 'mine' = den der foreslog aftalen, 'other' = den anden, 'any' = begge.
const RULES = {
  pending: { ok: 'other', no: 'other', cancelled: 'mine' },
  ok: { used: 'any', cancelled: 'any' },
  used: { ok: 'any' }, // "Fortryd klip"
};

// Videoer til installer-vejledningen (site/installer/video/).
// iPhone-Safari afspiller kun video, hvis serveren kan sende filen i bidder ("Range: bytes=0-1"
// → svar 206). Cloudflares statiske filer sender altid hele filen, så vi skærer bidden ud her.
async function serveVideo(request, env) {
  const file = await env.ASSETS.fetch(new Request(request.url)); // hele filen, uden Range
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  if (!file.ok || !m || (m[1] === '' && m[2] === '')) {
    const res = new Response(file.body, file);
    res.headers.set('Accept-Ranges', 'bytes');
    return res;
  }
  const buf = await file.arrayBuffer();
  const size = buf.byteLength;
  // "bytes=500-" = fra 500 til slut, "bytes=-500" = de sidste 500, "bytes=0-99" = de første 100
  let start = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  let end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': file.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/installer/video/')) return serveVideo(request, env);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await route(request, env, url);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Der skete en fejl på serveren. Prøv igen.' }, 500);
    }
  },

  // Kører hver nat (se "triggers" i wrangler.jsonc): sletter kort, ingen har rørt i et år.
  async scheduled(_event, env) {
    const cutoff = Date.now() - 365 * ONE_DAY;
    const old = 'SELECT id FROM cards WHERE booklet_id IN (SELECT id FROM booklets WHERE last_used < ?1)';
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM bookings WHERE card_id IN (${old})`).bind(cutoff),
      env.DB.prepare(`DELETE FROM cards WHERE id IN (${old})`).bind(cutoff),
      env.DB.prepare('DELETE FROM booklets WHERE last_used < ?1').bind(cutoff),
    ]);
  },
};

// ---------- Vejviser: hvilken adresse + metode giver hvilken funktion ----------

async function route(request, env, url) {
  // '/api/kort/<nøgle>/aftaler/<id>' → ['kort', '<nøgle>', 'aftaler', '<id>']
  const parts = url.pathname.replace(/\/+$/, '').split('/').slice(2);
  const m = request.method;
  if (parts[0] !== 'kort') fail(404, 'Findes ikke.');

  if (parts.length === 1 && m === 'POST') return createCard(request, env);
  if (parts.length < 2) fail(404, 'Findes ikke.');

  // Et slettet kort kan stadig åbne hæftet, give et nyt kort og slette hæftet, men ikke ændres.
  const viaBooklet = (parts.length === 2 && m === 'GET') || (parts.length === 3 && ['nyt', 'haefte'].includes(parts[2]));
  const ctx = await loadCard(env, parts[1], viaBooklet);
  if (parts.length === 2) {
    if (m === 'GET') return getCard(env, ctx);
    if (m === 'PATCH') return updateCard(request, env, ctx);
    if (m === 'DELETE') return deleteCard(env, ctx);
  }
  if (parts.length === 3 && parts[2] === 'nyt' && m === 'POST') return createCard(request, env, ctx);
  if (parts.length === 3 && parts[2] === 'haefte' && m === 'DELETE') return deleteBooklet(env, ctx);
  if (parts[2] === 'aftaler') {
    if (parts.length === 3 && m === 'POST') return createBooking(request, env, ctx);
    if (parts.length === 4 && m === 'PATCH') return updateBooking(request, env, ctx, parts[3]);
    if (parts.length === 4 && m === 'DELETE') return deleteBooking(env, ctx, parts[3]);
    if (parts.length === 5 && parts[4] === 'ics' && m === 'GET') return bookingIcs(env, ctx, parts[3]);
  }
  fail(404, 'Findes ikke.');
}

// ---------- Kort ----------

// Uden ctx: forsiden laver det første kort og et nyt hæfte (giveren bliver side 'a').
// Med ctx: "Giv Emmy et kort mere" inde fra hæftet. Den, der trykker, er giveren.
async function createCard(request, env, ctx) {
  const b = await readBody(request);
  const title = cleanText(b.title, 60, 'Titlen', true);
  const total = Number(b.total);
  if (!Number.isInteger(total) || total < 1 || total > 50) fail(400, 'Antal klip skal være mellem 1 og 50.');

  const id = newKey(), giverKey = newKey(), takerKey = newKey(), now = Date.now();
  const stmts = [];
  let bookletId, side, giverName, takerName;
  if (ctx) {
    const bk = await loadBooklet(env, ctx);
    if ((await countCards(env, bk.id)) >= MAX_CARDS) fail(409, 'Hæftet er fuldt. Slet nogle gamle kort først.');
    ({ id: bookletId, side, me: giverName, other: takerName } = bk);
    stmts.push(env.DB.prepare('UPDATE booklets SET last_used = ?1 WHERE id = ?2').bind(now, bookletId));
  } else {
    giverName = cleanText(b.giver_name, 30, 'Dit navn', true);
    takerName = cleanText(b.taker_name, 30, 'Modtagerens navn', true);
    bookletId = newKey(); side = 'a';
    stmts.push(env.DB.prepare('INSERT INTO booklets (id, a_name, b_name, created_at, last_used) VALUES (?1, ?2, ?3, ?4, ?4)')
      .bind(bookletId, giverName, takerName, now));
  }
  stmts.push(env.DB.prepare(
    `INSERT INTO cards (id, giver_key, taker_key, title, total, giver_name, taker_name, created_at, last_used, booklet_id, giver_side)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?9, ?10)`
  ).bind(id, giverKey, takerKey, title, total, giverName, takerName, now, bookletId, side));
  await env.DB.batch(stmts);

  return json({ giver_key: giverKey, taker_key: takerKey }, 201);
}

async function loadCard(env, key, allowHidden = false) {
  if (!KEY_RE.test(key)) fail(404, 'Kortet findes ikke.');
  const card = await env.DB.prepare('SELECT * FROM cards WHERE giver_key = ?1 OR taker_key = ?1').bind(key).first();
  if (!card || (card.hidden && !allowHidden)) fail(404, 'Kortet findes ikke. Måske er det slettet.');
  return { card, role: card.giver_key === key ? 'giver' : 'taker' };
}

// Hvilken side af hæftet er jeg på? Giveren er på kortets giver_side, modtageren på den anden.
async function loadBooklet(env, { card, role }) {
  // Sikring: et kort uden hæfte (fx lavet af den gamle version under skiftet) får sit eget nu.
  if (!card.booklet_id) {
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO booklets (id, a_name, b_name, created_at, last_used) VALUES (?1, ?2, ?3, ?4, ?5)')
        .bind(card.id, card.giver_name, card.taker_name, card.created_at, card.last_used),
      env.DB.prepare('UPDATE cards SET booklet_id = ?1 WHERE id = ?1').bind(card.id),
    ]);
    card.booklet_id = card.id;
  }
  const bk = await env.DB.prepare('SELECT * FROM booklets WHERE id = ?1').bind(card.booklet_id).first();
  if (!bk) fail(404, 'Hæftet findes ikke.');
  const other = (s) => (s === 'a' ? 'b' : 'a');
  const side = role === 'giver' ? card.giver_side : other(card.giver_side);
  return { ...bk, side, me: side === 'a' ? bk.a_name : bk.b_name, other: side === 'a' ? bk.b_name : bk.a_name };
}

async function countCards(env, bookletId) {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM cards WHERE booklet_id = ?1').bind(bookletId).first();
  return r.n;
}

async function getCard(env, ctx) {
  const { card, role } = ctx;
  const bk = await loadBooklet(env, ctx);
  // Alle kort i hæftet, hver med MIN nøgle til det (aldrig den andens), antal brugte klip
  // og antal forslag, der venter på svar fra mig.
  const { results: cards } = await env.DB.prepare(
    `SELECT CASE WHEN c.giver_side = ?2 THEN c.giver_key ELSE c.taker_key END AS key,
       CASE WHEN c.giver_side = ?2 THEN 'giver' ELSE 'taker' END AS role,
       c.title, c.total, c.created_at,
       (SELECT COUNT(*) FROM bookings b WHERE b.card_id = c.id AND b.status = 'used') AS used,
       (SELECT COUNT(*) FROM bookings b WHERE b.card_id = c.id AND b.status = 'pending'
          AND b.who <> CASE WHEN c.giver_side = ?2 THEN 'giver' ELSE 'taker' END) AS asks
     FROM cards c WHERE c.booklet_id = ?1 AND c.hidden = 0 ORDER BY c.created_at DESC`
  ).bind(bk.id, bk.side).all();
  const booklet = { me: bk.me, other: bk.other, cards };
  if (card.hidden) return json({ role, card: null, bookings: [], booklet });

  const { results } = await env.DB.prepare(
    'SELECT id, start, note, who, status, rev FROM bookings WHERE card_id = ?1 ORDER BY start'
  ).bind(card.id).all();
  // Opdatér "sidst brugt" højst én gang i døgnet, så læsninger ikke koster skrivninger.
  if (Date.now() - card.last_used > ONE_DAY) await env.DB.batch(touch(env, card));

  return json({
    role,
    booklet,
    card: {
      title: card.title,
      total: card.total,
      giver_name: card.giver_name,
      taker_name: card.taker_name,
      cal_name: card.cal_name,
      // Kun giveren får modtagerens link, så det kan sendes igen, hvis det bliver væk.
      ...(role === 'giver' && { taker_key: card.taker_key }),
    },
    bookings: results,
  });
}

async function updateCard(request, env, { card }) {
  const b = await readBody(request);
  const calName = cleanText(b.cal_name, 60, 'Kalendernavnet') || 'Aftale';
  await env.DB.prepare('UPDATE cards SET cal_name = ?1, last_used = ?2 WHERE id = ?3')
    .bind(calName, Date.now(), card.id).run();
  return json({ ok: true });
}

// Slet ét kort: aftaler og titel slettes, men rækken bliver (skjult), så kortets links
// stadig åbner hæftet. Ellers kunne et ikon på hjemmeskærmen holde op med at virke.
async function deleteCard(env, { card }) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM bookings WHERE card_id = ?1').bind(card.id),
    env.DB.prepare(`UPDATE cards SET hidden = 1, title = '', cal_name = 'Aftale' WHERE id = ?1`).bind(card.id),
  ]);
  return json({ ok: true });
}

// Slet hele hæftet for jer begge: alle kort, aftaler og links holder op med at virke.
async function deleteBooklet(env, { card }) {
  const ids = 'SELECT id FROM cards WHERE booklet_id = ?1';
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM bookings WHERE card_id IN (${ids})`).bind(card.booklet_id),
    env.DB.prepare('DELETE FROM cards WHERE booklet_id = ?1').bind(card.booklet_id),
    env.DB.prepare('DELETE FROM booklets WHERE id = ?1').bind(card.booklet_id),
  ]);
  return json({ ok: true });
}

// ---------- Aftaler ----------

async function createBooking(request, env, { card, role }) {
  const b = await readBody(request);
  const start = parseStart(b.start);
  const note = cleanText(b.note, 200, 'Beskeden');
  const id = newKey();

  // Tjek af ledige klip og indsættelse sker i ÉT SQL-kald, så to samtidige forslag
  // ikke begge kan snige sig ind på det sidste klip.
  const [insert] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO bookings (id, card_id, start, note, who, status, rev, updated_at)
       SELECT ?1, ?2, ?3, ?4, ?5, 'pending', 0, ?6
       WHERE (SELECT COUNT(*) FROM bookings WHERE card_id = ?2 AND status IN ('pending', 'ok', 'used')) < ?7
         AND (SELECT COUNT(*) FROM bookings WHERE card_id = ?2) < ?8`
    ).bind(id, card.id, start, note, role, Date.now(), card.total, MAX_BOOKINGS),
    ...touch(env, card),
  ]);
  if (!insert.meta.changes) fail(409, 'Der er ikke flere ledige klip på kortet.');
  return json({ id }, 201);
}

async function updateBooking(request, env, { card, role }, id) {
  const b = await readBody(request);
  const row = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?1 AND card_id = ?2').bind(id, card.id).first();
  if (!row) fail(404, 'Aftalen findes ikke længere.');
  if (b.rev !== undefined && b.rev !== row.rev) fail(409, 'Aftalen er ændret i mellemtiden.');

  let changes;
  if (b.start !== undefined) {
    // Flyt/ret: bliver til et nyt forslag fra den, der flytter.
    if (!['pending', 'ok'].includes(row.status)) fail(409, 'Aftalen kan ikke flyttes længere.');
    changes = { start: parseStart(b.start), note: cleanText(b.note, 200, 'Beskeden'), who: role, status: 'pending' };
  } else {
    const who = RULES[row.status]?.[b.status];
    const mine = row.who === role;
    const ok = who === 'any' || (who === 'mine' && mine) || (who === 'other' && !mine);
    if (!ok) fail(409, 'Det kan ikke lade sig gøre på denne aftale.');
    changes = { status: b.status };
  }

  // Byg "UPDATE ... SET start = ?1, note = ?2 ..." ud fra de felter, der ændres.
  // Feltnavnene kommer fra koden ovenfor, aldrig fra brugeren, så det er sikkert.
  const cols = Object.keys(changes);
  const n = cols.length;
  const sql = `UPDATE bookings SET ${cols.map((c, i) => `${c} = ?${i + 1}`).join(', ')},
    rev = rev + 1, updated_at = ?${n + 1} WHERE id = ?${n + 2} AND rev = ?${n + 3}`;
  const [update] = await env.DB.batch([
    env.DB.prepare(sql).bind(...Object.values(changes), Date.now(), row.id, row.rev),
    ...touch(env, card),
  ]);
  // rev-tjekket: Har den anden ændret aftalen, siden vi læste den, ændres intet.
  if (!update.meta.changes) fail(409, 'Aftalen er ændret i mellemtiden.');
  return json({ ok: true });
}

async function deleteBooking(env, { card }, id) {
  const r = await env.DB.prepare(
    `DELETE FROM bookings WHERE id = ?1 AND card_id = ?2 AND status IN ('no', 'cancelled')`
  ).bind(id, card.id).run();
  if (!r.meta.changes) fail(409, 'Kun aflyste eller afslåede aftaler kan fjernes.');
  return json({ ok: true });
}

// Kalenderfil (.ics): et standardformat, som iPhone, Google og Outlook alle forstår.
// Tiden skrives uden tidszone ("flydende tid"), så den gælder i telefonens egen tidszone.
async function bookingIcs(env, { card }, id) {
  const row = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?1 AND card_id = ?2').bind(id, card.id).first();
  if (!row || !['pending', 'ok'].includes(row.status)) fail(404, 'Aftalen findes ikke længere.');

  const local = (s) => s.replace(/[-:]/g, '') + '00';                       // '2026-12-28T21:00' → '20261228T210000'
  const end = new Date(Date.parse(row.start + 'Z') + 3_600_000).toISOString().slice(0, 16);
  const title = card.cal_name.replace(/([\\,;])/g, '\\$1');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//madebysune.com//Klippekortet//DA', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${row.id}@madebysune.com`,
    `SEQUENCE:${row.rev}`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${local(row.start)}`,
    `DTEND:${local(end)}`,
    `SUMMARY:${title}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:-PT1H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');

  return new Response(ics, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'attachment; filename="aftale.ics"',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  });
}

// ---------- Hjælpere ----------

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(status, message) { throw new HttpError(status, message); }

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',   // private data må ikke gemmes i mellemlagre
      'x-robots-tag': 'noindex',
      'referrer-policy': 'no-referrer',
    },
  });
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) fail(413, 'Forespørgslen er for stor.');
  try {
    const v = JSON.parse(text || '{}');
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch {}
  fail(400, 'Ugyldig forespørgsel.');
}

// Rens tekst fra brugeren: kun strenge, ingen kontroltegn, maks. længde.
function cleanText(v, max, field, required = false) {
  if (v !== undefined && v !== null && typeof v !== 'string') fail(400, `${field} er ugyldig.`);
  const s = (v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  if (required && !s) fail(400, `${field} mangler.`);
  if (s.length > max) fail(400, `${field} er for lang (højst ${max} tegn).`);
  return s;
}

// '2026-12-28T21:00' – og afvis datoer som 31. februar, som JavaScript ellers retter til 3. marts.
function parseStart(v) {
  if (typeof v !== 'string' || !START_RE.test(v)) fail(400, 'Ugyldigt tidspunkt.');
  const d = new Date(v + 'Z');
  if (isNaN(d) || d.toISOString().slice(0, 16) !== v) fail(400, 'Ugyldigt tidspunkt.');
  return v;
}

// 16 tilfældige bytes → 22 tegn, der kan stå i et link. 2^128 muligheder: umuligt at gætte.
function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// "Sidst brugt" på både kortet og hæftet. Giver en liste af SQL-sætninger til env.DB.batch.
function touch(env, card) {
  const now = Date.now();
  return [
    env.DB.prepare('UPDATE cards SET last_used = ?1 WHERE id = ?2').bind(now, card.id),
    env.DB.prepare('UPDATE booklets SET last_used = ?1 WHERE id = ?2').bind(now, card.booklet_id),
  ];
}
