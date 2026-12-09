FROM node:24-bookworm-slim
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs cdc.mjs cdc-worker.mjs ./
USER node
CMD ["node","server.mjs"]
