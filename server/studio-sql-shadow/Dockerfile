FROM node:24-bookworm-slim
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs cdc.mjs cdc-worker.mjs legacy-bridge.mjs legacy-write-contract.json ./
USER node
CMD ["node","server.mjs"]
