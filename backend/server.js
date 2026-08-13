import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, initDb, waitForDb } from './db.js';
import { seedDatabase } from './seed.js';
import { assertPassword, getPasswordRequirements } from './security/passwordPolicy.js';
import { createCaptchaChallenge, getCaptchaConfig, verifyLoginCaptcha } from './security/captcha.js';

const app = express();
const PORT = process.env.PORT || 5000;
const DEFAULT_JWT_SECRET = 'hostel_registry_secret_key_2026';
const JWT_SECRET = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST_DIR = process.env.FRONTEND_DIST_DIR || path.join(__dirname, '..', 'frontend', 'dist');
const ADMIN_DESKTOP_INSTALLER_PATH =
  process.env.ADMIN_DESKTOP_INSTALLER_PATH ||
  path.join(__dirname, 'downloads', 'Hostel Registry Admin Setup.exe');
const ADMIN_DESKTOP_INSTALLER_URL = String(process.env.ADMIN_DESKTOP_INSTALLER_URL || '').trim();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Security Response Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Healthcheck Route
app.get('/api/health', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT NOW()');
    res.json({ status: 'ok', db: 'connected', time: dbRes.rows[0].now });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', error: err.message });
  }
});

// Client IP & Device Parsing Helpers
function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ip = forwarded.split(',')[0].trim();
    if (ip) return ip;
  }
  return req.socket?.remoteAddress || req.ip || '127.0.0.1';
}

function parseDeviceInfo(userAgent = '') {
  if (!userAgent) return 'Unknown Device';

  let os = 'Unknown OS';
  if (userAgent.includes('Windows')) os = 'Windows';
  else if (userAgent.includes('Macintosh') || userAgent.includes('Mac OS')) os = 'macOS';
  else if (userAgent.includes('Linux')) os = 'Linux';
  else if (userAgent.includes('Android')) os = 'Android';
  else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) os = 'iOS';

  let browser = 'Unknown Browser';
  if (userAgent.includes('Edg/')) browser = 'Edge';
  else if (userAgent.includes('Chrome/')) browser = 'Chrome';
  else if (userAgent.includes('Safari/') && !userAgent.includes('Chrome/')) browser = 'Safari';
  else if (userAgent.includes('Firefox/')) browser = 'Firefox';
  else if (userAgent.includes('MSIE') || userAgent.includes('Trident/')) browser = 'Internet Explorer';

  return `${browser} on ${os}`;
}

// Auth Middleware
function parseCookies(req) {
  const list = {};
  const rc = req.headers.cookie;
  rc && rc.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    if (parts.length >= 2) {
      list[parts.shift().trim()] = decodeURIComponent(parts.join('='));
    }
  });
  return list;
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const cookies = parseCookies(req);
  const token = (authHeader && authHeader.split(' ')[1]) || cookies['hostel_registry_token'];
  if (!token) return res.status(401).json({ error: 'Authentication token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(401).json({ error: 'Session expired or invalid token. Please log in again.' });
    req.user = user;
    next();
  });
}

const STUDENT_PERMISSIONS = ['student_dashboard', 'student_booking', 'student_leave', 'student_complaints', 'student_notices'];

function authenticateStudentToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const cookies = parseCookies(req);
  const token = (authHeader && authHeader.split(' ')[1]) || cookies['hostel_resident_token'];
  if (!token) return res.status(401).json({ error: 'Resident authentication token required' });

  jwt.verify(token, JWT_SECRET, (err, studentUser) => {
    if (err || studentUser.role !== 'student') {
      return res.status(401).json({ error: 'Resident session expired or invalid. Please log in again.' });
    }
    req.student = studentUser;
    next();
  });
}

function requireStudentPermission(permission) {
  return (req, res, next) => {
    const permissions = req.student?.permissions || [];
    if (!permissions.includes(permission)) {
      return res.status(403).json({ error: 'Forbidden: resident account lacks required permission' });
    }
    next();
  };
}

const VALID_RESIDENT_GENDERS = ['Male', 'Female', 'Other'];

function normalizeResidentGender(value, fallback = 'Male') {
  if (value === undefined || value === null) return fallback;
  const trimmed = String(value).trim();
  if (!trimmed) return fallback;
  const match = VALID_RESIDENT_GENDERS.find((g) => g.toLowerCase() === trimmed.toLowerCase());
  return match || fallback;
}

function mapStudent(row) {
  return {
    id: row.id,
    studentId: row.student_id || row.studentId || row.id,
    rollNo: row.roll_no || row.rollNo,
    name: row.name,
    gender: normalizeResidentGender(row.gender),
    block: row.block,
    floor: row.floor,
    room: row.room,
    phone: row.phone,
    guardianPhone: row.guardian_phone || row.guardianPhone,
    email: row.email || '',
  };
}

function getRegistrationDbConfig() {
  const connectionString = process.env.STUDENT_REGISTRATION_DATABASE_URL || '';
  const query =
    process.env.STUDENT_REGISTRATION_QUERY ||
    `SELECT roll_no AS "rollNo", name, block, floor, room, phone, guardian_phone AS "guardianPhone", email
     FROM registered_students
     WHERE hostel_resident = true`;

  return { connectionString, query };
}

function normalizeRegistrationRow(row) {
  const rollNo = String(row.rollNo || row.roll_no || row.registration_no || row.student_no || '').trim().toUpperCase();
  return {
    rollNo,
    name: String(row.name || row.full_name || row.student_name || '').trim(),
    block: String(row.block || row.hostel_block || 'A Block').trim(),
    floor: String(row.floor || row.hostel_floor || '1st Floor').trim(),
    room: String(row.room || row.room_no || row.room_number || '').trim(),
    phone: String(row.phone || row.phone_no || row.mobile || '').trim(),
    guardianPhone: String(row.guardianPhone || row.guardian_phone || row.parent_phone || '').trim(),
    email: String(row.email || row.student_email || '').trim().toLowerCase(),
  };
}

