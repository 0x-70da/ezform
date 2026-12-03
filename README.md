# FormFlow

FormFlow is a multi-tenant SaaS platform for building, publishing, and managing interactive online forms.

## Technology Stack

- Next.js App Router
- React and TypeScript
- Tailwind CSS
- pnpm
- Oxlint
- Prettier
- Vitest

## Prerequisites

- Node.js 20.9 or newer
- pnpm 12 or newer

## Installation

```bash
pnpm install
```

## Development

```bash
pnpm dev
```

The application is available at `http://localhost:3000` by default.

## Available Commands

- `pnpm dev` - start the development server
- `pnpm build` - create a production build
- `pnpm start` - start the production server
- `pnpm lint` - run Oxlint
- `pnpm typecheck` - run the TypeScript compiler
- `pnpm test` - run the Vitest suite
- `pnpm format` - format project files
- `pnpm format:check` - verify formatting

## Project Structure

- `src/app/` - App Router pages, layouts, and route entry points
- `src/components/` - reusable presentation components
- `src/features/` - domain-oriented client features
- `src/server/` - server-only application modules and infrastructure
- `src/lib/` - shared framework-safe utilities
- `mvp/` - sequential implementation scopes
- `docs/` - architecture and decision records

## Architecture

FormFlow uses a single Next.js application organized as a Modular Monolith. Route Handlers and Server Actions are Next.js server entry points; domain business logic belongs in server-side modules with clear boundaries.

Before changing the architecture or implementation scope, read `PLAN.md`, `AGENTS.md`, and the relevant MVP document.
