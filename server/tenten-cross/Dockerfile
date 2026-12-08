FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV TENTEN_PORT=8080
CMD ["node","server.mjs"]
