# Hostel Registry Admin Desktop

Standalone Electron shell for admin-only Hostel Registry management.

The desktop app loads the configured Hostel Registry server with `?adminDesktop=1`, so the web app opens directly to admin authentication and does not expose the public landing or resident portal entry.

## Railway connection

The desktop app does not connect to PostgreSQL directly. On its first launch, it asks for the public Railway URL of the deployed Hostel Registry web service, verifies `/api/health`, and stores the verified URL in the signed-in Windows user's application settings. It then uses the hosted API, which connects to Railway Postgres through `DATABASE_URL` on the backend service.

Use the single public web-service URL, for example `https://your-hostel-registry.up.railway.app`. To replace it later, open **Hostel Registry -> Configure System URL** from the desktop application menu. Only valid system URLs with a healthy backend and database can be saved.

## Build

```bash
npm install
npm run dist
```

The build script creates a Windows installer and copies it to:

```text
backend/downloads/Hostel Registry Admin Setup.exe
```

Admins can then download it from the dashboard through the protected backend route.