async function syncResidentsFromRegistrationDb({ createAccounts = true } = {}) {
  const { connectionString, query } = getRegistrationDbConfig();
  if (!connectionString) {
    const err = new Error('Official registration database is not configured. Set STUDENT_REGISTRATION_DATABASE_URL before syncing.');
    err.statusCode = 400;
    throw err;
  }

  const externalPool = new pg.Pool({
    connectionString,
    ssl:
      connectionString.includes('sslmode=disable') || connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    max: 3,
    connectionTimeoutMillis: 10000,
  });

  const summary = {
    imported: 0,
    updated: 0,
    skipped: 0,
    accountsCreated: 0,
    skippedRows: [],
  };

  try {
    const externalRows = await externalPool.query(query);
    for (const rawRow of externalRows.rows) {
      const row = normalizeRegistrationRow(rawRow);
      if (!row.rollNo || !row.name || !row.room) {
        summary.skipped += 1;
        summary.skippedRows.push({ rollNo: row.rollNo || 'missing', reason: 'Missing roll number, name, or room' });
        continue;
      }

      const id = `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const studentRes = await pool.query(
        `INSERT INTO students (id, roll_no, name, block, floor, room, phone, guardian_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (roll_no) DO UPDATE
         SET name = EXCLUDED.name,
             block = EXCLUDED.block,
             floor = EXCLUDED.floor,
             room = EXCLUDED.room,
             phone = EXCLUDED.phone,
             guardian_phone = EXCLUDED.guardian_phone
         RETURNING id, (xmax = 0) AS inserted`,
        [id, row.rollNo, row.name, row.block, row.floor, row.room, row.phone, row.guardianPhone]
      );

      const student = studentRes.rows[0];
      if (student.inserted) summary.imported += 1;
      else summary.updated += 1;

      if (createAccounts) {
        const accountExists = await pool.query('SELECT id FROM student_accounts WHERE student_id = $1', [student.id]);
        if (accountExists.rows.length === 0) {
          const accountEmail = row.email || `${row.rollNo.toLowerCase()}@student.hostel.local`;
          const password = process.env.STUDENT_REGISTRATION_DEFAULT_PASSWORD || 'student123';
          const hash = await bcrypt.hash(password, 10);
          const accountInsert = await pool.query(
            `INSERT INTO student_accounts (student_id, email, password_hash, status)
             VALUES ($1, $2, $3, 'active')
             ON CONFLICT DO NOTHING`,
            [student.id, accountEmail, hash]
          );
          summary.accountsCreated += accountInsert.rowCount;
        }
      }
    }

    return summary;
  } finally {
    await externalPool.end().catch(() => undefined);
  }
}

// Dedicated Login Log Helper
async function logLogin(req, email, userName, status, failureReason = '') {
  try {
    const ipAddress = getClientIp(req);
    const userAgent = req.headers['user-agent'] || '';
    const deviceInfo = parseDeviceInfo(userAgent);

    await pool.query(
      `INSERT INTO login_logs (email, user_name, status, ip_address, user_agent, device_info, failure_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [email || 'unknown', userName || '', status, ipAddress, userAgent, deviceInfo, failureReason]
    );
  } catch (err) {
    console.error('Failed to log login entry:', err);
  }
}

// Operations Audit Log Helper
async function logAudit(reqOrUser, action, details) {
  try {
    let actorEmail = 'system';
    let actorName = 'System';
    let ipAddress = '';
    let userAgent = '';

    if (reqOrUser && reqOrUser.headers) {
      const req = reqOrUser;
      if (req.user) {
        actorEmail = req.user.email || 'system';
        actorName = req.user.name || 'System';
      }
      ipAddress = getClientIp(req);
      userAgent = req.headers['user-agent'] || '';
    } else if (reqOrUser && (reqOrUser.email || reqOrUser.user)) {
      if (reqOrUser.user) {
        actorEmail = reqOrUser.user.email || 'system';
        actorName = reqOrUser.user.name || 'System';
      } else {
        actorEmail = reqOrUser.email;
        actorName = reqOrUser.name || reqOrUser.email;
      }
    }

    await pool.query(
      `INSERT INTO audit_logs (actor_email, actor_name, action, details, ip_address, user_agent) VALUES ($1, $2, $3, $4, $5, $6)`,
      [actorEmail, actorName, action, details, ipAddress, userAgent]
    );
  } catch (err) {
    console.error('Failed to log audit entry:', err);
  }
}

// --------------------------------------------------------------------------
// Auth Routes
// --------------------------------------------------------------------------

app.get('/api/auth/captcha-config', (req, res) => {
  res.json(getCaptchaConfig());
});

app.get('/api/auth/captcha', (req, res) => {
  const config = getCaptchaConfig();
  if (config.provider !== 'challenge') {
    return res.status(404).json({ error: 'Challenge CAPTCHA is not active. Configure Turnstile or use the login widget.' });
  }
  res.json(createCaptchaChallenge());
});

app.get('/api/auth/password-requirements', (req, res) => {
  res.json(getPasswordRequirements());
});

app.post('/api/auth/login', async (req, res) => {
  try {
    let { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    email = email.trim().toLowerCase();

    const captchaResult = await verifyLoginCaptcha(req, getClientIp);
    if (!captchaResult.ok) {
      return res.status(400).json({ error: captchaResult.error, captchaRequired: true });
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      await logLogin(req, email, '', 'FAILED', 'Invalid email format');
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }

    const clientIp = getClientIp(req);

    // Rate-limiting: Check failed login attempts in last 15 minutes for IP or email
    const attemptsRes = await pool.query(
      `SELECT COUNT(*) FROM login_logs
       WHERE (ip_address = $1 OR email = $2)
         AND status IN ('FAILED', 'LOCKED_OUT')
         AND created_at >= NOW() - INTERVAL '15 minutes'`,
      [clientIp, email]
    );

    const recentFailures = parseInt(attemptsRes.rows[0].count || '0', 10);
    if (recentFailures >= 5) {
      await logLogin(req, email, '', 'LOCKED_OUT', 'Rate limit exceeded: 5+ failed attempts in 15 minutes');
      return res.status(429).json({
        error: 'Too many failed login attempts. Access is temporarily locked for 15 minutes for security.',
        locked: true,
      });
    }

    const adminRes = await pool.query('SELECT * FROM admins WHERE email = $1', [email]);
    if (adminRes.rows.length === 0) {
      // Constant-time hash check dummy to prevent timing attack enumeration
      await bcrypt.compare(password, '$2a$10$abcdefghijklmnopqrstuuuXXXXXXXXXXXXXXXXXXXXXXXXXX');
      await logLogin(req, email, '', 'FAILED', 'Invalid credentials');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const admin = adminRes.rows[0];
    const match = await bcrypt.compare(password, admin.password_hash);
    if (!match) {
      await logLogin(req, email, admin.name, 'FAILED', 'Invalid password');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const role = admin.role || (admin.email === 'admin@hostel.com' ? 'super_admin' : 'warden');

    // Fetch role permissions
    const permRes = await pool.query('SELECT permissions FROM role_permissions WHERE role = $1', [role]);
    const permissions = permRes.rows.length > 0 ? permRes.rows[0].permissions : [];

    // Fetch assigned block (if manager)
    let assignedBlock = admin.assigned_block || '';
    if (!assignedBlock && role === 'hostel_manager') {
      const blockRes = await pool.query('SELECT name FROM blocks WHERE manager_email = $1 LIMIT 1', [admin.email]);
      if (blockRes.rows.length > 0) assignedBlock = blockRes.rows[0].name;
    }

    const COOKIE_MAX_AGE_SECONDS = 3 * 60; // 3 Minutes Session Expiry
    const token = jwt.sign({ id: admin.id, email: admin.email, name: admin.name, role, assignedBlock }, JWT_SECRET, {
      expiresIn: '3m',
    });

    // Record login in login_logs and audit_logs
    await logLogin(req, admin.email, admin.name, 'SUCCESS', 'Logged in successfully');
    await logAudit(req, 'USER_LOGIN', `User ${admin.email} (${admin.name}) logged in successfully`);

    // Set secure HttpOnly session cookie with explicit 3-minute expiry
    res.setHeader('Set-Cookie', `hostel_registry_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE_SECONDS}`);

    res.json({
      token,
      user: { id: admin.id, email: admin.email, name: admin.name, role, assignedBlock, permissions },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/auth/logout', authenticateToken, async (req, res) => {
  await logAudit(req, 'USER_LOGOUT', `User ${req.user.email} logged out`);
  res.setHeader('Set-Cookie', 'hostel_registry_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ success: true, message: 'Logged out successfully' });
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const adminRes = await pool.query('SELECT id, email, name, role, assigned_block FROM admins WHERE id = $1', [req.user.id]);
    if (adminRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const admin = adminRes.rows[0];
    let assignedBlock = admin.assigned_block || '';
    if (!assignedBlock && admin.role === 'hostel_manager') {
      const blockRes = await pool.query('SELECT name FROM blocks WHERE manager_email = $1 LIMIT 1', [admin.email]);
      if (blockRes.rows.length > 0) assignedBlock = blockRes.rows[0].name;
    }

    const permRes = await pool.query('SELECT permissions FROM role_permissions WHERE role = $1', [admin.role || 'warden']);
    const permissions = permRes.rows.length > 0 ? permRes.rows[0].permissions : [];

    res.json({ user: { id: admin.id, email: admin.email, name: admin.name, role: admin.role || 'warden', assignedBlock, permissions } });
  } catch (err) {
    res.json({ user: req.user });
  }
});

app.put('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    // Check email uniqueness if changed
    if (email !== req.user.email) {
      const existing = await pool.query('SELECT id FROM admins WHERE email = $1 AND id != $2', [email, req.user.id]);
      if (existing.rows.length > 0) {
        return res.status(400).json({ error: 'Email address is already in use' });
      }
    }

    const result = await pool.query(
      'UPDATE admins SET name = $1, email = $2 WHERE id = $3 RETURNING id, email, name, role',
      [name, email, req.user.id]
    );

    const updated = result.rows[0];
    const role = updated.role || 'warden';
    const newToken = jwt.sign({ id: updated.id, email: updated.email, name: updated.name, role }, JWT_SECRET, {
      expiresIn: '24h',
    });

    await logAudit(req, 'UPDATE_PROFILE', `Updated personal profile: Name: ${name}, Email: ${email}`);

    res.json({
      token: newToken,
      user: { id: updated.id, email: updated.email, name: updated.name, role },
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

app.put('/api/auth/password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({ error: 'New password must be different from your current password' });
    }

    try {
      assertPassword(newPassword, { label: 'New password' });
    } catch (policyErr) {
      return res.status(policyErr.statusCode || 400).json({ error: policyErr.message });
    }

    const adminRes = await pool.query('SELECT * FROM admins WHERE id = $1', [req.user.id]);
    if (adminRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const admin = adminRes.rows[0];
    const match = await bcrypt.compare(currentPassword, admin.password_hash);
    if (!match) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE admins SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);

    await logAudit(req, 'CHANGE_PASSWORD', `Changed user account password`);

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    console.error('Password change error:', err);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// --------------------------------------------------------------------------
// Student Account Auth & Self-Service Routes (student RBAC)
// --------------------------------------------------------------------------

app.post('/api/student/auth/login', async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.rollNo || req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Roll number/email and password are required' });
    }

    const captchaResult = await verifyLoginCaptcha(req, getClientIp);
    if (!captchaResult.ok) {
      return res.status(400).json({ error: captchaResult.error, captchaRequired: true });
    }

    const clientIp = getClientIp(req);
    const attemptsRes = await pool.query(
      `SELECT COUNT(*) FROM login_logs
       WHERE (ip_address = $1 OR email = $2)
         AND status IN ('FAILED', 'LOCKED_OUT')
         AND created_at >= NOW() - INTERVAL '15 minutes'`,
      [clientIp, identifier]
    );
    const recentFailures = parseInt(attemptsRes.rows[0].count || '0', 10);
    if (recentFailures >= 5) {
      await logLogin(req, identifier, '', 'LOCKED_OUT', 'Rate limit exceeded: 5+ failed resident login attempts in 15 minutes');
      return res.status(429).json({
        error: 'Too many failed login attempts. Access is temporarily locked for 15 minutes for security.',
        locked: true,
      });
    }

    const accountRes = await pool.query(
      `SELECT sa.id AS "accountId", sa.email, sa.password_hash, sa.status,
              s.id, s.student_id AS "studentId", s.roll_no AS "rollNo", s.name, s.gender, s.block, s.floor, s.room, s.phone, s.guardian_phone AS "guardianPhone"
       FROM student_accounts sa
       JOIN students s ON s.id = sa.student_id
       WHERE LOWER(sa.email) = $1 OR LOWER(s.roll_no) = $1
       LIMIT 1`,
      [identifier]
    );

    if (accountRes.rows.length === 0) {
      await bcrypt.compare(password, '$2a$10$abcdefghijklmnopqrstuuuXXXXXXXXXXXXXXXXXXXXXXXXXX');
      await logLogin(req, identifier, '', 'FAILED', 'Invalid resident credentials');
      return res.status(401).json({ error: 'Invalid roll number/email or password' });
    }

    const account = accountRes.rows[0];
    if (account.status !== 'active') {
      await logLogin(req, account.email, account.name, 'LOCKED_OUT', 'Resident account disabled');
      return res.status(403).json({ error: 'Resident account is disabled. Contact hostel office.' });
    }

    const match = await bcrypt.compare(password, account.password_hash);
    if (!match) {
      await logLogin(req, account.email, account.name, 'FAILED', 'Invalid resident password');
      return res.status(401).json({ error: 'Invalid roll number/email or password' });
    }

    await pool.query('UPDATE student_accounts SET last_login_at = NOW() WHERE id = $1', [account.accountId]);

    const student = mapStudent(account);
    const token = jwt.sign(
      { id: student.id, rollNo: student.rollNo, email: account.email, name: student.name, role: 'student', permissions: STUDENT_PERMISSIONS },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    await logLogin(req, account.email, account.name, 'SUCCESS', 'Resident logged in successfully');
    await logAudit({ email: account.email, name: account.name }, 'RESIDENT_LOGIN', `Resident ${account.name} (${account.rollNo}) logged in`);

    res.json({ token, student, permissions: STUDENT_PERMISSIONS });
  } catch (err) {
    console.error('Resident login error:', err);
    res.status(500).json({ error: 'Resident login failed' });
  }
});

app.get('/api/student/me', authenticateStudentToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.id, s.student_id AS "studentId", s.roll_no AS "rollNo", s.name, s.gender, s.block, s.floor, s.room, s.phone, s.guardian_phone AS "guardianPhone", sa.email
       FROM students s
       JOIN student_accounts sa ON sa.student_id = s.id
       WHERE s.id = $1`,
      [req.student.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Resident not found' });
    res.json({ student: mapStudent(result.rows[0]), permissions: STUDENT_PERMISSIONS });
  } catch (err) {
    console.error('Resident me error:', err);
    res.status(500).json({ error: 'Failed to load resident profile' });
  }
});

app.get('/api/student/booking-options', authenticateStudentToken, requireStudentPermission('student_booking'), async (req, res) => {
  try {
    const currentBedRes = await pool.query(
      `SELECT bd.id AS "bedId", bd.bed_number AS "bedNumber", r.id AS "roomId", r.room_number AS "roomNumber",
              r.floor, b.id AS "blockId", b.name AS "blockName"
       FROM beds bd
       JOIN rooms r ON r.id = bd.room_id
       JOIN blocks b ON b.id = r.block_id
       WHERE bd.student_id = $1
       LIMIT 1`,
      [req.student.id]
    );

    const studentRes = await pool.query('SELECT gender FROM students WHERE id = $1', [req.student.id]);
    const rawGender = String(studentRes.rows[0]?.gender || 'Male').trim();
    const isMaleStudent = !/female|girl|women/i.test(rawGender);

    const blocksRes = await pool.query(
      `SELECT id, name, manager_name AS "managerName", manager_email AS "managerEmail",
              gender, total_floors AS "totalFloors", description
       FROM blocks ORDER BY name ASC`
    );

    const blocks = [];
    for (const block of blocksRes.rows) {
      const blockGender = String(block.gender || '').trim();
      const isBlockCoEd = /co-ed|coed|all/i.test(blockGender);
      const isBlockMale = /boys|male|men/i.test(blockGender);
      const isBlockFemale = /girls|female|women/i.test(blockGender);

      if (isMaleStudent && isBlockFemale && !isBlockCoEd) continue;
      if (!isMaleStudent && isBlockMale && !isBlockCoEd) continue;

      const roomsRes = await pool.query(
        `SELECT id, room_number AS "roomNumber", floor, capacity
         FROM rooms WHERE block_id = $1 ORDER BY floor ASC, room_number ASC`,
        [block.id]
      );
      const rooms = [];
      for (const room of roomsRes.rows) {
        const bedsRes = await pool.query(
          `SELECT id, bed_number AS "bedNumber", student_id AS "studentId"
           FROM beds WHERE room_id = $1 ORDER BY bed_number ASC`,
          [room.id]
        );
        const beds = bedsRes.rows.map((bed) => ({
          id: bed.id,
          bedNumber: bed.bedNumber,
          available: !bed.studentId || bed.studentId === req.student.id,
          isMine: bed.studentId === req.student.id,
        }));
        rooms.push({
          ...room,
          beds,
          availableBeds: beds.filter((bed) => bed.available && !bed.isMine).length,
          occupiedBeds: beds.filter((bed) => !bed.available || bed.isMine).length,
        });
      }
      blocks.push({
        ...block,
        rooms,
        totalRooms: rooms.length,
        totalBeds: rooms.reduce((sum, room) => sum + room.beds.length, 0),
        availableBeds: rooms.reduce((sum, room) => sum + room.availableBeds, 0),
      });
    }

    res.json({ currentBed: currentBedRes.rows[0] || null, blocks, residentGender: rawGender });
  } catch (err) {
    console.error('Resident booking options error:', err);
    res.status(500).json({ error: 'Failed to load booking options' });
  }
});

app.get('/api/student/bookings', authenticateStudentToken, requireStudentPermission('student_booking'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT br.id, br.status, br.request_note AS "requestNote", br.decision_note AS "decisionNote",
              br.requested_at AS "requestedAt", br.decided_at AS "decidedAt", br.decided_by AS "decidedBy",
              b.name AS "blockName", r.room_number AS "roomNumber", r.floor, bd.bed_number AS "bedNumber"
       FROM booking_requests br
       JOIN blocks b ON b.id = br.block_id
       JOIN rooms r ON r.id = br.room_id
       JOIN beds bd ON bd.id = br.bed_id
       WHERE br.student_id = $1
       ORDER BY br.requested_at DESC`,
      [req.student.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Resident bookings error:', err);
    res.status(500).json({ error: 'Failed to load booking history' });
  }
});

app.post('/api/student/bookings', authenticateStudentToken, requireStudentPermission('student_booking'), async (req, res) => {
  const client = await pool.connect();
  try {
    const { bedId, requestNote } = req.body;
    if (!bedId) return res.status(400).json({ error: 'Bed selection is required' });

    await client.query('BEGIN');
    const bedRes = await client.query(
      `SELECT bd.id AS "bedId", bd.student_id AS "studentId", bd.bed_number AS "bedNumber",
              r.id AS "roomId", r.room_number AS "roomNumber", r.floor,
              b.id AS "blockId", b.name AS "blockName"
       FROM beds bd
       JOIN rooms r ON r.id = bd.room_id
       JOIN blocks b ON b.id = r.block_id
       WHERE bd.id = $1
       FOR UPDATE`,
      [bedId]
    );

    if (bedRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Selected bed was not found' });
    }

    const bed = bedRes.rows[0];
    if (bed.studentId && bed.studentId !== req.student.id) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Selected bed has already been booked' });
    }

    await client.query('UPDATE beds SET student_id = NULL WHERE student_id = $1', [req.student.id]);
    await client.query('UPDATE beds SET student_id = $1 WHERE id = $2', [req.student.id, bedId]);
    await client.query(
      `UPDATE students SET block = $1, floor = $2, room = $3 WHERE id = $4`,
      [bed.blockName, bed.floor, bed.roomNumber, req.student.id]
    );

    const bookingId = `book_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const bookingRes = await client.query(
      `INSERT INTO booking_requests (id, student_id, block_id, room_id, bed_id, status, request_note, decision_note, decided_by)
       VALUES ($1, $2, $3, $4, $5, 'Approved', $6, 'Auto-approved resident booking', 'Resident Self-Service')
       RETURNING id, status, request_note AS "requestNote", decision_note AS "decisionNote",
                 requested_at AS "requestedAt", decided_at AS "decidedAt", decided_by AS "decidedBy"`,
      [bookingId, req.student.id, bed.blockId, bed.roomId, bedId, requestNote || '']
    );

    await client.query('COMMIT');

    await logAudit({ email: req.student.email, name: req.student.name }, 'RESIDENT_BED_BOOKING', `Resident ${req.student.name} booked ${bed.blockName} Room ${bed.roomNumber} ${bed.bedNumber}`);
    res.status(201).json({ ...bookingRes.rows[0], blockName: bed.blockName, roomNumber: bed.roomNumber, floor: bed.floor, bedNumber: bed.bedNumber });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    console.error('Resident booking error:', err);
    res.status(500).json({ error: 'Failed to book selected bed' });
  } finally {
    client.release();
  }
});

app.get('/api/student/leave-requests', authenticateStudentToken, requireStudentPermission('student_leave'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, request_type AS "requestType", reason, destination, from_date AS "fromDate", to_date AS "toDate",
              expected_return AS "expectedReturn", status, staff_response AS "staffResponse",
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM leave_requests
       WHERE student_id = $1
       ORDER BY created_at DESC`,
      [req.student.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Resident leave list error:', err);
    res.status(500).json({ error: 'Failed to load leave requests' });
  }
});

app.post('/api/student/leave-requests', authenticateStudentToken, requireStudentPermission('student_leave'), async (req, res) => {
  try {
    const { requestType, reason, destination, fromDate, toDate, expectedReturn } = req.body;
    if (!reason || !destination) {
      return res.status(400).json({ error: 'Reason and destination are required' });
    }

    const id = `leave_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const result = await pool.query(
      `INSERT INTO leave_requests (id, student_id, request_type, reason, destination, from_date, to_date, expected_return)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, request_type AS "requestType", reason, destination, from_date AS "fromDate", to_date AS "toDate",
                 expected_return AS "expectedReturn", status, staff_response AS "staffResponse",
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      [id, req.student.id, requestType || 'Leave', reason.trim(), destination.trim(), fromDate || '', toDate || '', expectedReturn || '']
    );

    await logAudit({ email: req.student.email, name: req.student.name }, 'RESIDENT_LEAVE_REQUEST', `Resident ${req.student.name} requested ${requestType || 'Leave'} to ${destination}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Resident leave request error:', err);
    res.status(500).json({ error: 'Failed to submit leave request' });
  }
});

app.get('/api/student/gate-logs', authenticateStudentToken, requireStudentPermission('student_leave'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, student_id AS "studentId", type, reason, destination, expected_return AS "expectedReturn", time
       FROM gate_logs WHERE student_id = $1 ORDER BY time DESC`,
      [req.student.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Resident gate logs error:', err);
    res.status(500).json({ error: 'Failed to load gate logs' });
  }
});

app.get('/api/student/complaints', authenticateStudentToken, requireStudentPermission('student_complaints'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, student_id AS "studentId", category, priority, description, status, response, created_at AS "createdAt"
       FROM complaints WHERE student_id = $1 ORDER BY created_at DESC`,
      [req.student.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Resident complaints error:', err);
    res.status(500).json({ error: 'Failed to load complaints' });
  }
});

app.post('/api/student/complaints', authenticateStudentToken, requireStudentPermission('student_complaints'), async (req, res) => {
  try {
    const { category, priority, description } = req.body;
    if (!description) {
      return res.status(400).json({ error: 'Complaint description is required' });
    }

    const id = `cmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const createdAt = new Date().toISOString();
    const result = await pool.query(
      `INSERT INTO complaints (id, student_id, category, priority, description, status, response, created_at)
       VALUES ($1, $2, $3, $4, $5, 'Open', '', $6)
       RETURNING id, student_id AS "studentId", category, priority, description, status, response, created_at AS "createdAt"`,
      [id, req.student.id, category || 'Other', priority || 'Normal', description.trim(), createdAt]
    );

    await logAudit({ email: req.student.email, name: req.student.name }, 'RESIDENT_COMPLAINT', `Resident ${req.student.name} filed complaint: ${category || 'Other'}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Resident complaint create error:', err);
    res.status(500).json({ error: 'Failed to submit complaint' });
  }
});

app.get('/api/student/announcements', authenticateStudentToken, requireStudentPermission('student_notices'), async (req, res) => {
  try {
    const studentRes = await pool.query('SELECT block FROM students WHERE id = $1', [req.student.id]);
    const block = studentRes.rows[0]?.block || '';
    const result = await pool.query(
      `SELECT id, title, content, category, target_block AS "targetBlock", author_name AS "authorName", created_at AS "createdAt"
       FROM announcements
       WHERE target_block IN ('All', $1)
       ORDER BY created_at DESC`,
      [block]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Resident announcements error:', err);
    res.status(500).json({ error: 'Failed to load noticeboard' });
  }
});

// --------------------------------------------------------------------------
// User / Admin Management Routes (RBAC)
// --------------------------------------------------------------------------

app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT id, email, name, role, created_at AS "createdAt" FROM admins ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/users', authenticateToken, async (req, res) => {
  try {
    const { email, password, name, role } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    try {
      assertPassword(password, { label: 'Password' });
    } catch (policyErr) {
      return res.status(policyErr.statusCode || 400).json({ error: policyErr.message });
    }

    const existing = await pool.query('SELECT id FROM admins WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO admins (email, password_hash, name, role) VALUES ($1, $2, $3, $4) RETURNING id, email, name, role, created_at AS "createdAt"',
      [email, hash, name, role || 'warden']
    );

    await logAudit(req, 'CREATE_USER', `Created new user account: ${email} (${name}, Role: ${role || 'warden'})`);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.put('/api/users/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { email, name, role, password } = req.body;

    let query = 'UPDATE admins SET name = $1, email = $2, role = $3';
    const params = [name, email, role || 'warden'];

    if (password && password.trim()) {
      try {
        assertPassword(password, { label: 'Password' });
      } catch (policyErr) {
        return res.status(policyErr.statusCode || 400).json({ error: policyErr.message });
      }
      const hash = await bcrypt.hash(password, 10);
      params.push(hash);
      query += `, password_hash = $${params.length}`;
    }

    params.push(id);
    query += ` WHERE id = $${params.length} RETURNING id, email, name, role, created_at AS "createdAt"`;

    const result = await pool.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await logAudit(req, 'UPDATE_USER', `Updated user account ID ${id}: ${email} (${name}, Role: ${role})`);

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.delete('/api/users/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    await pool.query('DELETE FROM admins WHERE id = $1', [id]);
    await logAudit(req, 'DELETE_USER', `Deleted user account ID: ${id}`);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// RBAC Middleware Guard Helper
function requireRoles(allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: 'Unauthorized: Token missing or invalid' });
    }
    const r = req.user.role;
    if (r === 'super_admin' || allowedRoles.includes(r)) {
      return next();
    }
    return res.status(403).json({ error: 'Forbidden: Insufficient privileges for action' });
  };
}

app.get('/api/admin-desktop/info', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const bundledInstallerAvailable = fs.existsSync(ADMIN_DESKTOP_INSTALLER_PATH);
    const available = bundledInstallerAvailable || Boolean(ADMIN_DESKTOP_INSTALLER_URL);
    const stats = bundledInstallerAvailable ? fs.statSync(ADMIN_DESKTOP_INSTALLER_PATH) : null;
    res.json({
      available,
      filename: 'Hostel Registry Admin Setup.exe',
      size: stats?.size || 0,
      updatedAt: stats?.mtime?.toISOString() || null,
    });
  } catch (err) {
    console.error('Admin desktop info error:', err);
    res.status(500).json({ error: 'Failed to inspect admin desktop installer' });
  }
});

app.get('/api/admin-desktop/download', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    if (fs.existsSync(ADMIN_DESKTOP_INSTALLER_PATH)) {
      await logAudit(req, 'DOWNLOAD_ADMIN_DESKTOP', 'Downloaded Hostel Registry admin desktop installer');
      return res.download(ADMIN_DESKTOP_INSTALLER_PATH, 'Hostel Registry Admin Setup.exe');
    }

    if (ADMIN_DESKTOP_INSTALLER_URL) {
      await logAudit(req, 'DOWNLOAD_ADMIN_DESKTOP', 'Opened configured Hostel Registry admin desktop installer URL');
      return res.redirect(302, ADMIN_DESKTOP_INSTALLER_URL);
    }

    if (!fs.existsSync(ADMIN_DESKTOP_INSTALLER_PATH)) {
      return res.status(404).json({
        error: 'Admin desktop installer is not available yet. Build it from desktop-admin and copy it into backend/downloads, or configure ADMIN_DESKTOP_INSTALLER_URL.',
      });
    }
  } catch (err) {
    console.error('Admin desktop download error:', err);
    if (!res.headersSent) res.status(500).json({ error: 'Failed to download admin desktop installer' });
  }
});

// --------------------------------------------------------------------------
// Role Permissions Matrix API (super_admin only writes)
// --------------------------------------------------------------------------

app.get('/api/permissions', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT role, permissions FROM role_permissions ORDER BY role ASC');
    // Return as object: { admin: [...modules], receptionist: [...] }
    const map = {};
    for (const row of result.rows) {
      map[row.role] = row.permissions;
    }
    res.json(map);
  } catch (err) {
    console.error('Get permissions error:', err);
    res.status(500).json({ error: 'Failed to fetch role permissions' });
  }
});

app.put('/api/permissions/:role', authenticateToken, requireRoles(['super_admin']), async (req, res) => {
  try {
    const { role } = req.params;
    const { permissions } = req.body;

    if (!Array.isArray(permissions)) {
      return res.status(400).json({ error: 'permissions must be an array of module IDs' });
    }

    // super_admin always keeps all permissions; can't be restricted
    if (role === 'super_admin') {
      return res.status(400).json({ error: 'Super Admin permissions cannot be modified' });
    }

    const result = await pool.query(
      `INSERT INTO role_permissions (role, permissions)
       VALUES ($1, $2)
       ON CONFLICT (role) DO UPDATE SET permissions = EXCLUDED.permissions
       RETURNING role, permissions`,
      [role, JSON.stringify(permissions)]
    );

    await logAudit(req, 'UPDATE_RBAC_PERMISSIONS', `Updated RBAC permissions matrix for role: ${role} — modules: [${permissions.join(', ')}]`);

    res.json({ role: result.rows[0].role, permissions: result.rows[0].permissions });
  } catch (err) {
    console.error('Update permissions error:', err);
    res.status(500).json({ error: 'Failed to update role permissions' });
  }
});

// Helper to retrieve a manager's assigned block name
async function getAssignedBlock(req) {
  if (!req.user || req.user.role !== 'hostel_manager') return null;
  if (req.user.assignedBlock) return req.user.assignedBlock;
  const res = await pool.query('SELECT assigned_block FROM admins WHERE id = $1', [req.user.id]);
  if (res.rows.length > 0 && res.rows[0].assigned_block) return res.rows[0].assigned_block;
  const bRes = await pool.query('SELECT name FROM blocks WHERE manager_email = $1 LIMIT 1', [req.user.email]);
  if (bRes.rows.length > 0) return bRes.rows[0].name;
  return null;
}

// --------------------------------------------------------------------------
// Hostel Blocks, Rooms & Beds Inventory Routes (RBAC)
// --------------------------------------------------------------------------

app.get('/api/blocks', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT b.id, b.name, b.manager_name AS "managerName", b.manager_email AS "managerEmail",
                        b.gender, b.total_floors AS "totalFloors", b.description, b.created_at AS "createdAt"
                 FROM blocks b`;
    const params = [];
    if (assignedBlock) {
      params.push(assignedBlock);
      query += ` WHERE b.name = $1`;
    }
    query += ` ORDER BY b.name ASC`;

    const blocksRes = await pool.query(query, params);
    const blocks = blocksRes.rows;

    for (const b of blocks) {
      const roomStats = await pool.query(
        `SELECT COUNT(DISTINCT r.id) AS "totalRooms",
                COUNT(DISTINCT CASE WHEN b_occ.occupied_count > 0 THEN r.id END) AS "occupiedRooms",
                COUNT(DISTINCT CASE WHEN COALESCE(b_occ.occupied_count, 0) = 0 THEN r.id END) AS "vacantRooms",
                COUNT(bd.id) AS "totalBeds",
                COUNT(CASE WHEN bd.student_id IS NOT NULL THEN bd.id END) AS "occupiedBeds",
                COUNT(CASE WHEN bd.student_id IS NULL THEN bd.id END) AS "vacantBeds"
         FROM rooms r
         LEFT JOIN beds bd ON bd.room_id = r.id
         LEFT JOIN (
           SELECT room_id, COUNT(*) AS occupied_count
           FROM beds
           WHERE student_id IS NOT NULL
           GROUP BY room_id
         ) b_occ ON b_occ.room_id = r.id
         WHERE r.block_id = $1`,
        [b.id]
      );

      const stats = roomStats.rows[0];
      b.totalRooms = parseInt(stats.totalRooms || 0);
      b.occupiedRooms = parseInt(stats.occupiedRooms || 0);
      b.vacantRooms = parseInt(stats.vacantRooms || 0);
      b.totalBeds = parseInt(stats.totalBeds || 0);
      b.occupiedBeds = parseInt(stats.occupiedBeds || 0);
      b.vacantBeds = parseInt(stats.vacantBeds || 0);
    }

    res.json(blocks);
  } catch (err) {
    console.error('Get blocks error:', err);
    res.status(500).json({ error: 'Failed to fetch hostel blocks' });
  }
});

app.get('/api/blocks/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const blockRes = await pool.query(
      `SELECT id, name, manager_name AS "managerName", manager_email AS "managerEmail",
              gender, total_floors AS "totalFloors", description, created_at AS "createdAt"
       FROM blocks WHERE id = $1`,
      [id]
    );

    if (blockRes.rows.length === 0) {
      return res.status(404).json({ error: 'Block not found' });
    }

    const block = blockRes.rows[0];

    const roomsRes = await pool.query(
      `SELECT r.id, r.room_number AS "roomNumber", r.floor, r.capacity
       FROM rooms r WHERE r.block_id = $1
       ORDER BY r.floor ASC, r.room_number ASC`,
      [id]
    );

    const rooms = roomsRes.rows;

    for (const r of rooms) {
      const bedsRes = await pool.query(
        `SELECT bd.id, bd.bed_number AS "bedNumber", bd.student_id AS "studentId",
                s.name AS "studentName", s.roll_no AS "studentRollNo", s.phone AS "studentPhone"
         FROM beds bd
         LEFT JOIN students s ON s.id = bd.student_id
         WHERE bd.room_id = $1
         ORDER BY bd.bed_number ASC`,
        [r.id]
      );
      r.beds = bedsRes.rows;
    }

    block.rooms = rooms;
    res.json(block);
  } catch (err) {
    console.error('Get block details error:', err);
    res.status(500).json({ error: 'Failed to fetch block details' });
  }
});

app.post('/api/blocks', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const { name, managerName, managerEmail, gender, totalFloors, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Block name is required' });

    const id = `block_${name.replace(/\s+/g, '_').toLowerCase()}`;
    const result = await pool.query(
      `INSERT INTO blocks (id, name, manager_name, manager_email, gender, total_floors, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, manager_name AS "managerName", manager_email AS "managerEmail", gender, total_floors AS "totalFloors", description`,
      [id, name, managerName || 'Unassigned', managerEmail || '', gender || 'Co-Ed', totalFloors || 4, description || '']
    );

    await logAudit(req, 'CREATE_BLOCK', `Created new hostel block: ${name}`);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create block error:', err);
    res.status(500).json({ error: 'Failed to create block' });
  }
});

app.put('/api/blocks/:id', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, managerName, managerEmail, gender, totalFloors, description } = req.body;

    const result = await pool.query(
      `UPDATE blocks
       SET name = $1, manager_name = $2, manager_email = $3, gender = $4, total_floors = $5, description = $6
       WHERE id = $7
       RETURNING id, name, manager_name AS "managerName", manager_email AS "managerEmail", gender, total_floors AS "totalFloors", description`,
      [name, managerName, managerEmail, gender, totalFloors, description, id]
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Block not found' });
    await logAudit(req, 'UPDATE_BLOCK', `Updated hostel block ID: ${id} — name: ${name}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update block error:', err);
    res.status(500).json({ error: 'Failed to update block' });
  }
});

app.delete('/api/blocks/:id', authenticateToken, requireRoles(['super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM blocks WHERE id = $1', [id]);
    await logAudit(req, 'DELETE_BLOCK', `Deleted hostel block ID: ${id}`);
    res.json({ success: true, message: 'Block deleted successfully' });
  } catch (err) {
    console.error('Delete block error:', err);
    res.status(500).json({ error: 'Failed to delete block' });
  }
});

app.post('/api/blocks/:id/rooms', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager']), async (req, res) => {
  try {
    const { id: blockId } = req.params;
    const { roomNumber, floor, capacity } = req.body;

    if (!roomNumber || !floor) return res.status(400).json({ error: 'Room number and floor are required' });

    const roomId = `room_${blockId}_${roomNumber}`;
    const roomRes = await pool.query(
      `INSERT INTO rooms (id, block_id, room_number, floor, capacity)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (block_id, room_number) DO UPDATE SET capacity = EXCLUDED.capacity
       RETURNING id, room_number AS "roomNumber", floor, capacity`,
      [roomId, blockId, roomNumber, floor, capacity || 2]
    );

    // Create Bed-A, Bed-B up to capacity
    const cap = capacity || 2;
    for (let i = 0; i < cap; i++) {
      const bedLetter = String.fromCharCode(65 + i); // A, B, C...
      const bedId = `bed_${roomId}_${bedLetter}`;
      await pool.query(
        `INSERT INTO beds (id, room_id, bed_number)
         VALUES ($1, $2, $3)
         ON CONFLICT (room_id, bed_number) DO NOTHING`,
        [bedId, roomId, `Bed-${bedLetter}`]
      );
    }

    res.status(201).json(roomRes.rows[0]);
    await logAudit(req, 'ADD_ROOM', `Added room ${roomNumber} (Floor: ${floor}, Capacity: ${capacity || 2}) to block ID: ${blockId}`);
  } catch (err) {
    console.error('Add room error:', err);
    res.status(500).json({ error: 'Failed to add room' });
  }
});

app.put('/api/beds/:id/assign', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId } = req.body; // pass null to unassign

    const result = await pool.query(
      `UPDATE beds SET student_id = $1 WHERE id = $2 RETURNING id, room_id AS "roomId", bed_number AS "bedNumber", student_id AS "studentId"`,
      [studentId || null, id]
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Bed not found' });
    await logAudit(req, 'ASSIGN_BED', `${studentId ? 'Assigned' : 'Unassigned'} bed ID: ${id}${studentId ? ` to resident ID: ${studentId}` : ''}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Bed assignment error:', err);
    res.status(500).json({ error: 'Failed to update bed assignment' });
  }
});

// --------------------------------------------------------------------------
// Resident (Student) Routes
// --------------------------------------------------------------------------

app.get('/api/students', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT id, student_id AS "studentId", roll_no AS "rollNo", name, gender, block, floor, room, phone, guardian_phone AS "guardianPhone" FROM students`;
    const params = [];
    if (assignedBlock) {
      params.push(assignedBlock);
      query += ` WHERE block = $1`;
    }
    query += ` ORDER BY name ASC`;

    const result = await pool.query(query, params);
    res.json(result.rows.map(mapStudent));
  } catch (err) {
    console.error('Get residents error:', err);
    res.status(500).json({ error: 'Failed to fetch residents' });
  }
});

app.post('/api/students/sync-registration', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const createAccounts = req.body?.createAccounts !== false;
    const summary = await syncResidentsFromRegistrationDb({ createAccounts });
    await logAudit(
      req,
      'SYNC_REGISTRATION_DATABASE',
      `Synced residents from registration database: ${summary.imported} imported, ${summary.updated} updated, ${summary.accountsCreated} portal accounts created`
    );
    res.json(summary);
  } catch (err) {
    console.error('Registration sync error:', err);
    res.status(err.statusCode || 500).json({ error: err.message || 'Failed to sync official registration database' });
  }
});

app.post('/api/students', authenticateToken, async (req, res) => {
  try {
    const { studentId, rollNo, name, gender, block, floor, room, phone, guardianPhone } = req.body;
    if (!rollNo || !name || !room) {
      return res.status(400).json({ error: 'Roll number, name, and room are required' });
    }

    const id = `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const result = await pool.query(
      `INSERT INTO students (id, student_id, roll_no, name, gender, block, floor, room, phone, guardian_phone)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, student_id AS "studentId", roll_no AS "rollNo", name, gender, block, floor, room, phone, guardian_phone AS "guardianPhone"`,
      [id, studentId || rollNo, rollNo, name, normalizeResidentGender(gender), block || 'A Block', floor || '1st Floor', room, phone || '', guardianPhone || '']
    );

    await logAudit(req, 'CREATE_RESIDENT', `Registered new resident: ${name} (Roll: ${rollNo}, Gender: ${normalizeResidentGender(gender)}, Block: ${block || 'A Block'}, Room: ${room})`);

    res.status(201).json(mapStudent(result.rows[0]));
  } catch (err) {
    console.error('Create resident error:', err);
    res.status(500).json({ error: 'Failed to create resident' });
  }
});

app.put('/api/students/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId, rollNo, name, gender, block, floor, room, phone, guardianPhone } = req.body;

    const existingRes = await pool.query('SELECT gender FROM students WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Resident not found' });
    }

    const existingGender = normalizeResidentGender(existingRes.rows[0].gender);
    const resolvedGender = Object.prototype.hasOwnProperty.call(req.body, 'gender')
      ? normalizeResidentGender(gender, existingGender)
      : existingGender;

    const result = await pool.query(
      `UPDATE students
       SET student_id = $1, roll_no = $2, name = $3, gender = $4, block = $5, floor = $6, room = $7, phone = $8, guardian_phone = $9
       WHERE id = $10
       RETURNING id, student_id AS "studentId", roll_no AS "rollNo", name, gender, block, floor, room, phone, guardian_phone AS "guardianPhone"`,
      [studentId || rollNo, rollNo, name, resolvedGender, block, floor, room, phone, guardianPhone, id]
    );

    await logAudit(req, 'UPDATE_RESIDENT', `Updated resident ID: ${id} — ${name} (Roll: ${rollNo}, Gender: ${resolvedGender}, Block: ${block}, Room: ${room})`);

    res.json(mapStudent(result.rows[0]));
  } catch (err) {
    console.error('Update resident error:', err);
    res.status(500).json({ error: 'Failed to update resident' });
  }
});

