#!/bin/sh
# Konteyner ishga tushirgichi (POSIX sh; qator oxirlari LF bo'lishi shart).
#
# Nega kerak: Railway (va ba'zi boshqa platformalar) doimiy diskni "root" egaligida ulaydi, sayt esa
# xavfsizlik uchun oddiy "node" foydalanuvchisi nomidan ishlaydi. Shuning uchun konteyner root sifatida
# boshlanadi, ma'lumot papkasining egasini to'g'rilaydi va shu zahoti huquqlarni "node" ga tushiradi.
# Konteyner boshidan root bo'lmagan foydalanuvchi bilan ishga tushirilsa (docker run --user ...),
# hech narsa o'zgartirilmaydi — buyruq o'z holicha bajariladi.
set -eu

DATA_DIR="${DATA_DIR:-/data}"

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  # Faqat egalik: fayllar qayta yozilmaydi. Xato bo'lsa (masalan, chown'ni qo'llamaydigan disk) —
  # davom etamiz: yozib bo'lmasa, server.mjs aniq xabar bilan to'xtaydi.
  chown -R node:node "$DATA_DIR" || echo "docker-entrypoint: $DATA_DIR egasini o'zgartirib bo'lmadi" >&2
  exec su-exec node "$@"
fi

exec "$@"
