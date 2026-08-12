import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;
const poolMax = Math.max(1, parseInt(process.env.DB_POOL_MAX || '10', 10) || 10);

export const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl:
          process.env.DATABASE_URL.includes('sslmode=disable') || process.env.DATABASE_URL.includes('railway.internal')
            ? false
            : { rejectUnauthorized: false },
        max: poolMax,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      }
    : {
        host: process.env.DB_HOST || 'db',
        port: parseInt(process.env.DB_PORT || '5432'),
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_NAME || 'hostel_registry',
        max: poolMax,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      }
);

export async function initDb() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  await pool.query(schemaSql);
  await pool.query("ALTER TABLE admins ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'warden'");

  // Ensure blocks, rooms, and beds tables exist for existing databases
  await pool.query(`
    CREATE TABLE IF NOT EXISTS blocks (
      id VARCHAR(100) PRIMARY KEY,
      name VARCHAR(100) UNIQUE NOT NULL,
      manager_name VARCHAR(255) DEFAULT 'Unassigned',
      manager_email VARCHAR(255) DEFAULT '',
      gender VARCHAR(50) DEFAULT 'Co-Ed',
      total_floors INT DEFAULT 4,
      description TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id VARCHAR(100) PRIMARY KEY,
      block_id VARCHAR(100) REFERENCES blocks(id) ON DELETE CASCADE,
      room_number VARCHAR(50) NOT NULL,
      floor VARCHAR(50) NOT NULL,
      capacity INT DEFAULT 2,
      UNIQUE(block_id, room_number)
    );

    CREATE TABLE IF NOT EXISTS beds (
      id VARCHAR(100) PRIMARY KEY,
      room_id VARCHAR(100) REFERENCES rooms(id) ON DELETE CASCADE,
      bed_number VARCHAR(20) NOT NULL,
      student_id VARCHAR(100) REFERENCES students(id) ON DELETE SET NULL,
      UNIQUE(room_id, bed_number)
    );

    CREATE TABLE IF NOT EXISTS student_accounts (
      id SERIAL PRIMARY KEY,
      student_id VARCHAR(100) UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      last_login_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS booking_requests (
      id VARCHAR(100) PRIMARY KEY,
      student_id VARCHAR(100) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      block_id VARCHAR(100) NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
      room_id VARCHAR(100) NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      bed_id VARCHAR(100) NOT NULL REFERENCES beds(id) ON DELETE CASCADE,
      status VARCHAR(20) NOT NULL DEFAULT 'Approved' CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
      request_note TEXT DEFAULT '',
      decision_note TEXT DEFAULT '',
      requested_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      decided_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      decided_by VARCHAR(255) DEFAULT 'System'
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id VARCHAR(100) PRIMARY KEY,
      student_id VARCHAR(100) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      request_type VARCHAR(20) NOT NULL DEFAULT 'Leave' CHECK (request_type IN ('Leave', 'Checkout')),
      reason TEXT NOT NULL,
      destination TEXT DEFAULT '',
      from_date VARCHAR(100) DEFAULT '',
      to_date VARCHAR(100) DEFAULT '',
      expected_return VARCHAR(100) DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Checked Out', 'Returned', 'Cancelled')),
      staff_response TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      id SERIAL PRIMARY KEY,
      role VARCHAR(50) UNIQUE NOT NULL,
      permissions JSONB NOT NULL DEFAULT '[]'
    );

    ALTER TABLE admins ADD COLUMN IF NOT EXISTS assigned_block VARCHAR(100) DEFAULT '';
    ALTER TABLE students ADD COLUMN IF NOT EXISTS gender VARCHAR(20) DEFAULT 'Male';
    ALTER TABLE students ADD COLUMN IF NOT EXISTS student_id VARCHAR(100) DEFAULT '';
    ALTER TABLE gate_logs ADD COLUMN IF NOT EXISTS expected_return VARCHAR(100) DEFAULT '';
    ALTER TABLE student_accounts ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';
    ALTER TABLE student_accounts ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;
    ALTER TABLE booking_requests ADD COLUMN IF NOT EXISTS request_note TEXT DEFAULT '';
    ALTER TABLE booking_requests ADD COLUMN IF NOT EXISTS decision_note TEXT DEFAULT '';
    ALTER TABLE booking_requests ADD COLUMN IF NOT EXISTS decided_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
    ALTER TABLE booking_requests ADD COLUMN IF NOT EXISTS decided_by VARCHAR(255) DEFAULT 'System';
    ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS staff_response TEXT DEFAULT '';
    ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

    CREATE TABLE IF NOT EXISTS announcements (
      id VARCHAR(100) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      category VARCHAR(50) NOT NULL DEFAULT 'General',
      target_block VARCHAR(100) NOT NULL DEFAULT 'All',
      author_name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS visitors (
      id VARCHAR(100) PRIMARY KEY,
      visitor_name VARCHAR(255) NOT NULL,
      visitor_phone VARCHAR(50) NOT NULL,
      student_id VARCHAR(100) REFERENCES students(id) ON DELETE CASCADE,
      relation VARCHAR(50) NOT NULL DEFAULT 'Parent',
      purpose TEXT DEFAULT '',
      time_in TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      time_out TIMESTAMP WITH TIME ZONE DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS login_logs (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      user_name VARCHAR(255) DEFAULT '',
      status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'LOCKED_OUT')),
      ip_address VARCHAR(100) DEFAULT '',
      user_agent TEXT DEFAULT '',
      device_info VARCHAR(255) DEFAULT '',
      failure_reason TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      actor_email VARCHAR(255) NOT NULL,
      actor_name VARCHAR(255) NOT NULL,
      action VARCHAR(100) NOT NULL,
      details TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS ip_address VARCHAR(100) DEFAULT '';
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS user_agent TEXT DEFAULT '';
  `);

  console.log('Database schema & migrations initialized successfully.');
}

// Retry db connection on startup
export async function waitForDb(retries = 10, delayMs = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      const client = await pool.connect();
      client.release();
      console.log('Database connected successfully.');
      return;
    } catch (err) {
      console.warn(`DB connection attempt ${i}/${retries} failed. Retrying in ${delayMs}ms…`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error('Failed to connect to the database after multiple retries.');
}