app.delete('/api/students/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    // Get name before deletion for the audit log
    const stuNameRes = await pool.query('SELECT name, roll_no FROM students WHERE id = $1', [id]);
    const stuName = stuNameRes.rows[0]?.name || 'Unknown';
    const stuRoll = stuNameRes.rows[0]?.roll_no || id;
    await pool.query('DELETE FROM students WHERE id = $1', [id]);
    await logAudit(req, 'DELETE_RESIDENT', `Deleted resident: ${stuName} (Roll: ${stuRoll})`);
    res.json({ success: true, message: 'Resident deleted successfully' });
  } catch (err) {
    console.error('Delete resident error:', err);
    res.status(500).json({ error: 'Failed to delete resident' });
  }
});

// --------------------------------------------------------------------------
// Gate Movement Logs Routes
// --------------------------------------------------------------------------

app.get('/api/gate-logs', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT g.id, g.student_id AS "studentId", g.type, g.reason, g.destination, g.expected_return AS "expectedReturn", g.time
                 FROM gate_logs g`;
    const params = [];
    if (assignedBlock) {
      query += ` JOIN students s ON g.student_id = s.id WHERE s.block = $1`;
      params.push(assignedBlock);
    }
    query += ` ORDER BY g.time DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get gate logs error:', err);
    res.status(500).json({ error: 'Failed to fetch gate logs' });
  }
});

