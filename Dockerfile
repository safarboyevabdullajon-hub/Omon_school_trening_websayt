# Trening sayti: Node 24 (baza — Node ichidagi node:sqlite). npm paketlari: @anthropic-ai/sdk (AI testlar), qrcode-generator (sertifikat QR).
# Build konteksti — shu papka (website/). Platformada "Root Directory = website" bo'lishi shart.
#
# Asos image aniq versiya va digest bilan qotirilgan (digest 2026-12-07 da Docker Hub registridan olingan).
# Yangilash: Dependabot (.github/dependabot.yml) har hafta tekshiradi va PR ochadi.
# 1-bosqich: paketlar package-lock.json bo'yicha aniq versiyada o'rnatiladi (install skriptlarisiz).
FROM node:24.23.0-alpine3.24@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24.23.0-alpine3.24@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c

# tini — PID 1: signallarni (SIGTERM) uzatadi. su-exec — root'dan oddiy "node" foydalanuvchisiga tushish uchun.
# Ishlayotgan saytga npm/yarn kerak emas (paketlar 1-bosqichda o'rnatildi), shuning uchun ular olib tashlanadi.
# Konteyner ichida buyruqlar "npm run ..." emas, "node scripts/..." ko'rinishida beriladi.
# apk upgrade: asos image chiqqandan keyin Alpine'da tuzatilgan zaifliklar (busybox, openssl) ham yopilsin.
# hadolint ignore=DL3017,DL3018
RUN apk upgrade --no-cache \
 && apk add --no-cache tini su-exec \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=3000

COPY package.json server.mjs ./
COPY --from=deps /app/node_modules ./node_modules
COPY lib ./lib
COPY migrations ./migrations
COPY public ./public
COPY scripts/create-admin.mjs scripts/backup.mjs scripts/telegram-webhook.mjs ./scripts/
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# sed: Windows'dan CRLF bilan kelib qolgan bo'lsa ham skript LF bo'ladi (aks holda "#!/bin/sh\r" topilmaydi).
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
 && chmod 755 /usr/local/bin/docker-entrypoint.sh \
 && mkdir -p /data && chown node:node /data

# USER ataylab yo'q: konteyner root bo'lib boshlanadi, docker-entrypoint.sh /data egasini to'g'rilab,
# serverni "node" foydalanuvchisi nomidan ishga tushiradi (Railway diskni root egaligida ulaydi).
EXPOSE 3000

# PORT'ni platforma o'zgartirishi mumkin (Render: 10000) — tekshiruv shu o'zgaruvchiga qaraydi.
# Railway va Render bu qatorni ishlatmaydi: ularda servis sozlamasida "Healthcheck Path = /health" ni yozing.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "server.mjs"]
