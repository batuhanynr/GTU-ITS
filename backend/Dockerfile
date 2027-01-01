FROM node:22-bookworm-slim@sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d AS app
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates libreoffice-writer-nogui fonts-liberation && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
COPY templates ./templates
COPY index.js ./
COPY scripts ./scripts
USER node
ENV NODE_ENV=production HOST=127.0.0.1 PORT=3001
CMD ["node", "--import", "tsx", "index.js"]

FROM app AS release
COPY .release-frontend/ /app/frontend/

FROM app AS runtime