app.post('/api/gate-logs', authenticateToken, async (req, res) => {
  try {
    const { studentId, type, reason, destination, expectedReturn } = req.body;
    if (!studentId || !type) {
      return res.status(400).json({ error: 'Resident ID and type are required' });
    }

    const id = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const time = new Date().toISOString();

    const result = await pool.query(
      `INSERT INTO gate_logs (id, student_id, type, reason, destination, expected_return, time)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, student_id AS "studentId", type, reason, destination, expected_return AS "expectedReturn", time`,
      [id, studentId, type, reason || '', destination || '', expectedReturn || '', time]
    );

    // Get student name for audit
    const stuRes = await pool.query('SELECT name FROM students WHERE id = $1', [studentId]);
    const stuName = stuRes.rows[0]?.name || studentId;
    const action = type === 'OUT' ? 'GATE_CHECKOUT' : 'GATE_CHECKIN';
    const auditMsg = type === 'OUT'
      ? `Resident ${stuName} checked OUT — Destination: ${destination || 'N/A'}, Expected Return: ${expectedReturn || 'N/A'}`
      : `Resident ${stuName} checked IN (returned)`;
    await logAudit(req, action, auditMsg);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create gate log error:', err);
    res.status(500).json({ error: 'Failed to log gate movement' });
  }
});

