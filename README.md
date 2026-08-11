# Hostel Registry

Hostel management system.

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
