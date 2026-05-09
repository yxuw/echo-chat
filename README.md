# EchoChat

EchoChat is an open-source instant messaging app built with a pnpm monorepo.

## Stack

- Mobile: uni-app, Vue 3, TypeScript, Pinia
- Server: NestJS, Prisma, MySQL
- Local database: Docker Compose

## Workspace

```txt
apps/
  mobile/  # uni-app client
  server/  # NestJS API and realtime gateway
packages/
  shared/  # shared types and constants
```

## Getting Started

```bash
pnpm install
copy .env.example .env
copy apps/server/.env.example apps/server/.env
pnpm db:up
pnpm prisma:generate
pnpm prisma:migrate
pnpm dev:server
pnpm dev:mobile
```

The server defaults to `http://localhost:3000`.

## Roadmap

- Account system with JWT and refresh tokens
- One-to-one conversations
- WebSocket message delivery
- Message acknowledgements and offline sync
- Android packaging
