FROM node:24-bookworm-slim
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs cdc.mjs cdc-worker.mjs cdc-reverse-probe-worker.mjs cdc-reverse-worker.mjs legacy-bridge.mjs legacy-write-contract.json ./
COPY rest-gateway.mjs compat-anon-contract.sql ./
USER node
CMD ["node","server.mjs"]
