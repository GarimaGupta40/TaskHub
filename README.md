# Team Task Manager

A full-stack team task management application built with React, Express, SQLite, and JWT authentication.

## Tech Stack

- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **Backend**: Node.js + Express 5
- **Database**: SQLite + Drizzle ORM
- **Authentication**: JWT (jsonwebtoken + bcryptjs)
- **API**: RESTful, contract-first (OpenAPI → Orval codegen)

## Features

- **User Authentication** — Register/login with bcrypt-hashed passwords and JWT tokens
- **Role-Based Access Control** — Admin and Member roles with enforced permissions
- **Project Management** — Create, update, delete projects; manage team members
- **Task Management** — Create tasks, assign to members, set due dates and status
- **Dashboard** — Personal task overview, status filters, overdue task highlights
- **Responsive UI** — Works on desktop and mobile

## User Roles & Assignment

The project implements Role-Based Access Control (RBAC) with two roles: `admin` and `member`.

- The `admin` role is dynamically assigned during registration if the user's email matches the `ADMIN_EMAIL` environment variable.
- All other users default to the `member` role upon registration.

| Email | Password | Role |
|-------|----------|------|
| alice@example.com | password123 | Admin (If ADMIN_EMAIL=alice@example.com) |
| bob@example.com | password123 | Member |

## Environment Variables

Create a `.env` file (or set in your platform):

```env
# Database
DATABASE_PATH=../../data/db.sqlite

# JWT Authentication
JWT_SECRET=your-secret-key-here

# Server
PORT=5000
NODE_ENV=development

# Role-Based Access Control (RBAC)
# User registering with this exact email becomes an Admin.
ADMIN_EMAIL=admin@example.com
```

## Local Development

```bash
# Install dependencies
pnpm install

# Push database schema
pnpm --filter @workspace/db run push

# Start the API server
pnpm --filter @workspace/api-server run dev

# Start the frontend (in another terminal)
pnpm --filter @workspace/task-manager run dev
```

## API Routes

### Auth
| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | /api/auth/register | Register new user | Public |
| POST | /api/auth/login | Login | Public |
| GET | /api/auth/me | Get current user | Required |

### Users
| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/users | List all users | Admin |
| GET | /api/users/:id | Get user by ID | Required |

### Projects
| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/projects | List accessible projects | Required |
| POST | /api/projects | Create project | Admin |
| GET | /api/projects/:id | Get project detail | Required |
| PUT | /api/projects/:id | Update project | Admin |
| DELETE | /api/projects/:id | Delete project | Admin |
| POST | /api/projects/:id/members | Add member | Admin |
| DELETE | /api/projects/:id/members | Remove member | Admin |

### Tasks
| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/projects/:id/tasks | List project tasks | Required |
| POST | /api/projects/:id/tasks | Create task | Admin |
| GET | /api/tasks/:id | Get task detail | Required |
| PUT | /api/tasks/:id | Update task | Admin |
| DELETE | /api/tasks/:id | Delete task | Admin |
| PATCH | /api/tasks/:id/status | Update task status | Required |

### Dashboard
| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/dashboard/my-tasks | Get my assigned tasks | Required |
| GET | /api/dashboard/summary | Get stats summary | Required |
| GET | /api/dashboard/overdue-tasks | Get overdue tasks | Required |

## Database Schema

- **users** — id, name, email, password_hash, role (admin/member), created_at
- **projects** — id, name, description, owner_id, created_at
- **project_members** — id, project_id, user_id
- **tasks** — id, title, description, project_id, assigned_user_id, status (pending/in_progress/completed), due_date, created_at

## Deployment (Railway or Render)

This application is configured as a **Single-Service Monorepo**, meaning the backend automatically serves the frontend static files in production. You only need to deploy ONE service!

1. Create a new project on [Railway](https://railway.app) or [Render](https://render.com).
2. Connect your GitHub repository.
3. **Build Command**: `pnpm run build`
4. **Start Command**: `pnpm --filter @workspace/api-server run start`
5. Set these **Environment Variables**:
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = `your-super-secret-jwt-key`
   - `ADMIN_EMAIL` = `admin@example.com`
6. *(Optional)* To prevent your SQLite database from resetting on every deployment, add a persistent Volume mounted to `/app/data` (if using Railway) or set a permanent disk (if using Render).

Once deployed, the Express backend will automatically serve both the `/api` routes and the React frontend on the same live URL.

## Project Structure

```
├── artifacts/
│   ├── api-server/          # Express API server
│   │   └── src/
│   │       ├── middlewares/auth.ts   # JWT middleware
│   │       └── routes/              # Route handlers
│   └── task-manager/        # React frontend
│       └── src/
│           ├── pages/       # Page components
│           ├── hooks/       # Custom hooks (auth, etc.)
│           └── components/  # Reusable components
├── lib/
│   ├── api-spec/            # OpenAPI spec + codegen config
│   ├── api-client-react/    # Generated React Query hooks
│   ├── api-zod/             # Generated Zod schemas
│   └── db/                  # Drizzle ORM schema + client
└── pnpm-workspace.yaml
```
