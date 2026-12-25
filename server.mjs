// Omon School trening sayti — ishga tushirgich.
// Tashqi paketlarsiz (Node 24: node:http + node:sqlite). Bot bilan umumiy narsasi yo'q: alohida baza, alohida jarayon.
//
// Tartib: sozlamalarni tekshirish -> ma'lumot papkasi -> (kutilayotgan tiklash) -> baza (migratsiyalar) -> birinchi admin -> tinglash.
// Sozlama noto'g'ri bo'lsa server ISHGA TUSHMAYDI (aniq xabar, chiqish kodi 1): xavfsiz bo'lmagan holatda
// jim ishlab ketgandan ko'ra, darhol to'xtagani yaxshi. Barcha o'zgaruvchilar: .env.example.
import {createServer} from 'node:http';
import {existsSync, mkdirSync, statSync, accessSync, renameSync, openSync, readSync, closeSync, constants} from 'node:fs';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {openDb} from './lib/db.mjs';
import {createApp} from './lib/app.mjs';
import {createFsStorage} from './lib/storage/fs.mjs';
import {createS3Storage, readR2Config, R2ConfigError} from './lib/storage/s3.mjs';
import {createTieredStorage} from './lib/storage/tiered.mjs';
import {createTelegramApi, readTelegramConfig, startTelegramPolling, TelegramConfigError} from './lib/telegram.mjs';
import {dailyBackup, lastBackupAt, lastRemoteBackupAt, remoteBackup} from './lib/backup.mjs';
import {bootstrapAdmin as createFirstAdmin, AdminBootstrapError} from './lib/bootstrap-admin.mjs';

const root = dirname(fileURLToPath(import.meta.url));

class ConfigError extends Error {}
const bad = message => { throw new ConfigError(message); };

let db = null;
let ready = false;     // tinglash boshlandi: shundan keyingi xatolar saytni to'xtatmaydi
let stopping = false;

// Ishga tushishdagi xato: aniq xabar va nol bo'lmagan chiqish kodi (platforma "deploy ishlamadi" deb ko'radi).
function fatal(error) {
  const text = error instanceof ConfigError ? `Sozlama xatosi: ${error.message}` : `Server ishga tushmadi: ${error?.stack || error}`;
  console.error(text);
  try { db?.close(); } catch {}
  process.exit(1);
}

// Ishlab turgan sayt bitta kutilmagan xatodan yiqilmasin: log yoziladi, jarayon davom etadi.
// Ishga tushish paytidagi xato esa yashirilmaydi — jarayon xato kodi bilan to'xtaydi.
process.on('unhandledRejection', e => { if (!ready) fatal(e); else console.error('unhandledRejection:', e); });
process.on('uncaughtException', e => { if (!ready) fatal(e); else console.error('uncaughtException:', e); });

const LIMIT_KEYS = ['MAX_VIDEO_MB', 'MAX_MATERIAL_VIDEO_MB', 'MAX_AUDIO_MB', 'MAX_IMAGE_MB', 'MAX_DOCUMENT_MB'];

