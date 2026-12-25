// cPanel "Setup Node.js App" (Phusion Passenger) uchun ishga tushirish fayli.
// Passenger ilovani require() bilan yuklaydi, server.mjs esa ES modul va unda top-level await bor:
// shuning uchun uni dinamik import bilan yuklaymiz. Port Passenger'ning o'zi beradi (server.listen ni ushlab oladi).
import('./server.mjs').catch(e => { console.error(e); process.exit(1); });
