# quittiert: Produktions-Image (Docker, Fly.io, NAS mit Docker)
# Laufzeit: Next-Standalone-Server (schlank, passt in 512 MB) + Prisma-CLI nur für die Migration.
# Daten liegen im Volume /app/storage (Datenbank, Uploads, Archiv, Auto-Backups).
# Start: Rechte des Volumes setzen → Datenbank sichern → prisma migrate deploy → server.js (ohne Root-Rechte).

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY scripts ./scripts
# postinstall erzeugt den Prisma-Client und kopiert den pdf.js-Worker
RUN npm ci

FROM node:24-bookworm-slim AS build
WORKDIR /app
# Commit für die Versionsanzeige (.git ist nicht im Build-Kontext), gesetzt von scripts/deploy-fly.sh
ARG GIT_SHA=""
ENV NEXT_TELEMETRY_DISABLED=1 \
    GIT_SHA=$GIT_SHA
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && node scripts/copy-pdf-worker.mjs && npm run build
# Prisma-CLI und better-sqlite3 in denselben Versionen, getrennt vom App-Code
RUN node scripts/runtime/write-package.mjs /runtime \
 && cp scripts/runtime/prisma.config.mjs /runtime/ \
 && cd /runtime && npm install --omit=dev --no-audit --no-fund --loglevel=error
# Sicherheitsnetz: Daten oder Geheimnisse dürfen nie ins Image (siehe .dockerignore)
RUN rm -rf .next/standalone/storage .next/standalone/.env* .next/standalone/src \
 && ! find .next/standalone -name '*.db' -o -name '.env' | grep -q .

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    APP_DIR=/app \
    PRISMA_CONFIG=prisma.config.mjs \
    STORAGE_DIR=/app/storage \
    DATABASE_URL=file:/app/storage/db/database.db
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=build /app/prisma/migrations ./prisma/migrations
COPY --from=build /app/scripts/safe-migrate.js ./scripts/safe-migrate.js
COPY --from=build /runtime ./runtime
RUN mkdir -p storage && chown -R node:node /app
VOLUME ["/app/storage"]
EXPOSE 3000
# Volumes von Fly.io gehören root: Rechte beim Start auf „node“ setzen, danach ohne Root weiter (setpriv).
CMD ["sh", "-c", "chown -R node:node /app/storage && exec setpriv --reuid=node --regid=node --init-groups sh -c 'cd /app/runtime && node /app/scripts/safe-migrate.js && cd /app && exec node server.js'"]
