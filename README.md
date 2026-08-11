# Hostel Registry

Hostel management system.

## Deploy on Railway

The recommended Railway deployment is one web service (this repository root) and one Railway Postgres service. The web service builds the landing page and portals, then serves them from the API domain, so users have one secure URL for the entire application and `/api` stays same-origin.

1. Create a Railway project and add a **PostgreSQL** service. Keep it in the same environment as the application.
2. Add a GitHub service from this repository, using the repository root as the service source. Railway automatically uses the root `Dockerfile` and `railway.json`.
3. In the web service's Variables tab, add `DATABASE_URL` as a reference to the Postgres service: `${{Postgres.DATABASE_URL}}`. Replace `Postgres` with the exact name of your database service if it differs.
4. Add a long, unique `JWT_SECRET`. The application intentionally refuses to start in production with the development default.
5. Set `DB_POOL_MAX=5` unless the selected Railway plan and database capacity justify a different connection limit.
6. Deploy, wait for the `/api/health` deployment check to pass, then generate a public domain for the web service. Use that single domain for the landing page, staff portal, resident portal, and desktop app configuration. The first launch of the Windows admin app verifies this URL before it is saved.

The optional student-registration integration is configured with `STUDENT_REGISTRATION_DATABASE_URL`, `STUDENT_REGISTRATION_QUERY`, and `STUDENT_REGISTRATION_DEFAULT_PASSWORD`. Copy `.env.railway.example` into Railway's Variables editor as a reference, but never commit live credentials.

The Windows admin installer is not built on Railway. Build it from `desktop-admin` on Windows as described below, then either mount it at `ADMIN_DESKTOP_INSTALLER_PATH` or set `ADMIN_DESKTOP_INSTALLER_URL` to a protected HTTPS download URL before enabling the dashboard download.

## Admin desktop application

The web application keeps the landing page and resident/staff portal flow. The separate Electron desktop app is admin-only and opens the system with `?adminDesktop=1`, which sends unauthenticated desktop users directly to admin authentication.

Build the Windows installer:

```bash
cd desktop-admin
npm install
npm run dist
```

The build copies the installer to:

```text
backend/downloads/Hostel Registry Admin Setup.exe
```

Only authenticated `super_admin` and `admin` users can download it from the dashboard or from the protected `/api/admin-desktop/download` route.

## Official registration database sync

Resident records should be populated from the official student registration database instead of public self-registration.

Configure these backend environment variables before using **Residents -> Sync registration DB**:

- `STUDENT_REGISTRATION_DATABASE_URL`: Postgres connection string for the official registration database.
- `STUDENT_REGISTRATION_QUERY`: Optional query returning `rollNo`, `name`, `block`, `floor`, `room`, `phone`, `guardianPhone`, and optional `email`.
- `STUDENT_REGISTRATION_DEFAULT_PASSWORD`: Optional initial resident portal password for synced accounts.
