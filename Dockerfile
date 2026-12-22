# ---------- Build stage ----------
FROM node:20-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Backend dependencies
COPY package*.json .npmrc ./
COPY prisma ./prisma
RUN npm ci --include=dev || npm install --include=dev

# Frontend dependencies
COPY frontend/package*.json frontend/.npmrc ./frontend/
RUN cd frontend && (npm ci --include=dev || npm install --include=dev)

# Source + build (Prisma client, backend TypeScript, static Next.js export)
COPY . .
RUN NODE_ENV=production npx prisma generate \
    && npx tsc \
    && cd frontend && npm run build

# Drop dev dependencies (generated Prisma client is kept)
RUN npm prune --omit=dev

# ---------- Runtime stage ----------
FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/frontend/dist ./frontend/dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts ./scripts

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||3000)+'/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "dist/server.js"]
