# Hostel Registry Admin Desktop

Standalone Electron shell for admin-only Hostel Registry management.

The desktop app loads the configured Hostel Registry server with `?adminDesktop=1`, so the web app opens directly to admin authentication and does not expose the public landing or resident portal entry.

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