// Muhit o'zgaruvchilarini o'qiydi va tekshiradi. Bo'sh qiymat "berilmagan" bilan bir xil.
function readConfig(env) {
  const val = key => (env[key] == null ? '' : String(env[key]).trim());
  const flag = (key, fallback) => {
    const v = val(key);
    if (v === '') return fallback;
    if (v === '1') return true;
    if (v === '0') return false;
    return bad(`${key} faqat 0 yoki 1 bo'lishi mumkin (hozir: "${v}")`);
  };

  const mode = val('NODE_ENV');
  if (!['', 'production', 'development', 'test'].includes(mode)) bad(`NODE_ENV noto'g'ri: "${mode}" (serverda: production)`);
  const production = mode === 'production';

  const rawPort = val('PORT') || '3000';
  const port = /^\d{1,5}$/.test(rawPort) ? Number(rawPort) : NaN;
  if (!(port >= 1 && port <= 65535)) bad(`PORT 1..65535 oralig'idagi son bo'lishi kerak (hozir: "${rawPort}")`);

  const secure = flag('COOKIE_SECURE', production);
  const trustProxyRaw = val('TRUST_PROXY');
  const trustProxy = flag('TRUST_PROXY', false);

  let publicOrigin = '';
  const rawOrigin = val('PUBLIC_ORIGIN');
  if (rawOrigin) {
    let url = null;
    try { url = new URL(rawOrigin); } catch {}
    if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
      bad(`PUBLIC_ORIGIN to'liq manzil bo'lishi kerak, masalan https://trening.example.uz (hozir: "${rawOrigin}")`);
    }
    publicOrigin = url.origin; // oxiridagi "/" va yo'l olib tashlanadi: brauzerning Origin sarlavhasi bilan aynan shu solishtiriladi
  }

  const clientIpHeader = val('CLIENT_IP_HEADER').toLowerCase();
  if (clientIpHeader && !/^[a-z0-9-]{1,40}$/.test(clientIpHeader)) {
    bad(`CLIENT_IP_HEADER sarlavha nomi bo'lishi kerak, masalan x-real-ip (hozir: "${clientIpHeader}")`);
  }

  for (const key of LIMIT_KEYS) {
    const v = val(key);
    if (v !== '' && !(Number.isFinite(Number(v)) && Number(v) > 0)) bad(`${key} musbat son (MB) bo'lishi kerak (hozir: "${v}")`);
  }

  const allowEphemeral = flag('ALLOW_EPHEMERAL_DATA', false);

  // Bir vaqtdagi ulanishlar chegarasi: osilib qolgan yoki sekin mijozlar cheksiz to'planib, xotirani to'ldirmasin.
  const rawMaxConn = val('MAX_CONNECTIONS') || '1000';
  const maxConnections = /^\d{1,6}$/.test(rawMaxConn) ? Number(rawMaxConn) : NaN;
  if (!(maxConnections >= 1 && maxConnections <= 100000)) bad(`MAX_CONNECTIONS 1..100000 oralig'idagi son bo'lishi kerak (hozir: "${rawMaxConn}")`);

  if (production) {
    if (!secure) bad("production'da COOKIE_SECURE=0 mumkin emas: sessiya cookie'si faqat HTTPS orqali yuborilishi shart. COOKIE_SECURE ni o'chirib tashlang");
    if (!publicOrigin) bad("production'da PUBLIC_ORIGIN shart: saytning tashqi manzili, masalan https://trening.example.uz");
    if (!publicOrigin.startsWith('https://')) bad(`production'da PUBLIC_ORIGIN https:// bilan boshlanishi kerak (hozir: "${publicOrigin}")`);
    if (trustProxyRaw === '') bad("production'da TRUST_PROXY ni aniq bering: Railway/Render kabi proksi ortida 1, to'g'ridan-to'g'ri internetga ochiq bo'lsa 0");
  }

  let telegram = null;
  try { telegram = readTelegramConfig(env, {production}); }
  catch (e) { if (e instanceof TelegramConfigError) bad(e.message); throw e; }
  // Xodimlar faqat telefon raqami + Telegram bot orqali kiradi. Token unutilsa sayt jimgina parol bilan kirishga
  // qaytib qolmasin: production'da Telegram sozlanmagan bo'lsa server umuman ishga tushmaydi (fail safe).
  if (production && !telegram) bad("production'da TELEGRAM_BOT_TOKEN va TELEGRAM_BOT_USERNAME shart: xodimlar faqat Telegram bot orqali kiradi");

  let r2 = null;
  try { r2 = readR2Config(env); }
  catch (e) { if (e instanceof R2ConfigError) bad(e.message); throw e; }

  const dataDir = resolve(root, val('DATA_DIR') || 'data');
  return {
    telegram, r2, mode: mode || 'development', production, port, secure, trustProxy, publicOrigin, clientIpHeader, allowEphemeral, maxConnections,
    dataDir,
    dbPath: val('DB_PATH') || join(dataDir, 'site.sqlite3'),
    adminUsername: val('ADMIN_USERNAME'),
    adminPassword: env.ADMIN_PASSWORD == null ? '' : String(env.ADMIN_PASSWORD),
  };
}

// Ma'lumot papkasi: yaratiladi, yozish huquqi tekshiriladi. Production'da u doimiy disk (Volume) bo'lishi shart —
// aks holda hamma narsa ishlayotgandek ko'rinadi, lekin keyingi deployda baza va fayllar yo'qoladi.
function prepareDataDirs(cfg) {
  const dirs = new Set([cfg.dataDir]);
  if (cfg.dbPath !== ':memory:') dirs.add(dirname(resolve(cfg.dbPath)));
  for (const dir of dirs) {
    try { mkdirSync(dir, {recursive: true}); accessSync(dir, constants.W_OK); }
    catch (e) {
      bad(`Ma'lumot papkasiga yozib bo'lmaydi: ${dir} (${e.code || e.message}). Konteynerda disk "root" egaligida ulangan bo'lishi mumkin — ` +
        'docker-entrypoint.sh egalikni to‘g‘rilaydi (konteyner root sifatida boshlanishi kerak).');
    }
  }
  // Windows'da (ishlab chiquvchi kompyuteri) va production'dan tashqarida tekshirilmaydi.
  if (!cfg.production || cfg.allowEphemeral || process.platform === 'win32') return;
  const rootDevice = statSync('/').dev;
  for (const dir of dirs) {
    if (statSync(dir).dev === rootDevice) {
      bad(`${dir} doimiy disk emas (Volume ulanmagan yoki boshqa yo'lga ulangan): keyingi deployda baza va yuklangan fayllar yo'qoladi. ` +
        `Volume'ni aynan shu yo'lga ulang. Agar bu oddiy server (VPS) bo'lib, disk o'zi doimiy bo'lsa: ALLOW_EPHEMERAL_DATA=1`);
    }
  }
}