// --------------------------------------------------------------------------
// Roll Call Attendance Routes
// --------------------------------------------------------------------------

app.get('/api/rollcalls', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT id, block, date, taken_at AS "takenAt" FROM rollcalls`;
    const params = [];
    if (assignedBlock) {
      params.push(assignedBlock);
      query += ` WHERE block = $1`;
    }
    query += ` ORDER BY taken_at DESC`;

    const rollcallsRes = await pool.query(query, params);

    const result = [];
    for (const rc of rollcallsRes.rows) {
      const recordsRes = await pool.query(
        `SELECT student_id AS "studentId", status FROM rollcall_records WHERE rollcall_id = $1`,
        [rc.id]
      );
      const records = {};
      for (const rec of recordsRes.rows) {
        records[rec.studentId] = rec.status;
      }
      result.push({ ...rc, records });
    }

    res.json(result);
  } catch (err) {
    console.error('Get rollcalls error:', err);
    res.status(500).json({ error: 'Failed to fetch roll calls' });
  }
});

app.post('/api/rollcalls', authenticateToken, async (req, res) => {
  try {
    const { block, date, records } = req.body;
    if (!block || !records) {
      return res.status(400).json({ error: 'Block and records are required' });
    }

    const id = `rc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const takenAt = new Date().toISOString();

    await pool.query(
      `INSERT INTO rollcalls (id, block, date, taken_at) VALUES ($1, $2, $3, $4)`,
      [id, block, date || new Date().toISOString().slice(0, 10), takenAt]
    );

    for (const [studentId, status] of Object.entries(records)) {
      await pool.query(
        `INSERT INTO rollcall_records (rollcall_id, student_id, status) VALUES ($1, $2, $3)`,
        [id, studentId, status]
      );
    }

    const presentCount = Object.values(records).filter(s => s === 'Present').length;
    const totalCount = Object.keys(records).length;
    await logAudit(req, 'ROLLCALL_TAKEN', `Roll call taken for ${block} on ${date || 'today'}: ${presentCount}/${totalCount} present`);

    res.status(201).json({ id, block, date, takenAt, records });
  } catch (err) {
    console.error('Create rollcall error:', err);
    res.status(500).json({ error: 'Failed to save roll call' });
  }
});

