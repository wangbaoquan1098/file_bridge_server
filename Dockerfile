FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY tsconfig.json ./
COPY src ./src
COPY .env.example ./.env.example

RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=8787
ENV DATA_DIR=/app/data
ENV UPLOAD_DIR=/app/data/uploads
ENV DATABASE_PATH=/app/data/filebridge.sqlite
ENV STORAGE_TYPE=local

VOLUME ["/app/data"]
EXPOSE 8787

CMD ["npm", "start"]
