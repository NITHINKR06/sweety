FROM node:20-alpine

RUN apk add --no-cache python3 make g++ && corepack enable

WORKDIR /app

COPY package.json ./
RUN pnpm install --dangerously-allow-all-builds

COPY . .

EXPOSE 4000

CMD ["sh", "-c", "node src/migrate.js && node src/index.js"]
