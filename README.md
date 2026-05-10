# EchoChat

EchoChat is an open-source instant messaging app built with a pnpm monorepo.

## Stack

- Mobile: uni-app, Vue 3, TypeScript, Pinia
- Server: NestJS, Prisma, MySQL
- Shared package: TypeScript types shared by mobile and server
- Local database: Docker Compose + MySQL

## Workspace

```txt
apps/
  mobile/  # uni-app client
  server/  # NestJS REST API, uploads, and WebSocket gateway
packages/
  shared/  # shared types and constants
```

## Features

- Account registration, login, refresh token, logout
- Profile page with nickname editing and avatar upload
- Contact list, local search, remarks, delete contact
- Friend request workflow: send, accept, reject, cancel
- Direct conversations from contacts
- Group conversations with member selection
- Group profile page, rename group, leave group
- Group owner/admin/member roles
- Group owner can set admins, cancel admins, transfer ownership
- Group managers can invite contacts and remove members
- Text, image, audio, file, and system messages
- Message send status, retry failed messages
- Message revoke and delete for myself
- WebSocket realtime delivery
- Delivered/read acknowledgements and unread counts
- Conversation sync after reconnect
- Conversation pin and mute settings
- H5 development build and Android app build config
- Docker-based local MySQL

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
The H5 client defaults to `http://localhost:5173`.

## Database

MySQL runs through Docker Compose.

```bash
pnpm db:up
pnpm prisma:migrate
pnpm prisma:generate
```

Uploaded files are stored locally in `uploads/`, which is ignored by git.

## Android

The uni-app Android config lives in `apps/mobile/src/manifest.json`.

```bash
pnpm --filter @echochat/mobile build:app
```

For local Android testing against the development server, make sure the device can reach your machine's API address and adjust `VITE_API_BASE_URL` / `VITE_WS_URL` when needed.
