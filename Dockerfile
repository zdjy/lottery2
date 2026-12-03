FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm@10.26.1 && pnpm install --frozen-lockfile --registry=https://registry.npmjs.org
COPY . .
RUN pnpm build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production LOTTERY_HOST=0.0.0.0 LOTTERY_PORT=8090 LOTTERY_DB_PATH=/app/data/lottery.sqlite
COPY --from=builder /app/dist ./dist
COPY server/index.mjs server/store.mjs ./server/
RUN mkdir /app/data && chown node:node /app/data
USER node
VOLUME ["/app/data"]
EXPOSE 8090
CMD ["node", "server/index.mjs"]
