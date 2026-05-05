# Team Task Manager

## Overview

Full-stack Team Task Manager built with React, Express, PostgreSQL, and JWT authentication. Features role-based access control (Admin vs Member), project management, task assignment, and a personal dashboard.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS (at `/`)
- **API framework**: Express 5 (at `/api`)
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: JWT (jsonwebtoken + bcryptjs)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Demo Accounts

- **Admin**: alice@example.com / password123
- **Member**: bob@example.com / password123

## Architecture

### Artifacts
- `artifacts/api-server` — Express REST API, JWT auth middleware, routes for auth/users/projects/tasks/dashboard
- `artifacts/task-manager` — React frontend, dark cockpit UI, wouter routing, React Query

### Libs
- `lib/api-spec` — OpenAPI 3.1 spec (source of truth for all contracts)
- `lib/api-client-react` — Generated React Query hooks (from Orval)
- `lib/api-zod` — Generated Zod validation schemas (from Orval)
- `lib/db` — Drizzle ORM schema (users, projects, project_members, tasks)

## Database Schema

- **users** — id, name, email, password_hash, role (admin/member), created_at
- **projects** — id, name, description, owner_id, created_at
- **project_members** — id, project_id, user_id (junction table)
- **tasks** — id, title, description, project_id, assigned_user_id, status, due_date, created_at

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `JWT_SECRET` — Secret for signing JWTs (auto-generated, set in env)
- `PORT` — Server port (auto-assigned by workflows)
- `BASE_PATH` — Frontend base path (auto-assigned by workflows)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
