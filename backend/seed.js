import bcrypt from 'bcryptjs';
import { pool, initDb } from './db.js';

const SAMPLE_STUDENTS = [
  ["CS22B011", "Arjun Mehta", "A Block", "1st Floor", "104", "9820011234", "Male"],
  ["CS22B045", "Divya Raghunathan", "A Block", "1st Floor", "106", "9820011245", "Female"],
  ["EC21B019", "Farhan Sheikh", "A Block", "2nd Floor", "212", "9820011256", "Male"],
  ["EC21B028", "Neha Kulkarni", "B Block", "Ground", "003", "9820011267", "Female"],
  ["ME20B003", "Rohit Bansal", "B Block", "1st Floor", "115", "9820011278", "Male"],
  ["ME20B031", "Sara Thomas", "B Block", "2nd Floor", "220", "9820011289", "Female"],
  ["CE21B008", "Ibrahim Qureshi", "C Block", "Ground", "005", "9820011290", "Male"],
  ["CE21B040", "Priya Nair", "C Block", "1st Floor", "118", "9820011301", "Female"],
  ["IT22B014", "Karan Oberoi", "C Block", "3rd Floor", "310", "9820011312", "Male"],
  ["IT22B052", "Ananya Iyer", "D Block", "Ground", "008", "9820011323", "Female"],
  ["CS21B006", "Vikram Suri", "D Block", "1st Floor", "121", "9820011334", "Male"],
  ["CS21B037", "Meera Pillai", "D Block", "2nd Floor", "225", "9820011345", "Female"],
];

const INITIAL_ROLES_USERS = [
  { email: 'admin@hostel.com',          name: 'Super Admin',            role: 'super_admin',    pass: 'admin123',   assignedBlock: '' },
  { email: 'admin.hostel@hostel.com',   name: 'Hostel Admin',           role: 'admin',          pass: 'admin123',   assignedBlock: '' },
  { email: 'manager.ablock@hostel.com', name: 'Manager A Block',       role: 'hostel_manager', pass: 'manager123', assignedBlock: 'A Block' },
  { email: 'manager.bblock@hostel.com', name: 'Manager B Block',       role: 'hostel_manager', pass: 'manager123', assignedBlock: 'B Block' },
  { email: 'manager.cblock@hostel.com', name: 'Manager C Block',       role: 'hostel_manager', pass: 'manager123', assignedBlock: 'C Block' },
  { email: 'manager.dblock@hostel.com', name: 'Manager D Block',       role: 'hostel_manager', pass: 'manager123', assignedBlock: 'D Block' },
  { email: 'receptionist@hostel.com',   name: 'Front Desk Receptionist',role: 'receptionist',   pass: 'recept123',  assignedBlock: '' },
  { email: 'warden@hostel.com',         name: 'Warden Officer',         role: 'warden',         pass: 'warden123',  assignedBlock: '' },
  { email: 'staff@hostel.com',          name: 'Gate Staff',             role: 'staff',          pass: 'staff123',   assignedBlock: '' },
];

const INITIAL_BLOCKS = [
  { name: 'A Block', manager: 'Manager A Block', email: 'manager.ablock@hostel.com', gender: 'Boys',  totalFloors: 4, desc: 'Primary Engineering Boys Wing' },
  { name: 'B Block', manager: 'Manager B Block', email: 'manager.bblock@hostel.com', gender: 'Girls', totalFloors: 4, desc: 'Girls Senior & Postgraduate Block' },
  { name: 'C Block', manager: 'Manager C Block', email: 'manager.cblock@hostel.com', gender: 'Co-Ed', totalFloors: 4, desc: 'Research & International Scholars' },
  { name: 'D Block', manager: 'Manager D Block', email: 'manager.dblock@hostel.com', gender: 'Boys',  totalFloors: 4, desc: 'Junior Undergraduate Boys Block' },
];