// --------------------------------------------------------------------------
// Complaints Routes
// --------------------------------------------------------------------------

app.get('/api/complaints', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT c.id, c.student_id AS "studentId", c.category, c.priority, c.description, c.status, c.response, c.created_at AS "createdAt"
                 FROM complaints c`;
    const params = [];
    if (assignedBlock) {
      query += ` JOIN students s ON c.student_id = s.id WHERE s.block = $1`;
      params.push(assignedBlock);
    }
    query += ` ORDER BY c.created_at DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get complaints error:', err);
    res.status(500).json({ error: 'Failed to fetch complaints' });
  }
});

app.post('/api/complaints', authenticateToken, async (req, res) => {
  try {
    const { studentId, category, priority, description } = req.body;
    if (!studentId || !description) {
      return res.status(400).json({ error: 'Resident ID and description are required' });
    }

    const id = `cmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const createdAt = new Date().toISOString();

    const result = await pool.query(
      `INSERT INTO complaints (id, student_id, category, priority, description, status, response, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, student_id AS "studentId", category, priority, description, status, response, created_at AS "createdAt"`,
      [id, studentId, category || 'Other', priority || 'Normal', description, 'Open', '', createdAt]
    );

    const stuRes = await pool.query('SELECT name FROM students WHERE id = $1', [studentId]);
    const stuName = stuRes.rows[0]?.name || studentId;
    await logAudit(req, 'CREATE_COMPLAINT', `New complaint logged for ${stuName}: [${category || 'Other'}/${priority || 'Normal'}] ${description.substring(0, 60)}...`);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create complaint error:', err);
    res.status(500).json({ error: 'Failed to log complaint' });
  }
});

app.patch('/api/complaints/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, response } = req.body;

    let query = 'UPDATE complaints SET ';
    const params = [];
    const fields = [];

    if (status !== undefined) {
      params.push(status);
      fields.push(`status = $${params.length}`);
    }
    if (response !== undefined) {
      params.push(response);
      fields.push(`response = $${params.length}`);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields provided for update' });
    }

    query += fields.join(', ');
    params.push(id);
    query += ` WHERE id = $${params.length} RETURNING id, student_id AS "studentId", category, priority, description, status, response, created_at AS "createdAt"`;

    const result = await pool.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    const upd = result.rows[0];
    await logAudit(req, 'UPDATE_COMPLAINT', `Updated complaint ID: ${id} — Status: ${upd.status}, Category: ${upd.category}`);

    res.json(upd);
  } catch (err) {
    console.error('Update complaint error:', err);
    res.status(500).json({ error: 'Failed to update complaint' });
  }
});

// --------------------------------------------------------------------------
// Announcements & Noticeboard Routes
// --------------------------------------------------------------------------

app.get('/api/announcements', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT id, title, content, category, target_block AS "targetBlock", author_name AS "authorName", created_at AS "createdAt" FROM announcements`;
    const params = [];
    if (assignedBlock) {
      params.push('All', assignedBlock);
      query += ` WHERE target_block IN ($1, $2)`;
    }
    query += ` ORDER BY created_at DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get announcements error:', err);
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

app.post('/api/announcements', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const { title, content, category, targetBlock } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const id = `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const authorName = req.user.name || 'Admin';

    const result = await pool.query(
      `INSERT INTO announcements (id, title, content, category, target_block, author_name)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, content, category, target_block AS "targetBlock", author_name AS "authorName", created_at AS "createdAt"`,
      [id, title.trim(), content.trim(), category || 'General', targetBlock || 'All', authorName]
    );

    await logAudit(req, 'CREATE_ANNOUNCEMENT', `Created notice: "${title}" for target: ${targetBlock || 'All'}`);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create announcement error:', err);
    res.status(500).json({ error: 'Failed to create announcement' });
  }
});

app.delete('/api/announcements/:id', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM announcements WHERE id = $1', [id]);
    await logAudit(req, 'DELETE_ANNOUNCEMENT', `Deleted notice ID: ${id}`);
    res.json({ success: true, message: 'Announcement deleted' });
  } catch (err) {
    console.error('Delete announcement error:', err);
    res.status(500).json({ error: 'Failed to delete announcement' });
  }
});

