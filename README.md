# Omon School — trening sayti

Telegram botdagi trening (📘 Akademik va 📙 Metodika) endi saytda. Bot bilan umumiy narsasi yo'q:
alohida jarayon, alohida baza (`data/site.sqlite3`). Botning kodi va bazasiga tegilmagan.

## Nima qila oladi

**O'qituvchi** (login va parolni faqat admin beradi, saytda ro'yxatdan o'tish yo'q):
- Birinchi kirishda vaqtinchalik parolni o'zinikiga almashtiradi.
- Akademik (o'z fani, 1 yoki 2 bosqich) va Metodika (5 bosqich): qatnashish va bosqichni faqat admin biriktiradi (xodim qo'shishda yoki tahrirlashda), biriktirilmagan trening xodimga ko'rinmaydi.
- Matematika (Akademik) — faqat test: kitob va betlar xodimga chiqmaydi, dars testdan o'tilsa tugaydi (`QUIZ_ONLY_SUBJECTS`, `lib/completion.mjs`).
- **Hamma material sayt ichida ochiladi — o'qituvchi saytdan chiqmaydi.**
- **Video darslar** (YouTube yoki serverga yuklangan video): oldinga o'tkazib bo'lmaydi, faqat ko'rilgan qismga qaytish mumkin.
  Ovoz va tezlik (0.5x–2x) o'zgaradi. Progress saqlanadi: chiqib ketib qaytsa, to'xtagan joyidan davom etadi.
- **Hujjat (PDF), rasm, audio**: PDF sahifaning o'zida ko'rsatiladi (telefonda ham) — buning uchun Mozilla'ning pdf.js kutubxonasi
  sayt ichiga joylangan (`public/vendor/pdfjs`, versiyasi va tekshiruv summalari o'sha papkadagi `README.md` da).
  Admin "qayergacha o'qish kerak"ni yozadi, o'qituvchi o'qib "O'qib bo'ldim"ni bosadi.
- Video oxirigacha ko'rilgach (yoki hujjat o'qilgach) shu sahifaning o'zida **vazifa yuboradi**: video (kamera yoki fayl), ovozli xabar (yozish yoki fayl) yoki rasm.
- Hamma materiallar ko'rilib, vazifalar yuborilgach "✅ Bosqichni tugatdim" → admin tasdiqlasa keyingi bosqich.