export async function seedDatabase() {
  await initDb();

  // 1. Seed Role Accounts
  for (const u of INITIAL_ROLES_USERS) {
    const hash = await bcrypt.hash(u.pass, 10);
    const existing = await pool.query('SELECT * FROM admins WHERE email = $1', [u.email]);
    if (existing.rows.length === 0) {
      await pool.query(
        'INSERT INTO admins (email, password_hash, name, role, assigned_block) VALUES ($1, $2, $3, $4, $5)',
        [u.email, hash, u.name, u.role, u.assignedBlock || '']
      );
      console.log(`Seeded user: ${u.email} (${u.role})`);
    } else {
      await pool.query(
        'UPDATE admins SET role = $1, name = $2, assigned_block = $3 WHERE email = $4',
        [u.role, u.name, u.assignedBlock || '', u.email]
      );
    }
  }

  // 2. Seed initial residents if table is empty
  const studentCountRes = await pool.query('SELECT COUNT(*) FROM students');
  if (parseInt(studentCountRes.rows[0].count) === 0) {
    for (let i = 0; i < SAMPLE_STUDENTS.length; i++) {
      const [rollNo, name, block, floor, room, phone, gender] = SAMPLE_STUDENTS[i];
      const id = `stu_${Date.now().toString(36)}_${i}`;
      const guardianPhone = "98" + Math.floor(10000000 + Math.random() * 89999999);

      await pool.query(
        `INSERT INTO students (id, student_id, roll_no, name, gender, block, floor, room, phone, guardian_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [id, rollNo, rollNo, name, gender || 'Male', block, floor, room, phone, guardianPhone]
      );
    }
    console.log(`Seeded ${SAMPLE_STUDENTS.length} sample residents.`);
  }

  // 3. Seed Blocks, Rooms, & Beds Inventory
  for (const b of INITIAL_BLOCKS) {
    const blockId = `block_${b.name.replace(/\s+/g, '_').toLowerCase()}`;
    await pool.query(
      `INSERT INTO blocks (id, name, manager_name, manager_email, gender, total_floors, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (name) DO UPDATE
       SET manager_name = EXCLUDED.manager_name,
           manager_email = EXCLUDED.manager_email,
           gender = EXCLUDED.gender,
           total_floors = EXCLUDED.total_floors,
           description = EXCLUDED.description`,
      [blockId, b.name, b.manager, b.email, b.gender, b.totalFloors, b.desc]
    );

    // Sync rooms & beds based on residents assigned to this block
    const blockStudents = await pool.query('SELECT * FROM students WHERE block = $1 ORDER BY room ASC', [b.name]);
    
    for (const stu of blockStudents.rows) {
      const roomId = `room_${blockId}_${stu.room}`;
      await pool.query(
        `INSERT INTO rooms (id, block_id, room_number, floor, capacity)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (block_id, room_number) DO NOTHING`,
        [roomId, blockId, stu.room, stu.floor, 2]
      );

      // Create Bed-A (occupied by resident) & Bed-B (vacant)
      const bedAId = `bed_${roomId}_A`;
      const bedBId = `bed_${roomId}_B`;

      await pool.query(
        `INSERT INTO beds (id, room_id, bed_number, student_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (room_id, bed_number) DO UPDATE SET student_id = EXCLUDED.student_id`,
        [bedAId, roomId, 'Bed-A', stu.id]
      );

      await pool.query(
        `INSERT INTO beds (id, room_id, bed_number, student_id)
         VALUES ($1, $2, $3, NULL)
         ON CONFLICT (room_id, bed_number) DO NOTHING`,
        [bedBId, roomId, 'Bed-B']
      );
    }
  }
  console.log('Seeded blocks, rooms, and beds inventory.');

  // 4. Seed resident portal accounts for existing residents
  const allStudentsRes = await pool.query('SELECT id, roll_no, name FROM students ORDER BY roll_no ASC');
  for (const stu of allStudentsRes.rows) {
    const email = `${String(stu.roll_no).toLowerCase()}@student.hostel.local`;
    const existingAccount = await pool.query('SELECT id FROM student_accounts WHERE student_id = $1', [stu.id]);
    if (existingAccount.rows.length === 0) {
      const hash = await bcrypt.hash('student123', 10);
      await pool.query(
        `INSERT INTO student_accounts (student_id, email, password_hash, status)
         VALUES ($1, $2, $3, 'active')
         ON CONFLICT (student_id) DO NOTHING`,
        [stu.id, email, hash]
      );
    }
  }
  console.log(`Seeded resident portal accounts for ${allStudentsRes.rows.length} resident(s).`);

  // 5. Seed Default Role Permissions Matrix
  const DEFAULT_PERMISSIONS = {
    super_admin:    ['dashboard', 'blocks', 'students', 'gate', 'overdue_gate', 'rollcall', 'complaints', 'announcements', 'visitors', 'fines', 'reports', 'audit', 'users'],
    admin:          ['dashboard', 'blocks', 'students', 'gate', 'overdue_gate', 'rollcall', 'complaints', 'announcements', 'visitors', 'fines', 'reports', 'audit'],
    hostel_manager: ['dashboard', 'blocks', 'students', 'gate', 'overdue_gate', 'rollcall', 'complaints', 'announcements', 'visitors', 'fines', 'reports'],
    receptionist:   ['dashboard', 'students', 'gate', 'overdue_gate', 'complaints', 'announcements', 'visitors', 'reports'],
    warden:         ['dashboard', 'students', 'gate', 'overdue_gate', 'rollcall', 'complaints', 'announcements', 'visitors', 'fines', 'reports'],
    staff:          ['dashboard', 'gate', 'visitors'],
    student:        ['student_dashboard', 'student_booking', 'student_leave', 'student_complaints', 'student_notices'],
  };

  for (const [role, perms] of Object.entries(DEFAULT_PERMISSIONS)) {
    await pool.query(
      `INSERT INTO role_permissions (role, permissions)
       VALUES ($1, $2)
       ON CONFLICT (role) DO UPDATE SET permissions = EXCLUDED.permissions`,
      [role, JSON.stringify(perms)]
    );
  }
  console.log('Seeded default RBAC permissions matrix.');

  // 6. Seed Initial Announcements
  const annCountRes = await pool.query('SELECT COUNT(*) FROM announcements');
  if (parseInt(annCountRes.rows[0].count) === 0) {
    await pool.query(
      `INSERT INTO announcements (id, title, content, category, target_block, author_name) VALUES
       ($1, $2, $3, $4, $5, $6),
       ($7, $8, $9, $10, $11, $12)`,
      [
        'ann_1', 'Scheduled Water Maintenance Notice', 'Water supply will be interrupted tomorrow from 10:00 AM to 2:00 PM for overhead tank cleaning.', 'Maintenance', 'All', 'Super Admin',
        'ann_2', 'Curfew & Gate Timings Reminder for A Block', 'All residents of A Block must return to the hostel premise by 10:00 PM sharp. Late returns require warden approval.', 'Urgent', 'A Block', 'Manager A Block'
      ]
    );
    console.log('Seeded initial announcements.');
  }

  // 7. Seed Sample Audit Log
  const auditCountRes = await pool.query('SELECT COUNT(*) FROM audit_logs');
  if (parseInt(auditCountRes.rows[0].count) === 0) {
    await pool.query(
      `INSERT INTO audit_logs (actor_email, actor_name, action, details, ip_address, user_agent) VALUES
       ($1, $2, $3, $4, $5, $6),
       ($7, $8, $9, $10, $11, $12)`,
      [
        'admin@hostel.com', 'Super Admin', 'SYSTEM_INITIALIZATION', 'Initialized Hostel Registry database & RBAC roles', '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0',
        'admin@hostel.com', 'Super Admin', 'CONFIG_UPDATE', 'Updated global role permissions matrix', '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0'
      ]
    );
    console.log('Seeded initial audit log entries.');
  }

  // 8. Seed Sample Login Logs
  const loginCountRes = await pool.query('SELECT COUNT(*) FROM login_logs');
  if (parseInt(loginCountRes.rows[0].count) === 0) {
    await pool.query(
      `INSERT INTO login_logs (email, user_name, status, ip_address, user_agent, device_info, failure_reason, created_at) VALUES
       ($1, $2, $3, $4, $5, $6, $7, NOW() - INTERVAL '2 hours'),
       ($8, $9, $10, $11, $12, $13, $14, NOW() - INTERVAL '1 hour'),
       ($15, $16, $17, $18, $19, $20, $21, NOW() - INTERVAL '15 minutes')`,
      [
        'admin@hostel.com', 'Super Admin', 'SUCCESS', '192.168.88.254', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0', 'Chrome on Windows', 'Logged in successfully',
        'warden@hostel.com', 'Warden Officer', 'SUCCESS', '192.168.88.101', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'Safari on macOS', 'Logged in successfully',
        'attempted_user@hostel.com', '', 'FAILED', '192.168.88.200', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148', 'Safari on iOS', 'Invalid email or password'
      ]
    );
    console.log('Seeded initial login log entries.');
  }
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .then(() => {
      console.log('Seeding process completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seeding failed:', err);
      process.exit(1);
    });
}