// --------------------------------------------------------------------------
// Visitors Logbook Routes
// --------------------------------------------------------------------------

app.get('/api/visitors', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    let query = `SELECT v.id, v.visitor_name AS "visitorName", v.visitor_phone AS "visitorPhone",
                        v.student_id AS "studentId", s.name AS "studentName", s.roll_no AS "studentRollNo",
                        s.block AS "studentBlock", s.room AS "studentRoom",
                        v.relation, v.purpose, v.time_in AS "timeIn", v.time_out AS "timeOut"
                 FROM visitors v
                 JOIN students s ON v.student_id = s.id`;
    const params = [];
    if (assignedBlock) {
      params.push(assignedBlock);
      query += ` WHERE s.block = $1`;
    }
    query += ` ORDER BY v.time_in DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get visitors error:', err);
    res.status(500).json({ error: 'Failed to fetch visitor logs' });
  }
});

app.post('/api/visitors', authenticateToken, async (req, res) => {
  try {
    const { visitorName, visitorPhone, studentId, relation, purpose } = req.body;
    if (!visitorName || !visitorPhone || !studentId) {
      return res.status(400).json({ error: 'Visitor name, phone, and resident selection are required' });
    }

    const id = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const result = await pool.query(
      `INSERT INTO visitors (id, visitor_name, visitor_phone, student_id, relation, purpose)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, visitor_name AS "visitorName", visitor_phone AS "visitorPhone", student_id AS "studentId", relation, purpose, time_in AS "timeIn", time_out AS "timeOut"`,
      [id, visitorName.trim(), visitorPhone.trim(), studentId, relation || 'Parent', purpose || '']
    );

    // Populate student details
    const stuRes = await pool.query('SELECT name, roll_no AS "rollNo", block, room FROM students WHERE id = $1', [studentId]);
    const vis = result.rows[0];
    if (stuRes.rows.length > 0) {
      vis.studentName = stuRes.rows[0].name;
      vis.studentRollNo = stuRes.rows[0].rollNo;
      vis.studentBlock = stuRes.rows[0].block;
      vis.studentRoom = stuRes.rows[0].room;
    }

    await logAudit(req, 'LOG_VISITOR_ENTRY', `Checked in visitor ${visitorName} for student ${vis.studentName || studentId}`);

    res.status(201).json(vis);
  } catch (err) {
    console.error('Create visitor error:', err);
    res.status(500).json({ error: 'Failed to log visitor entry' });
  }
});

app.patch('/api/visitors/:id/out', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const timeOut = new Date().toISOString();
    const result = await pool.query(
      `UPDATE visitors SET time_out = $1 WHERE id = $2 RETURNING id, time_out AS "timeOut"`,
      [timeOut, id]
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Visitor record not found' });

    await logAudit(req, 'LOG_VISITOR_EXIT', `Checked out visitor record ID: ${id}`);

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Visitor checkout error:', err);
    res.status(500).json({ error: 'Failed to check out visitor' });
  }
});

// --------------------------------------------------------------------------
// Overdue Gate Returns Route
// --------------------------------------------------------------------------

app.get('/api/gate-logs/overdue', authenticateToken, async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    // Find latest gate log per student where type is OUT and expected_return is set
    let query = `
      WITH LatestLogs AS (
        SELECT DISTINCT ON (g.student_id)
          g.id, g.student_id AS "studentId", g.type, g.reason, g.destination,
          g.expected_return AS "expectedReturn", g.time,
          s.name AS "studentName", s.roll_no AS "studentRollNo", s.block AS "studentBlock",
          s.room AS "studentRoom", s.phone AS "studentPhone", s.guardian_phone AS "guardianPhone"
        FROM gate_logs g
        JOIN students s ON g.student_id = s.id
        ${assignedBlock ? 'WHERE s.block = $1' : ''}
        ORDER BY g.student_id, g.time DESC
      )
      SELECT * FROM LatestLogs
      WHERE type = 'OUT' AND "expectedReturn" != '' AND "expectedReturn" IS NOT NULL
      ORDER BY time ASC`;

    const params = assignedBlock ? [assignedBlock] : [];
    const result = await pool.query(query, params);

    // Filter by whether expectedReturn date/time is past
    const now = new Date();
    const overdue = result.rows.filter((log) => {
      if (!log.expectedReturn) return false;
      const expDate = new Date(log.expectedReturn);
      return !isNaN(expDate.getTime()) && expDate < now;
    });

    res.json(overdue);
  } catch (err) {
    console.error('Get overdue gate logs error:', err);
    res.status(500).json({ error: 'Failed to fetch overdue return logs' });
  }
});

// --------------------------------------------------------------------------
// Staff Review Routes for Student Booking & Leave Requests (RBAC)
// --------------------------------------------------------------------------

app.get('/api/booking-requests', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager', 'warden']), async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    const params = [];
    let where = '';
    if (assignedBlock) {
      params.push(assignedBlock);
      where = 'WHERE b.name = $1';
    }

    const result = await pool.query(
      `SELECT br.id, br.status, br.request_note AS "requestNote", br.decision_note AS "decisionNote",
              br.requested_at AS "requestedAt", br.decided_at AS "decidedAt", br.decided_by AS "decidedBy",
              s.id AS "studentId", s.name AS "studentName", s.roll_no AS "studentRollNo",
              b.name AS "blockName", r.room_number AS "roomNumber", r.floor, bd.bed_number AS "bedNumber"
       FROM booking_requests br
       JOIN students s ON s.id = br.student_id
       JOIN blocks b ON b.id = br.block_id
       JOIN rooms r ON r.id = br.room_id
       JOIN beds bd ON bd.id = br.bed_id
       ${where}
       ORDER BY br.requested_at DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get booking requests error:', err);
    res.status(500).json({ error: 'Failed to fetch booking requests' });
  }
});