// Bazani tiklash yoki boshqa joydan ko'chirib kelish: <DATA_DIR>/restore/site.sqlite3 fayli qo'yilgan bo'lsa,
// server bazani ochishdan OLDIN (uni hech bir jarayon ishlatmayotgan paytda) shu faylni joriy baza o'rniga qo'yadi.
// Ishlab turgan server ostidagi baza faylini almashtirib bo'lmaydi — shuning uchun bu faqat ishga tushishda qilinadi.
// Fayl avval tekshiriladi; yaroqsiz bo'lsa server to'xtaydi va joriy bazaga tegilmaydi. Avvalgi baza backups/ da qoladi.
function applyPendingRestore(cfg) {
  if (cfg.dbPath === ':memory:') return;
  const incoming = join(cfg.dataDir, 'restore', 'site.sqlite3');
  if (!existsSync(incoming)) return;
  const reject = why => bad(`tiklash fayli yaroqsiz (${incoming}): ${why}. Joriy bazaga tegilmadi. ` +
    'Faylni o‘chiring yoki scripts/backup.mjs yaratgan nusxani qo‘ying, so‘ng qayta ishga tushiring');
  for (const suffix of ['-wal', '-shm', '-journal']) {
    if (existsSync(incoming + suffix)) reject(`yonida site.sqlite3${suffix} fayli bor — bu ishlab turgan bazaning xom nusxasi`);
  }
  // Fayl sarlavhasi: SQLite ekani va WAL rejimida emasligi (18-bayt: 2 = WAL). Bazani ochmasdan tekshiriladi,
  // chunki WAL rejimidagi faylni ochish uning yonida qo'shimcha fayllar yaratadi.
  const head = Buffer.alloc(100);
  const fd = openSync(incoming, 'r');
  try { readSync(fd, head, 0, 100, 0); } finally { closeSync(fd); }
  if (head.toString('latin1', 0, 16) !== 'SQLite format 3\0') reject('bu SQLite bazasi emas');
  if (head[18] === 2) reject('bu ishlab turgan bazaning xom nusxasi (WAL rejimida) — oxirgi yozuvlari yetishmasligi mumkin');
  let probe = null, problem = '';
  try {
    probe = new DatabaseSync(incoming, {readOnly: true});
    const tables = probe.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name IN ('users','migrations')").get().n;
    if (tables !== 2) problem = 'bu trening sayti bazasi emas';
    else if (probe.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok') problem = 'baza buzilgan (integrity_check)';
  } catch (e) { problem = `ochib bo'lmadi (${e.message})`; }
  finally { try { probe?.close(); } catch {} }
  if (problem) reject(problem);

  const dbPath = resolve(cfg.dbPath);
  const backups = join(cfg.dataDir, 'backups');
  mkdirSync(backups, {recursive: true});
  const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '').replace('T', '-');
  let saved = '';
  if (existsSync(dbPath)) {
    saved = join(backups, `replaced-${stamp}.sqlite3`);
    renameSync(dbPath, saved);
    for (const suffix of ['-wal', '-shm']) if (existsSync(dbPath + suffix)) renameSync(dbPath + suffix, saved + suffix);
  }
  renameSync(incoming, dbPath);
  console.log(`Baza tiklandi: ${incoming} -> ${dbPath}.${saved ? ` Avvalgi baza saqlab qo'yildi: ${saved}` : ''}`);
}

// Birinchi admin (lib/bootstrap-admin.mjs): noto‘g‘ri sozlama — ConfigError (aniq xabar bilan to‘xtash).
async function bootstrapAdmin(cfg) {
  try { await createFirstAdmin(db, {username: cfg.adminUsername, password: cfg.adminPassword}); }
  catch (e) { if (e instanceof AdminBootstrapError) bad(e.message); throw e; }
}

let cfg, app, server, poller = null;
try {
  const envFile = join(root, '.env');
  if (existsSync(envFile)) {
    try { process.loadEnvFile(envFile); } catch (e) { bad(`.env faylini o'qib bo'lmadi: ${e.message}`); }
  }
  cfg = readConfig(process.env);
  delete process.env.ADMIN_PASSWORD; // parol jarayon muhitida ortiqcha turmasin
  delete process.env.R2_SECRET_ACCESS_KEY;
  prepareDataDirs(cfg);

  console.log(`Sozlamalar: rejim=${cfg.mode}, port=${cfg.port}, DATA_DIR=${cfg.dataDir}, baza=${cfg.dbPath}, ` +
    `cookie secure=${cfg.secure ? 1 : 0}, PUBLIC_ORIGIN=${cfg.publicOrigin || '(berilmagan: Host sarlavhasi bo‘yicha)'}, ` +
    `TRUST_PROXY=${cfg.trustProxy ? 1 : 0}, CLIENT_IP_HEADER=${cfg.clientIpHeader || '(yo‘q: X-Forwarded-For)'}, MAX_CONNECTIONS=${cfg.maxConnections}`);
  if (cfg.clientIpHeader && !cfg.trustProxy) console.warn('Ogohlantirish: CLIENT_IP_HEADER faqat TRUST_PROXY=1 bo‘lganda ishlatiladi — hozir e’tiborga olinmaydi.');
  if (cfg.production && cfg.allowEphemeral) console.warn('Ogohlantirish: ALLOW_EPHEMERAL_DATA=1 — ma’lumot papkasi doimiy disk ekani tekshirilmadi.');

  applyPendingRestore(cfg);
  try { db = openDb(cfg.dbPath); }
  catch (e) { bad(`bazani ochib bo'lmadi (${cfg.dbPath}): ${e.message}`); }

  await bootstrapAdmin(cfg);
  cfg.adminPassword = '';

  const telegram = cfg.telegram && {
    api: createTelegramApi({token: cfg.telegram.token}),
    username: cfg.telegram.username,
    webhookSecret: cfg.telegram.webhookSecret,
  };
  if (telegram) {
    console.log(`Telegram: bot @${cfg.telegram.username}, ${cfg.telegram.polling ? 'polling (lokal)' : 'webhook'}`);
    if (!cfg.telegram.webhookSecret && !cfg.telegram.polling) {
      console.warn('Ogohlantirish: TELEGRAM_WEBHOOK_SECRET berilmagan — webhook barcha so‘rovlarni rad etadi (kirish faqat polling bilan ishlaydi: TELEGRAM_POLLING=1).');
    }
  }

  // Kunlik zaxira nusxa: production'da, ishga tushishda va har soat tekshiriladi (bugun olingan bo'lsa hech narsa qilmaydi).
  // Xato saytni to'xtatmaydi: logga yoziladi, keyingi soatda qayta uriniladi, /health da eski sana ko'rinib turadi.
  const autoBackup = cfg.production && cfg.dbPath !== ':memory:';
  const hourly = () => {
    app.maintenance().catch(e => console.error('maintenance:', e.message));
    if (!autoBackup) return;
    try {
      const r = dailyBackup({dataDir: cfg.dataDir, dbPath: cfg.dbPath});
      if (r) console.log(`Zaxira nusxa olindi: ${r.file} (${Math.ceil(r.size / 1024)} KB)`);
    } catch (e) { console.error('Zaxira nusxa olinmadi:', e.message); }
    sendBackup();
  };
  // R2 sozlangan bo'lsa eng yangi nusxa R2'ga ham ketadi (Ahost diski yo'qolsa ham baza qoladi). Xatosi saytga ta'sir qilmaydi.
  const backupStore = autoBackup && cfg.r2 ? createS3Storage({...cfg.r2, prefix: 'zaxira/'}) : null;
  let sending = false;
  const sendBackup = async () => {
    if (!backupStore || sending) return;
    sending = true;
    try {
      const r = await remoteBackup({dataDir: cfg.dataDir, remote: backupStore});
      if (r) console.log(`Zaxira nusxa R2'ga yuborildi: ${r.keys.join(', ')}`);
    } catch (e) { console.error("Zaxira nusxa R2'ga yuborilmadi:", e.detail || e.message); }
    finally { sending = false; }
  };

  // R2 sozlangan bo'lsa: diskda yo'q kitob R2'dan olinadi. Ulanish xatosi saytni to'xtatmaydi — logda ko'rinadi.
  let storage;
  if (cfg.r2) {
    const remote = createS3Storage(cfg.r2);
    storage = createTieredStorage({local: createFsStorage({dir: join(cfg.dataDir, 'uploads'), statfsPath: cfg.dataDir}), remote});
    storage.check().then(() => { if (storage.remoteStatus()) console.log(`R2: ulandi (${cfg.r2.bucket})`); }); // xatoni o'zi logga yozadi
  }

  app = createApp({
    db, telegram, storage, dataDir: cfg.dataDir, secure: cfg.secure,
    trustProxy: cfg.trustProxy,
    publicOrigin: cfg.publicOrigin,
    clientIpHeader: cfg.clientIpHeader,
    lastBackup: autoBackup ? () => lastBackupAt(cfg.dataDir) : null,
    lastRemoteBackup: backupStore ? () => lastRemoteBackupAt(cfg.dataDir) : null,
  });

  // requestTimeout 60 daqiqa: katta video yuklash uchun kerak (qisqa so'rovlar muddati lib/ ichida cheklanadi).
  // keepAlive: TCP darajasida tekshiruv — tarmoqdan jimgina uzilib qolgan mijoz ulanishi abadiy osilib turmaydi.
  server = createServer({
    requestTimeout: 60 * 60_000, headersTimeout: 30_000, keepAliveTimeout: 5_000,
    keepAlive: true, keepAliveInitialDelay: 30_000,
  }, (req, res) => {
    app.handle(req, res).catch(e => {
      console.error('Kutilmagan xato:', e);
      if (!res.headersSent) { res.writeHead(500); res.end(); } else res.destroy();
    });
  });
  server.maxHeadersCount = 100;
  server.maxConnections = cfg.maxConnections; // chegaradan ortiq yangi ulanish darhol yopiladi

  // Port band yoki ruxsat yo'q bo'lsa — bu ishga tushish xatosi: jim qolmaydi, jarayon xato kodi bilan to'xtaydi.
  server.on('error', e => {
    if (ready) { console.error('server xatosi:', e); return; }
    fatal(new ConfigError(e.code === 'EADDRINUSE'
      ? `${cfg.port}-port band: boshqa jarayon shu portda ishlayapti (PORT ni o'zgartiring yoki o'sha jarayonni to'xtating)`
      : `${cfg.port}-portni ochib bo'lmadi: ${e.message}`));
  });

  server.listen(cfg.port, () => {
    ready = true;
    console.log(`Trening sayti ishlayapti: http://localhost:${cfg.port}  (cookie secure=${cfg.secure})`);
    // Har soat: eskirgan sessiyalar va keraksiz fayllarni tozalash, kunlik nusxa.
    const timer = setInterval(hourly, 60 * 60_000);
    timer.unref();
    if (cfg.telegram?.polling) poller = startTelegramPolling({api: telegram.api, handleUpdate: app.telegramAuth.handleUpdate});
    hourly();
  });
} catch (e) {
  fatal(e);
}

// To'xtatish: yangi ulanish qabul qilinmaydi, boshlangan so'rovlar tugashi kutiladi — ko'pi bilan 8 soniya.
// 8 soniya ataylab: Docker'ning standart to'xtatish muddati 10 soniya, undan keyin SIGKILL keladi — bazani o'zimiz
// yopib ulgurishimiz kerak. Platformadagi "draining"/"stop grace" muddati 8 soniyadan KATTA bo'lsin (README).
// Toza yopilsa chiqish kodi 0; tugamagan so'rovlarni majburan uzishga to'g'ri kelsa 1 va logda nechta ulanish qolgani yoziladi.
const SHUTDOWN_GRACE_MS = 8_000;
function shutdown(signal) {
  if (stopping) return; // ikkinchi signal (SIGTERM/SIGINT) yangi to'xtatishni boshlamaydi
  stopping = true;
  console.log(signal, '— to‘xtatilmoqda');
  poller?.stop();
  const exit = code => { try { db?.close(); } catch {} process.exit(code); };
  const force = setTimeout(() => {
    const report = n => {
      console.error(`${SHUTDOWN_GRACE_MS / 1000} soniyada yopilmadi — majburan to‘xtatildi (ochiq ulanishlar: ${n})`);
      exit(1);
    };
    try { server.getConnections((err, n) => report(err ? '?' : n)); } catch { report('?'); }
  }, SHUTDOWN_GRACE_MS);
  force.unref();
  server.close(() => { clearTimeout(force); exit(0); });
  // Bo'sh turgan (keep-alive) ulanishlarni yopamiz. Takroran: so'rovi endi tugagan ulanish ham darhol yopilsin,
  // aks holda u keepAliveTimeout (5 soniya) tugaguncha to'xtashni ushlab turadi.
  server.closeIdleConnections();
  setInterval(() => server.closeIdleConnections(), 250).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
