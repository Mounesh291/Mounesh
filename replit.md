# Runway

A project management web app for small B2B SaaS startup teams to track tasks, assign owners, set deadlines, and view progress across projects.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/app run dev` — run the frontend dev server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, Wouter routing, TanStack Query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/` — Drizzle schema: `members.ts`, `projects.ts`, `tasks.ts`
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/app/src/pages/` — Frontend pages: Dashboard, Projects, ProjectDetail, Tasks, Members
- `artifacts/app/src/components/Layout.tsx` — App shell with sidebar navigation

## Architecture decisions

- Contract-first API: OpenAPI spec → Orval codegen → typed React Query hooks on frontend, Zod schemas on backend
- Single shared Express API server serving all routes under `/api`
- Drizzle ORM with PostgreSQL; schema push (not migrations) in dev
- Wouter for lightweight client-side routing with BASE_URL support
- Tasks have cascade delete on project removal, set-null on member removal

## Product

- **Dashboard**: Live metrics (active projects, task status breakdown, overdue count, completion %), recent activity feed, team workload view
- **Projects**: Create/archive/delete projects with color coding; drill into individual project detail
- **Project Detail**: Task list per project with status/priority filters, progress bar, inline status editing
- **Tasks**: Cross-project task list with filters by status, priority, project, and assignee; inline status changes
- **Team**: Member directory with roles; add/remove members

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after editing `openapi.yaml`
- The `/tasks/activity` route must be registered BEFORE `/tasks/:id` to avoid Express treating "activity" as an ID param
- Link component from wouter renders as `<a>` — do not nest an `<a>` inside it

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