app.patch('/api/booking-requests/:id', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager', 'warden']), async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status, decisionNote } = req.body;
    const allowed = ['Approved', 'Rejected', 'Cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid booking status' });
    }

    await client.query('BEGIN');
    const bookingRes = await client.query(
      `SELECT br.*, b.name AS block_name, r.room_number, r.floor, bd.student_id AS bed_student_id
       FROM booking_requests br
       JOIN blocks b ON b.id = br.block_id
       JOIN rooms r ON r.id = br.room_id
       JOIN beds bd ON bd.id = br.bed_id
       WHERE br.id = $1
       FOR UPDATE`,
      [id]
    );
    if (bookingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking request not found' });
    }

    const booking = bookingRes.rows[0];
    const assignedBlock = await getAssignedBlock(req);
    if (assignedBlock && assignedBlock !== booking.block_name) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden: booking is outside your assigned block' });
    }

    if (status === 'Approved') {
      if (booking.bed_student_id && booking.bed_student_id !== booking.student_id) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'The requested bed is already occupied' });
      }
      await client.query('UPDATE beds SET student_id = NULL WHERE student_id = $1', [booking.student_id]);
      await client.query('UPDATE beds SET student_id = $1 WHERE id = $2', [booking.student_id, booking.bed_id]);
      await client.query(
        `UPDATE students SET block = $1, floor = $2, room = $3 WHERE id = $4`,
        [booking.block_name, booking.floor, booking.room_number, booking.student_id]
      );
    }

    const updateRes = await client.query(
      `UPDATE booking_requests
       SET status = $1, decision_note = $2, decided_at = NOW(), decided_by = $3
       WHERE id = $4
       RETURNING id, status, request_note AS "requestNote", decision_note AS "decisionNote",
                 requested_at AS "requestedAt", decided_at AS "decidedAt", decided_by AS "decidedBy"`,
      [status, decisionNote || '', req.user.name || req.user.email, id]
    );

    await client.query('COMMIT');
    await logAudit(req, 'REVIEW_BOOKING_REQUEST', `Set booking request ${id} to ${status}`);
    res.json(updateRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    console.error('Update booking request error:', err);
    res.status(500).json({ error: 'Failed to update booking request' });
  } finally {
    client.release();
  }
});

app.get('/api/leave-requests', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager', 'warden', 'receptionist', 'staff']), async (req, res) => {
  try {
    const assignedBlock = await getAssignedBlock(req);
    const params = [];
    let where = '';
    if (assignedBlock) {
      params.push(assignedBlock);
      where = 'WHERE s.block = $1';
    }

    const result = await pool.query(
      `SELECT lr.id, lr.request_type AS "requestType", lr.reason, lr.destination, lr.from_date AS "fromDate",
              lr.to_date AS "toDate", lr.expected_return AS "expectedReturn", lr.status,
              lr.staff_response AS "staffResponse", lr.created_at AS "createdAt", lr.updated_at AS "updatedAt",
              s.id AS "studentId", s.name AS "studentName", s.roll_no AS "studentRollNo", s.block AS "studentBlock",
              s.room AS "studentRoom", s.phone AS "studentPhone", s.guardian_phone AS "guardianPhone"
       FROM leave_requests lr
       JOIN students s ON s.id = lr.student_id
       ${where}
       ORDER BY lr.created_at DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get leave requests error:', err);
    res.status(500).json({ error: 'Failed to fetch leave requests' });
  }
});

app.patch('/api/leave-requests/:id', authenticateToken, requireRoles(['super_admin', 'admin', 'hostel_manager', 'warden', 'receptionist', 'staff']), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, staffResponse } = req.body;
    const allowed = ['Approved', 'Rejected', 'Checked Out', 'Returned', 'Cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid leave request status' });
    }

    const leaveRes = await pool.query(
      `SELECT lr.*, s.name, s.block
       FROM leave_requests lr
       JOIN students s ON s.id = lr.student_id
       WHERE lr.id = $1`,
      [id]
    );
    if (leaveRes.rows.length === 0) return res.status(404).json({ error: 'Leave request not found' });

    const leave = leaveRes.rows[0];
    const assignedBlock = await getAssignedBlock(req);
    if (assignedBlock && assignedBlock !== leave.block) {
      return res.status(403).json({ error: 'Forbidden: leave request is outside your assigned block' });
    }

    const result = await pool.query(
      `UPDATE leave_requests
       SET status = $1, staff_response = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, request_type AS "requestType", reason, destination, from_date AS "fromDate",
                 to_date AS "toDate", expected_return AS "expectedReturn", status,
                 staff_response AS "staffResponse", created_at AS "createdAt", updated_at AS "updatedAt"`,
      [status, staffResponse || '', id]
    );

    if (status === 'Checked Out' || status === 'Returned') {
      const gateId = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      await pool.query(
        `INSERT INTO gate_logs (id, student_id, type, reason, destination, expected_return, time)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          gateId,
          leave.student_id,
          status === 'Returned' ? 'IN' : 'OUT',
          leave.reason || leave.request_type,
          leave.destination || '',
          leave.expected_return || leave.to_date || '',
          new Date().toISOString(),
        ]
      );
    }

    await logAudit(req, 'REVIEW_LEAVE_REQUEST', `Set leave request ${id} for ${leave.name} to ${status}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update leave request error:', err);
    res.status(500).json({ error: 'Failed to update leave request' });
  }
});

// --------------------------------------------------------------------------
// Login Activity Logs Route (super_admin & admin)
// --------------------------------------------------------------------------

app.get('/api/login-logs', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const { search, status, from, to, limit = 500 } = req.query;
    const params = [];
    const conditions = [];

    if (search) {
      params.push(`%${search}%`);
      const p = params.length;
      conditions.push(`(email ILIKE $${p} OR user_name ILIKE $${p} OR ip_address ILIKE $${p} OR device_info ILIKE $${p} OR failure_reason ILIKE $${p})`);
    }
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (from) {
      params.push(from);
      conditions.push(`created_at >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      conditions.push(`created_at <= $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Math.min(parseInt(limit) || 500, 1000));

    const result = await pool.query(
      `SELECT id, email, user_name AS "userName", status, ip_address AS "ipAddress", user_agent AS "userAgent", device_info AS "deviceInfo", failure_reason AS "failureReason", created_at AS "createdAt"
       FROM login_logs
       ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get login logs error:', err);
    res.status(500).json({ error: 'Failed to fetch login logs' });
  }
});

// --------------------------------------------------------------------------
// Audit Logs Route (super_admin & admin)
// --------------------------------------------------------------------------

app.get('/api/audit-logs', authenticateToken, requireRoles(['super_admin', 'admin']), async (req, res) => {
  try {
    const { search, action, actor, from, to, limit = 500 } = req.query;
    const params = [];
    const conditions = [];

    if (search) {
      params.push(`%${search}%`);
      const p = params.length;
      conditions.push(`(actor_email ILIKE $${p} OR actor_name ILIKE $${p} OR details ILIKE $${p} OR action ILIKE $${p})`);
    }
    if (action) {
      params.push(action);
      conditions.push(`action = $${params.length}`);
    }
    if (actor) {
      params.push(`%${actor}%`);
      conditions.push(`(actor_email ILIKE $${params.length} OR actor_name ILIKE $${params.length})`);
    }
    if (from) {
      params.push(from);
      conditions.push(`created_at >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      conditions.push(`created_at <= $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Math.min(parseInt(limit) || 500, 1000));

    const result = await pool.query(
      `SELECT id, actor_email AS "actorEmail", actor_name AS "actorName", action, details, ip_address AS "ipAddress", user_agent AS "userAgent", created_at AS "createdAt"
       FROM audit_logs
       ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get audit logs error:', err);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// Start Server
async function start() {
  try {
    if (process.env.NODE_ENV === 'production' && JWT_SECRET === DEFAULT_JWT_SECRET) {
      throw new Error('JWT_SECRET must be set to a strong, unique value in production.');
    }

    await waitForDb(15, 3000);
    await seedDatabase();

    const indexFile = path.join(FRONTEND_DIST_DIR, 'index.html');
    if (fs.existsSync(indexFile)) {
      app.use(express.static(FRONTEND_DIST_DIR, { index: false, maxAge: '1y', immutable: true }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || path.extname(req.path)) return next();
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return res.sendFile(indexFile);
      });
      console.log(`Serving frontend assets from ${FRONTEND_DIST_DIR}`);
    } else {
      console.warn(`Frontend assets not found at ${FRONTEND_DIST_DIR}; API-only mode enabled.`);
    }

    const server = app.listen(PORT, '::', () => {
      console.log(`Hostel Registry is listening on port ${PORT}`);
    });

    const shutdown = (signal) => {
      console.log(`${signal} received. Closing server and database connections...`);
      server.close(async (error) => {
        await pool.end().catch(() => undefined);
        process.exit(error ? 1 : 0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };

    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