**Admin**: bugungi hisobot (filiallar bo'yicha), vazifalarni ko'rish/qabul qilish/rad etish (izoh bilan), bosqich so'rovlari,
materiallar (YouTube videosi, yuklangan video, PDF, rasm yoki audio), foydalanuvchilar (yaratish, tahrirlash, parolni tiklash,
o'chirish, bosqich belgilash), fanlar (1/2 bosqichli), amallar jurnali.

Word/PowerPoint fayllari qabul qilinmaydi (brauzer ularni sayt ichida ocholmaydi) — sayt "PDF qilib saqlang" deb javob beradi.
Tashqi havola ko'rinishidagi material ham qo'shib bo'lmaydi: fayl saytga yuklanadi yoki YouTube videosi sifatida qo'shiladi.

## Ishga tushirish (o'z kompyuteringizda)

Node.js 24+ kerak. Tashqi paket yo'q (`npm install` shart emas).

```powershell
cd website
npm run create-admin -- admin "Ism Familiya"
npm start
```

Brauzerda: http://localhost:3000. Testlar: `npm test`.

Hech qanday sozlamasiz ishlaydi. Biror narsani o'zgartirmoqchi bo'lsangiz: `copy .env.example .env` va kerakli qatorni izohdan chiqaring.

## Sozlamalar

Hamma o'zgaruvchilar izohi bilan `.env.example` da. Qisqacha:

| O'zgaruvchi | Vazifasi | Standart |
|---|---|---|
| `NODE_ENV` | `production` — serverdagi rejim (qat'iy tekshiruvlar yoqiladi) | bo'sh (ishlab chiqish) |
| `PORT` | tinglanadigan port | `3000` |
| `DATA_DIR` | baza va yuklangan fayllar papkasi | `data` (Docker'da `/data`) |
| `DB_PATH` | baza fayli (odatda kerak emas) | `<DATA_DIR>/site.sqlite3` |
| `PUBLIC_ORIGIN` | saytning tashqi manzili, CSRF tekshiruvi uchun | bo'sh; **production'da shart, `https://`** |
| `TRUST_PROXY` | `1` — proksi ortida (Railway/Render), `0` — to'g'ridan-to'g'ri | `0`; **production'da aniq berilishi shart** |
| `CLIENT_IP_HEADER` | mijoz IP'si keladigan sarlavha (faqat `TRUST_PROXY=1` da), masalan `x-real-ip` | bo'sh (X-Forwarded-For'ning oxirgisi) |
| `COOKIE_SECURE` | cookie'ga Secure belgisi (`0`/`1`) | production'da `1` (0 qilib bo'lmaydi), aks holda `0` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | birinchi adminni avtomatik yaratish (pastda) | bo'sh |
| `ALLOW_EPHEMERAL_DATA` | `1` — "ma'lumot papkasi alohida disk" tekshiruvini o'chirish (Docker'siz oddiy server uchun) | `0` |
| `MAX_CONNECTIONS` | bir vaqtdagi ulanishlar chegarasi | `1000` |
| `MAX_VIDEO_MB`, `MAX_MATERIAL_VIDEO_MB`, `MAX_AUDIO_MB`, `MAX_IMAGE_MB`, `MAX_DOCUMENT_MB` | fayl hajmi chegaralari (MB) | 200, 2000, 50, 15, 100 |

**Server noto'g'ri sozlama bilan ishga tushmaydi.** Masalan: `PORT` son emas, `COOKIE_SECURE`/`TRUST_PROXY` 0 yoki 1 emas,
`PUBLIC_ORIGIN` manzil emas; production'da — Secure cookie o'chirilgan, `PUBLIC_ORIGIN` yo'q yoki `https` emas, `TRUST_PROXY` berilmagan,
ma'lumot papkasi alohida disk emas. Bunday holda logda `Sozlama xatosi: ...` degan aniq sabab yoziladi va jarayon 1 kodi bilan tugaydi.
To'g'ri ishga tushganda logning birinchi qatori amaldagi sozlamalarni ko'rsatadi (`Sozlamalar: rejim=..., port=..., ...`; parol va tokenlarsiz).

`PUBLIC_ORIGIN` oxiridagi `/` ahamiyatsiz (server o'zi olib tashlaydi). O'z domeningizni ulasangiz, bu qiymatni ham yangilang —
aks holda brauzerdan yuborilgan har bir so'rov (kirish ham) 403 qaytaradi.

## Telegram orqali kirish (ixtiyoriy)

> **Bot haqida muhim.** Sayt uchun **yangi bot** yarating (`@BotFather` → `/newbot`). **Eski trening botining tokenini hech qachon ishlatmang**:
> webhook o'rnatish eski botning ishini to'xtatadi (Telegram bitta bot uchun bitta usulni — webhook yoki `getUpdates` — qo'llaydi).
> Lokal sinash uchun (`TELEGRAM_POLLING=1`) **alohida dev bot** oching; ishchi botda polling ishlatmang — webhook o'rnatilgan bo'lsa server pollingni o'zi to'xtatadi va logga yozadi.

1. Yangi botni yarating; token va bot nomini (`@`siz) oling.
2. O'zgaruvchilarni bering: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` (32-256 belgi: `A-Z a-z 0-9 _ -`). Production'da (`NODE_ENV=production`) token va username shart: ularsiz server ishga tushmaydi, chunki xodimlar faqat Telegram orqali kiradi. Lokal ishlab chiqishda tokensiz ham ishlaydi (xodimlar login-parol bilan kiradi). Noto'g'ri qiymatda server ishga tushmaydi (xabarda token ko'rsatilmaydi).
3. Deploydan keyin webhook'ni bir marta o'rnating (`PUBLIC_ORIGIN` https bo'lishi shart). Production konteynerida npm yo'q, shuning uchun:
   `railway ssh` → `cd /app && su-exec node node scripts/telegram-webhook.mjs`; holatni ko'rish: `cd /app && su-exec node node scripts/telegram-webhook.mjs --info`.
   Botdagi "Menyu" buyruqlari (`/login`, `/help`) bir marta `-- --commands` bilan qo'yiladi, webhook'ga tegmaydi.
   (`npm run telegram:webhook` / `-- --info` faqat ishlab chiquvchi kompyuteridan, kerakli o'zgaruvchilar `.env` da bo'lsa.)
4. Lokal ishlab chiqishda webhook o'rniga `TELEGRAM_POLLING=1` (production'da taqiqlangan; faqat webhook'i yo'q dev bot bilan).

Qoidalar: oddiy xodim saytdagi "Birinchi marta kiryapsizmi?" orqali raqamini yozib ulanadi (admin ro'yxatga kiritgan raqam, 7 kunlik muddat ichida).
**Admin va rolli xodim** Telegramni faqat saytga login/parol bilan kirib, "Parolni almashtirish" sahifasidagi "Telegramni ulash" bilan ulaydi.
Telegramni uzgandan keyin ulanish muddati yopiq turadi: admin xodim kartasidagi "Qayta ochish" ni bosadi (7 kun).

### Birinchi deploy (Telegram bilan)

1. **Zaxira nusxa**: serverda `railway ssh` → `cd /app && su-exec node node scripts/backup.mjs` (migratsiya 0008 va 0009 bazani o'zgartiradi; orqaga qaytish faqat shu nusxa bilan).
2. **Yangi bot** (yuqoridagi izoh) — token va username.
3. **Secret** yarating: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
4. **O'zgaruvchilar**: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `PUBLIC_ORIGIN` (**https**), `TRUST_PROXY=1`, `CLIENT_IP_HEADER=x-real-ip` (Railway). Limitlar IP bo'yicha ishlaydi, shuning uchun to'g'ri IP sarlavhasi shart.
5. **Deploy** qiling (CI yashil bo'lgandan keyin).
6. **Webhook** o'rnating va `--info` bilan tekshiring (yuqorida, 3-band): manzil `https://.../api/telegram/webhook`, `Oxirgi xato` bo'sh.
7. **Adminlar Telegramni sayt ichidan ulaydi**: kirish → "Parolni almashtirish" → "Telegramni ulash" → botda Start. (Adminga telefon havolasi bilan ulanib bo'lmaydi.)
8. **Takroriy telefonlarni toping** (eski yozuvlarda bir raqam ikki faol xodimda bo'lishi mumkin; ular ulana olmaydi, "Admin bilan bog'laning" javobini oladi):
   ```
   SELECT phone_key, COUNT(*) n, GROUP_CONCAT(username) FROM users WHERE active=1 AND phone_key IS NOT NULL GROUP BY phone_key HAVING n>1;
   ```
   (Image'da `sqlite3` yo'q — `cd /app && node -e` bilan, `node:sqlite` orqali; natijada raqamlarni admin panelda tuzating.)
9. **Muddatlarni har bir xodim uchun onboarding'dan oldin oching**: eski xodimlarda muddat yo'q (NULL) — xodim kartasidagi "Qayta ochish" 7 kunlik oyna beradi. Hammasini bir yo'la ochmang.
10. **Kuzating** (admin jurnali): `telegram_link` (kim qaysi Telegram bilan ulandi; jumladan IP), `telegram_code_flood` (kod terish urinishlari), `login_fail` (telegram).

**Orqaga qaytarish** = avvalgi image **va** deploydan oldingi nusxa. 0008/0009 migratsiyalari qo'llangan baza eski kodni ishga tushirmaydi (u noma'lum migratsiyani rad etadi), shuning uchun faqat kodni qaytarish yetmaydi.

## Serverga qo'yish (deploy)

> **Hozirgi holat (2026-12-21).** Sayt Cloudflare'da ishlayapti: https://trening.omonschool.uz (Worker `omonschool-trening`).
> Quyidagi Docker/Railway/Render bo'limlari zaxira yo'l sifatida qoldirilgan.

### Cloudflare (asosiy)

Worker statik fayllarni (`public/`) Assets'dan beradi, `/api/*` va `/files/*` ni bitta SQLite Durable Object'ga (`TrainingApp`,
`cf/app-do.mjs`) yuboradi; yuklangan fayllar R2 da (`omonschool-trening-uploads`). Sozlama: `wrangler.jsonc`.

```powershell
npm run test:cf        # workerd ichida testlar (soxta secret'lar)
npm run cf:check       # migratsiya bundle'i + wrangler deploy --dry-run
npm run build:migrations; npx wrangler deploy -c wrangler.jsonc
```

Secret'lar faqat `npx wrangler secret put <NOM> -c wrangler.jsonc` bilan qo'yiladi (kodda va gitda yo'q):
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, birinchi admin uchun vaqtincha `ADMIN_USERNAME`/`ADMIN_PASSWORD`
(admin yaratilgach o'chiring). Webhook: `tools/set-telegram-webhook.ps1`.

**Eski bazadan kontentni ko'chirish** (bo'limlar, kurslar, materiallar va ularning fayllari; foydalanuvchilar va natijalar ko'chmaydi):
1. `npx wrangler secret put IMPORT_TOKEN -c wrangler.jsonc` — kamida 32 belgili tasodifiy qiymat. Secret bo'lmasa endpoint 404.
2. `$env:IMPORT_TOKEN = '<o'sha qiymat>'; node tools/migrate-to-cf.mjs --db data/site.sqlite3 --uploads data/uploads --url https://trening.omonschool.uz`
   — qayta ishga tushirish xavfsiz; oxirida soni va fayl hajmlari solishtiriladi.
3. `npx wrangler secret delete IMPORT_TOKEN -c wrangler.jsonc` — endpoint yana 404 bo'ladi.

**Google qidiruvi.** `public/robots.txt` (`/api/`, `/files/` yopiq) va `public/sitemap.xml` bor. Sayt Google'da chiqishi uchun
Google Search Console'da `trening.omonschool.uz` ni qo'shing (DNS TXT orqali tasdiqlash) va `sitemap.xml` ni yuboring.
Sayt asosan kirish sahifasi bo'lgani uchun Google'da faqat bosh sahifa ko'rinadi.

### Image qanday ishlaydi

- Asos: `node:24.23.0-alpine3.24`, digest bilan qotirilgan. npm/yarn image'dan olib tashlangan — konteyner ichida
  buyruqlar `npm run ...` emas, **`node scripts/...`** ko'rinishida beriladi.
- Konteyner `root` bo'lib boshlanadi, `docker-entrypoint.sh` `/data` egasini `node` foydalanuvchisiga o'tkazadi va serverni
  **`node` nomidan** ishga tushiradi (Railway diskni `root` egaligida ulaydi — busiz server diskka yoza olmaydi).
  `RAILWAY_RUN_UID` qo'yish kerak emas. Konteyner root bo'lmagan foydalanuvchi bilan ishga tushirilsa ham ishlaydi.
- `tini` — 1-jarayon: `SIGTERM` serverga yetib boradi.
- `docker-entrypoint.sh` qator oxirlari LF bo'lishi shart. Bu uch joyda ta'minlangan: `.gitattributes` (`*.sh eol=lf`),
  Dockerfile ichidagi `sed` (CRLF bo'lib qolgan bo'lsa ham tozalaydi) va CI tekshiruvi.
- `HEALTHCHECK` `PORT` o'zgaruvchisiga qaraydi. Railway va Render uni ishlatmaydi — ularda sog'liq tekshiruvi yo'li servis sozlamasida yoziladi.
- Image'ga faqat `server.mjs`, `lib/`, `migrations/`, `public/`, `scripts/create-admin.mjs`, `scripts/backup.mjs`, `scripts/telegram-webhook.mjs` kiradi.
  `data/`, `.env`, testlar va bot skriptlari kirmaydi (`.dockerignore` ham shuni kafolatlaydi).

### Har qanday platformada shart

1. **Root Directory = `website`** (build konteksti shu papka; repo ildizidan build qilinsa, botning fayllari olinib, build yiqiladi).
   **Deploy repo `omon-school-trening`dan** (u `git subtree split --prefix=website` bilan olinadi) deploy qilinsa, Root Directory **bo'sh** (`/`) qoladi:
   u yerda sayt fayllari repo ildizida. Shu repoda CI `.github/workflows/ci.yml` faylidan ishlaydi.
2. **Doimiy disk (Volume) aynan `/data` ga ulangan.** Ulanmagan bo'lsa server ishga tushmaydi (`... doimiy disk emas`) —
   aks holda hamma narsa ishlayotgandek ko'rinib, keyingi deployda baza va fayllar yo'qolar edi.
3. **Bitta nusxa (replica).** Baza bitta fayl.
4. **Sog'liq tekshiruvi yo'li: `/health`.**
5. **To'xtatish muddati (draining / stop grace) kamida 15 soniya.** Server `SIGTERM` olgach boshlangan so'rovlar tugashini
   **8 soniya** kutadi, keyin majburan to'xtaydi (Docker'ning standart 10 soniyasidan oldin, bazani o'zi yopib ulgurishi uchun).
   Platforma 8 soniyadan oldin o'ldirsa ham baza buzilmaydi (WAL), lekin chala yuklangan fayllar qoladi.
6. O'zgaruvchilar: `PUBLIC_ORIGIN=https://<sayt manzili>`, `TRUST_PROXY=1`. (`NODE_ENV=production`, `DATA_DIR=/data`, `PORT=3000` Dockerfile'da bor.)
7. Disk bor servisda har bir deploy qisqa uzilish beradi (eski nusxa to'xtaydi, keyin yangisi boshlanadi) va
   shu paytda ketayotgan yuklashlar uziladi. Deployni dars vaqtidan tashqarida qiling.

### Railway

1. Loyihada yangi servis → manba shu repo → **Settings → Root Directory: `website`**. (Bot bilan bir loyihadami yoki alohidami — egasining qarori;
   botning `.railway/railway.ts` fayli hozircha faqat botni boshqaradi.)
2. **Volume** yarating, mount path: `/data`. Hajmi: Hobby tarifida ko'pi bilan 5 GB, Pro'da 50 GB — pastdagi "Disk" bo'limiga qarang.
   Hududni O'zbekistonga yaqinini tanlang (Yevropa); botning diski AQShda (`sfo`).
3. **Variables**:
   - `PUBLIC_ORIGIN` = `https://${{RAILWAY_PUBLIC_DOMAIN}}` (o'z domeningiz bo'lsa — o'sha, `https://` bilan)
   - `TRUST_PROXY` = `1`
   - `CLIENT_IP_HEADER` = `x-real-ip` (Railway hujjatida mijoz IP'si shu sarlavhada kelishi yozilgan)
   - birinchi marta: `ADMIN_USERNAME` va `ADMIN_PASSWORD` (pastda "Birinchi admin")
4. **Networking → Generate Domain** (port 3000). **Deploy → Healthcheck Path: `/health`**, replicas: 1, draining: 15 soniya.
5. Deploy qiling va logni o'qing: `Sozlamalar: rejim=production, ... DATA_DIR=/data ...`, keyin `Trening sayti ishlayapti`.
6. Pastdagi "Deploydan keyingi tekshiruv"ni bajaring.

Konteyner ichida buyruq berish: `railway ssh` (u `root` bo'lib kiradi), buyruqlarni **`node` nomidan** bering:
`cd /app && su-exec node node scripts/backup.mjs`. Root nomidan yaratilgan fayllar keyingi qayta ishga tushishda `node` ga o'tkaziladi.

Railway chegaralari (hujjatidan, 2026-12-07): bitta so'rov tanasi **5 daqiqa ichida** yuklanib bo'lishi kerak; so'rov ko'pi bilan 15 daqiqa davom etadi.

### Render

1. **New → Web Service** → shu repo → Runtime: **Docker**, **Root Directory: `website`**.
2. **Disk** qo'shing (pullik tarifda): mount path `/data`. Disk bor servis faqat bitta nusxada ishlaydi.
3. **Environment**: `PUBLIC_ORIGIN=https://<nom>.onrender.com` (yoki o'z domeningiz), `TRUST_PROXY=1`, birinchi marta `ADMIN_USERNAME`/`ADMIN_PASSWORD`.
   `PORT` ni qo'ymang: Render o'zi `10000` beradi, server shu portni tinglaydi.
4. **Health Check Path: `/health`**.
5. Buyruqlar: Dashboard'dagi **Shell** sahifasi (ishlab turgan nusxaga kiradi): `cd /app && su-exec node node scripts/backup.mjs`.
   Render'ning "one-off job"lari diskni ko'rmaydi — ular bu ish uchun yaramaydi.
6. Render har kuni diskdan nusxa (snapshot) oladi va 7 kun saqlaydi.

Render'da **tekshirilmagan** ikki narsa: disk qaysi foydalanuvchi egaligida ulanishi (entrypoint ikkala holatni ham ko'taradi) va
mijoz IP'si qaysi sarlavhada kelishi — "Deploydan keyingi tekshiruv"ning 4-bandi shuni aniqlaydi.

### Birinchi admin

Saytda ochiq ro'yxatdan o'tish yo'q, birinchi adminni ikki yo'ldan biri bilan yaratasiz:

**A. O'zgaruvchilar orqali (terminal kerak emas, tavsiya etiladi).** Servisga `ADMIN_USERNAME` va `ADMIN_PASSWORD` (kamida 8 belgi) bering.
Server ishga tushganda bazada hali admin bo'lmasa, shu login bilan admin yaratadi va logga
`Birinchi admin yaratildi: <login>` deb yozadi (parol logga yozilmaydi). Birinchi kirishda parolni almashtirish majburiy.
**Shundan keyin ikkala o'zgaruvchini paneldan o'chirib tashlang.** Admin bor bo'lsa ular e'tiborga olinmaydi (qayta yaratmaydi, parolni o'zgartirmaydi).
Login yoki parol yaroqsiz bo'lsa server ishga tushmaydi va sababini yozadi.

**B. Konteyner ichida qo'lda.** `railway ssh` yoki Render Shell:
`cd /app && su-exec node node scripts/create-admin.mjs admin "Ism Familiya"` — parol terminalda so'raladi (ekranda ko'rinmaydi).

### O'z kompyuteringizda tayyorlangan baza va fayllarni serverga ko'chirish

Material kam bo'lsa, eng oson va xavfsiz yo'l — ko'chirmaslik: serverda admin yaratib, materiallarni admin panel orqali qayta yuklash.

To'liq ko'chirish (baza + `uploads/`):

1. Kompyuterda: `node scripts/backup.mjs` → `data/backups/site-<sana>.sqlite3` (bitta, izchil fayl). `data/site.sqlite3` ning o'zini
   ko'chirmang: sayt ishlab turganda u to'liq emas (oxirgi yozuvlar yonidagi `-wal` faylida), server bunday faylni rad etadi.
2. Serverga bo'sh baza bilan birinchi deployni qiling va ishlayotganini tekshiring.
3. Nusxani serverdagi diskka **`/data/restore/site.sqlite3`** nomi bilan qo'ying va servisni qayta ishga tushiring (restart).
   Server ishga tushishda faylni tekshiradi, joriy baza o'rniga qo'yadi (`Baza tiklandi: ...`), avvalgi bazani
   `/data/backups/replaced-<sana>.sqlite3` da saqlab qoladi. Fayl yaroqsiz bo'lsa server to'xtaydi va joriy bazaga tegmaydi.
4. **Shundan keyin** `data/uploads/` ichidagi fayllarni serverdagi `/data/uploads/` ga ko'chiring (nomlarini o'zgartirmang).
   Tartib muhim: avval baza, keyin fayllar — sayt bazada yozuvi yo'q yuklangan fayllarni keraksiz deb tozalaydi.
5. Kompyuterdagi admin login-paroli bilan kiring, materiallar ochilishini tekshiring.

Fayllarni diskka qanday yetkazish platformaga bog'liq va **biz buni hali sinab ko'rmaganmiz**: Render'da SSH orqali `scp`
(hujjati: "Disks → Transferring files"), Railway'da volume fayllari bilan ishlash vositalari (hujjati: "Volumes → Manage volume files").
Root nomidan qo'yilgan fayllar egasi keyingi qayta ishga tushishda avtomatik to'g'rilanadi.

### Deploydan keyingi tekshiruv

1. Log: `Sozlamalar: rejim=production ... DATA_DIR=/data ... PUBLIC_ORIGIN=https://...`, keyin `Trening sayti ishlayapti`. `Ogohlantirish` qatorlari yo'q.
2. `https://<sayt>/health` → `{"ok":true,...}`.
3. Admin bilan kiring, parolni almashtiring. `ADMIN_USERNAME`/`ADMIN_PASSWORD` ni paneldan o'chiring.
4. **Admin → Amallar jurnali**: oxirgi "login" yozuvidagi IP — sizning haqiqiy tashqi IP manzilingizmi? Boshqa (ichki, `10.x`, `100.x`) manzil
   chiqsa, `CLIENT_IP_HEADER`/`TRUST_PROXY` noto'g'ri: hamma foydalanuvchi bitta IP bo'lib ko'rinadi va 20 ta xato kirishdan keyin
   **hamma uchun** kirish 15 daqiqaga yopiladi. Buni to'g'rilamasdan saytni o'qituvchilarga bermang.
5. Brauzerda (DevTools → Application → Cookies): `__Host-sid`, `Secure` va `HttpOnly` belgilari bor.
6. Kichik PDF va qisqa video material yuklang; o'qituvchi hisobi bilan oching, vazifa yuboring, admin sifatida ko'ring.
7. **Servisni qayta deploy qiling** va tekshiring: kirgan holatingiz, foydalanuvchilar, material va vazifa joyida. Bu — disk haqiqatan doimiy ekanining isboti.
8. `node scripts/backup.mjs` ishlaydi; platformaning disk nusxalari (Railway: volume backups jadvali; Render: kunlik snapshot) yoqilgan.

### Yangilash va orqaga qaytarish

- JS va CSS `/v/<versiya>/...` manzilidan beriladi, versiya server ishga tushganda `public/` mazmunidan hisoblanadi. Shuning uchun fayllar yangilangach
  **ilovani albatta qayta ishga tushiring** (cPanel: Restart): aks holda brauzerlar 30 kungacha eski kodda qoladi. `index.html` ga qo'lda `?v=` yozilmaydi.
- Yangi versiya ishga tushganda yangi migratsiyalar avtomatik bajariladi; migratsiya xato bersa server ishga tushmaydi (eski versiya ishlashda qoladi).
- **Har bir deploydan oldin** `node scripts/backup.mjs` ni ishga tushiring.
- Orqaga qaytarish: avvalgi versiyani deploy qiling **va** deploydan oldingi nusxani tiklang (pastda). Eski kodni yangi sxemali baza ustida ishlatmang.

## Zaxira nusxa va tiklash

**Nusxa olish** (sayt ishlab turganda ham xavfsiz, bazaga hech narsa yozmaydi):

```
node scripts/backup.mjs                          # kompyuterda, website/ ichida
cd /app && su-exec node node scripts/backup.mjs  # konteyner ichida
```

`<DATA_DIR>/backups/site-<sana>-<vaqt>Z.sqlite3` yaratiladi (vaqt UTC), darhol tekshiriladi (`integrity_check`), oxirgi 7 tasi qoladi.
Production'da (`NODE_ENV=production`) server buni **har kuni o'zi** ham qiladi: ishga tushishda va har soat tekshiradi, bugungi (Toshkent kuni) nusxa bo'lmasa oladi.
Oxirgi nusxa vaqti: `/health` → `last_backup`. Xato bo'lsa logda `Zaxira nusxa olinmadi: ...`, keyingi soatda qayta uriniladi.

Bilish kerak:
- Bu nusxalar **o'sha diskning o'zida** turadi: noto'g'ri migratsiya yoki tasodifiy o'chirishdan saqlaydi, disk yo'qolishidan emas.
- **Yuklangan fayllar (`uploads/`) bu nusxaga kirmaydi.** Ular uchun platformaning disk nusxasi kerak:
  Railway — volume backups (qo'lda yoki jadval bilan, yoqib qo'ying), Render — kunlik snapshot (7 kun).
- Nusxa ichida parol xeshlari bor — uni ochiq joyga qo'ymang.

**Bazani tiklash:**

1. Kerakli nusxani `<DATA_DIR>/restore/site.sqlite3` nomi bilan qo'ying, masalan konteynerda:
   `su-exec node sh -c 'mkdir -p /data/restore && cp /data/backups/site-<sana>Z.sqlite3 /data/restore/site.sqlite3'`
2. Servisni qayta ishga tushiring. Logda `Baza tiklandi: ...`; avvalgi baza `backups/replaced-<sana>.sqlite3` da qoladi
   (fikringizdan qaytsangiz, uni xuddi shu yo'l bilan tiklaysiz).
3. Nusxadan keyin yuklangan fayllarning bazada yozuvi qolmaydi — sayt ularni keraksiz fayl sifatida tozalaydi.

Baza bilan fayllarni birga, bir vaqtdagi holatga qaytarish kerak bo'lsa — platformaning disk nusxasini tiklang (butun disk o'sha paytga qaytadi).
Tiklashni haqiqiy ma'lumot to'planmasdan oldin bir marta mashq qilib ko'ring.

## Disk va yuklash chegaralari

- O'qituvchi videosi 200 MB gacha, kuniga 30 ta yuborish — bitta o'qituvchi kuniga 6 GB gacha joy egallashi mumkin. Diskni shunga qarab oling va kuzatib turing.
- Admin yuklaydigan dars videosi 2000 MB gacha, lekin Railway'da yuklash 5 daqiqada tugashi shart: 2000 MB uchun ~53 Mbit/s,
  200 MB uchun ~5 Mbit/s barqaror tezlik kerak. Internet sekin bo'lsa `MAX_MATERIAL_VIDEO_MB` ni kichraytiring (masalan 400) yoki uzun darslarni YouTube'ga qo'ying.
  Yuklash uzilsa, boshidan boshlanadi (davom ettirish yo'q).
- Diskda bo'sh joy yuklanayotgan fayl hajmi + 1 GB dan kam bo'lsa, yuklash rad etiladi (507). Bir foydalanuvchi bir vaqtda ko'pi bilan 2 ta fayl yuklay oladi.
- `/health` bo'sh joyni ham ko'rsatadi (`disk_free_mb`); ma'lumot papkasiga yozib bo'lmasa yoki bo'sh joy 500 MB dan kam bo'lsa 503 qaytaradi.
- Uzilib qolgan yuklashlardan qolgan `uploads/*.part` fayllari va bazada yozuvi yo'q fayllar ishga tushishda va har soatda tozalanadi.

## CI (doimiy tekshiruvlar)

`.github/workflows/website.yml` (repo ildizida) `website/` o'zgarganda va har hafta ishlaydi:
sintaksis tekshiruvi va testlar (Linux + Windows), maxfiy ma'lumot qidiruvi (gitleaks), Dockerfile lint (hadolint), image build,
konteynerni ishga tushirib sinash (majburiy sozlamalarsiz ishga tushmasligi; `node` nomidan ishlashi; `/health`; `HEALTHCHECK`; `SIGTERM` da toza to'xtashi;
root bo'lmagan foydalanuvchi bilan ishga tushishi), testlarni image ichidagi Node bilan qayta o'tkazish, zaifliklar skaneri (Trivy).
`.github/dependabot.yml` asos image va action'larni yangilab turadi.

`cloudflare` job: migratsiya bundle'i `migrations/` bilan mosligi, workerd testlari (`npm run test:cf`) va `wrangler deploy --dry-run`.
Deploy CI ichida yo'q: u alohida, qo'lda qilinadigan qadam (Cloudflare secret'lari CI'da saqlanmaydi).

## Xavfsizlik (qisqacha)

- Parollar scrypt bilan xeshlanadi; sessiya tokeni bazada faqat SHA-256 ko'rinishida.
- Cookie: HttpOnly, SameSite=Strict, production'da Secure (`__Host-sid`) — production'da buni o'chirib bo'lmaydi. CSRF tokeni + Origin tekshiruvi.
- Login: xato xabari bir xil (login borligi bilinmaydi); 5 xato urinishdan keyin hisob 15 daqiqa qulflanadi; IP bo'yicha cheklov
  (to'g'ri ishlashi uchun `TRUST_PROXY`/`CLIENT_IP_HEADER` to'g'ri bo'lishi shart — "Deploydan keyingi tekshiruv", 4-band).
- Rollar har bir API yo'lida serverda tekshiriladi; o'qituvchi faqat o'z fani va bosqichidagi materialni, faqat o'z fayllarini ko'radi.
- Video "ko'rildi" holati serverda hisoblanadi: brauzer kodini o'zgartirib ham oldinga sakrab bo'lmaydi (`lib/progress.mjs`).
- Yuklangan fayl turi birinchi baytlariga qarab aniqlanadi (HTML, EXE va h.k. qabul qilinmaydi), tasodifiy nom bilan saqlanadi,
  "sandbox" sarlavhasi bilan uzatiladi. Hajm chegarasi, kunlik 30 ta yuborish chegarasi, bir xil fayl qayta qabul qilinmaydi.
- CSP: sahifa faqat o'z kodini va YouTube pleyerini yuklaydi. Sahifada `innerHTML` ishlatilmaydi (XSS'dan himoya).
- Xatolar foydalanuvchiga ichki ma'lumotsiz, faqat kod bilan ko'rsatiladi; serverga log yoziladi. Ishlab turgan sayt bitta so'rovdagi
  xatodan yiqilmaydi; ishga tushishdagi xato esa (noto'g'ri sozlama, band port, ochilmagan baza) yashirilmaydi — jarayon xato kodi bilan to'xtaydi.
- Barcha muhim amallar `audit_log` jadvalida (parol/token yozilmaydi). Loglarga ham parol, token, cookie yozilmaydi.
- Konteynerda server oddiy `node` foydalanuvchisi nomidan ishlaydi; image'da npm/yarn yo'q.

## Cheklovlar (bilish kerak)

- YouTube videolari YouTube'da ochiq turadi: kimdir havolani bilsa, YouTube'ning o'zida ko'ra oladi. To'liq yopiq bo'lishi kerak bo'lsa,
  videoni saytga yuklang ("Video fayl" turi).
- Hujjatda "qayergacha o'qidi" sahifa bo'yicha kuzatilmaydi — o'qituvchi o'zi tasdiqlaydi, admin vazifa orqali tekshiradi.
- Kimdir login xatosini ataylab 5 marta kiritsa, o'qituvchi hisobi 15 daqiqaga qulflanadi (admin parolni tiklasa darhol ochiladi).
- Katta faylni yuklash uzilsa, boshidan boshlanadi; deploy paytida ketayotgan yuklashlar uziladi.
- Yagona admin parolini unutsa, saytning o'zida tiklash yo'li yo'q: konteynerda `scripts/create-admin.mjs` bilan boshqa login ostida yangi admin yaratiladi.
