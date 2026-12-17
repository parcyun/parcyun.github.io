FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY *.mjs article-ids.json article-context.json ./
ENV GOOGLE_CLOUD_PROJECT=parcyun
CMD ["node","server.mjs"]
