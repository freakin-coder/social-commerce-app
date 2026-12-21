FROM node:22-alpine

WORKDIR /app

# Install deps first for layer caching
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY scripts ./scripts

ENV NODE_ENV=production
EXPOSE 4000

# MONGO_URI and OLLAMA_URL come from the environment (docker-compose / .env)
CMD ["node", "src/server.js"]
