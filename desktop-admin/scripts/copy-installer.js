const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const source = path.join(root, 'desktop-admin', 'dist', 'Hostel Registry Admin Setup.exe');
const targetDir = path.join(root, 'backend', 'downloads');
const target = path.join(targetDir, 'Hostel Registry Admin Setup.exe');

if (!fs.existsSync(source)) {
  throw new Error(`Installer was not found at ${source}`);
}

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(source, target);

const stats = fs.statSync(target);
fs.writeFileSync(
  path.join(targetDir, 'admin-desktop-manifest.json'),
  JSON.stringify(
    {
      filename: 'Hostel Registry Admin Setup.exe',
      size: stats.size,
      updatedAt: stats.mtime.toISOString(),
    },
    null,
    2
  )
);

console.log(`Copied installer to ${target}`);
