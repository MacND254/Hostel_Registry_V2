-- Schema for Hostel Registry

CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'warden',
    assigned_block VARCHAR(100) DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS students (
    id VARCHAR(100) PRIMARY KEY,
    student_id VARCHAR(100) DEFAULT '',
    roll_no VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    gender VARCHAR(20) DEFAULT 'Male',
    block VARCHAR(50) NOT NULL,
    floor VARCHAR(50) NOT NULL,
    room VARCHAR(50) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    guardian_phone VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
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

CREATE TABLE IF NOT EXISTS gate_logs (
    id VARCHAR(100) PRIMARY KEY,
    student_id VARCHAR(100) REFERENCES students(id) ON DELETE CASCADE,
    type VARCHAR(10) NOT NULL CHECK (type IN ('IN', 'OUT')),
    reason TEXT DEFAULT '',
    destination TEXT DEFAULT '',
    expected_return VARCHAR(100) DEFAULT '',
    time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rollcalls (
    id VARCHAR(100) PRIMARY KEY,
    block VARCHAR(50) NOT NULL,
    date VARCHAR(20) NOT NULL,
    taken_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rollcall_records (
    id SERIAL PRIMARY KEY,
    rollcall_id VARCHAR(100) REFERENCES rollcalls(id) ON DELETE CASCADE,
    student_id VARCHAR(100) REFERENCES students(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('Present', 'Absent', 'On Leave'))
);

CREATE TABLE IF NOT EXISTS complaints (
    id VARCHAR(100) PRIMARY KEY,
    student_id VARCHAR(100) REFERENCES students(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'Normal',
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    response TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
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
    ip_address VARCHAR(100) DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
