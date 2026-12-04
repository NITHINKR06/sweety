FROM node:20-alpine

RUN corepack enable

WORKDIR /app

COPY package.json ./
RUN pnpm install --dangerously-allow-all-builds

COPY . .

EXPOSE 5173

CMD ["pnpm", "dev", "--host", "0.0.0.0"]
