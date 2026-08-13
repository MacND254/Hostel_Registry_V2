const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('hostel_registry_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function getStudentAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('hostel_resident_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem('hostel_registry_token');
    localStorage.removeItem('hostel_registry_user');
    window.location.reload();
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(errData.error || `HTTP error! Status: ${response.status}`);
  }

  return response.json();
}

async function studentRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...getStudentAuthHeader(),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem('hostel_resident_token');
    throw new Error('Resident session expired. Please sign in again.');
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(errData.error || `HTTP error! Status: ${response.status}`);
  }

  return response.json();
}

export interface Student {
  id: string;
  studentId?: string;
  rollNo: string;
  name: string;
  gender?: string;
  block: string;
  floor: string;
  room: string;
  phone: string;
  guardianPhone: string;
  email?: string;
}

export interface GateLog {
  id: string;
  studentId: string;
  type: 'IN' | 'OUT';
  reason?: string;
  destination?: string;
  expectedReturn?: string;
  time: string;
}

export interface RollCallSession {
  id: string;
  block: string;
  date: string;
  takenAt: string;
  records: Record<string, 'Present' | 'Absent' | 'On Leave'>;
}

export interface Complaint {
  id: string;
  studentId: string;
  category: string;
  priority: 'Normal' | 'High';
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  response?: string;
  createdAt: string;
}

export type UserRole = 'super_admin' | 'admin' | 'hostel_manager' | 'receptionist' | 'warden' | 'staff';
export type ModuleId = 'dashboard' | 'blocks' | 'students' | 'gate' | 'rollcall' | 'complaints' | 'announcements' | 'visitors' | 'audit' | 'users' | 'fines' | 'reports' | 'overdue_gate';

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  assignedBlock?: string;
  permissions?: ModuleId[];
  createdAt?: string;
}

export type RolePermissionsMap = Record<UserRole, ModuleId[]>;

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: 'General' | 'Maintenance' | 'Event' | 'Urgent';
  targetBlock: string;
  authorName: string;
  createdAt: string;
}

export interface Visitor {
  id: string;
  visitorName: string;
  visitorPhone: string;
  studentId: string;
  studentName?: string;
  studentRollNo?: string;
  studentBlock?: string;
  studentRoom?: string;
  relation: string;
  purpose: string;
  timeIn: string;
  timeOut: string | null;
}

export interface OverdueGateLog {
  id: string;
  studentId: string;
  studentName: string;
  studentRollNo: string;
  studentBlock: string;
  studentRoom: string;
  studentPhone: string;
  guardianPhone: string;
  type: 'OUT';
  reason: string;
  destination: string;
  expectedReturn: string;
  time: string;
}

export interface LoginLog {
  id: number;
  email: string;
  userName: string;
  status: 'SUCCESS' | 'FAILED' | 'LOCKED_OUT';
  ipAddress: string;
  userAgent: string;
  deviceInfo: string;
  failureReason: string;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actorEmail: string;
  actorName: string;
  action: string;
  details: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface Bed {
  id: string;
  bedNumber: string;
  studentId: string | null;
  studentName?: string;
  studentRollNo?: string;
  studentPhone?: string;
}

export interface Room {
  id: string;
  roomNumber: string;
  floor: string;
  capacity: number;
  beds?: Bed[];
}

export interface HostelBlock {
  id: string;
  name: string;
  managerName: string;
  managerEmail: string;
  gender: 'Boys' | 'Girls' | 'Co-Ed';
  totalFloors: number;
  description: string;
  totalRooms?: number;
  occupiedRooms?: number;
  vacantRooms?: number;
  totalBeds?: number;
  occupiedBeds?: number;
  vacantBeds?: number;
  createdAt?: string;
  rooms?: Room[];
}

export interface StudentLoginResponse {
  token: string;
  student: Student;
  permissions: string[];
}

export interface BookingBedOption {
  id: string;
  bedNumber: string;
  available: boolean;
  isMine: boolean;
}

export interface BookingRoomOption {
  id: string;
  roomNumber: string;
  floor: string;
  capacity: number;
  beds: BookingBedOption[];
  availableBeds: number;
  occupiedBeds: number;
}

export interface BookingBlockOption {
  id: string;
  name: string;
  managerName: string;
  managerEmail: string;
  gender: 'Boys' | 'Girls' | 'Co-Ed';
  totalFloors: number;
  description: string;
  rooms: BookingRoomOption[];
  totalRooms: number;
  totalBeds: number;
  availableBeds: number;
}

export interface BookingOptions {
  currentBed: {
    bedId: string;
    bedNumber: string;
    roomId: string;
    roomNumber: string;
    floor: string;
    blockId: string;
    blockName: string;
  } | null;
  blocks: BookingBlockOption[];
}

export interface BookingRequest {
  id: string;
  studentId?: string;
  studentName?: string;
  studentRollNo?: string;
  studentBlock?: string;
  studentRoom?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  requestNote: string;
  decisionNote: string;
  requestedAt: string;
  decidedAt: string;
  decidedBy: string;
  blockName: string;
  roomNumber: string;
  floor: string;
  bedNumber: string;
}

export interface LeaveRequest {
  id: string;
  studentId?: string;
  studentName?: string;
  studentRollNo?: string;
  studentBlock?: string;
  studentRoom?: string;
  studentPhone?: string;
  guardianPhone?: string;
  requestType: 'Leave' | 'Checkout';
  reason: string;
  destination: string;
  fromDate: string;
  toDate: string;
  expectedReturn: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Checked Out' | 'Returned' | 'Cancelled';
  staffResponse: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationSyncSummary {
  imported: number;
  updated: number;
  skipped: number;
  accountsCreated: number;
  skippedRows: Array<{ rollNo: string; reason: string }>;
}

export interface AdminDesktopDownloadInfo {
  available: boolean;
  filename: string;
  size: number;
  updatedAt: string | null;
}

export interface CaptchaConfig {
  provider: 'turnstile' | 'challenge';
  siteKey: string | null;
  required: boolean;
}

export interface CaptchaPayload {
  captchaToken: string;
  captchaAnswer?: string;
}

export interface PasswordRequirements {
  minLength: number;
  maxLength: number;
  rules: string[];
}

export const api = {
  // Auth
  getCaptchaConfig: async () => request<CaptchaConfig>('/auth/captcha-config'),
  getCaptchaChallenge: async () => request<{ captchaToken: string; question: string }>('/auth/captcha'),
  getPasswordRequirements: async () => request<PasswordRequirements>('/auth/password-requirements'),
  login: async (email: string, password: string, captcha?: CaptchaPayload | null) => {
    return request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, ...(captcha || {}) }),
    });
  },

  logout: async () => {
    try {
      await request<{ success: boolean }>('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    }
  },
  getMe: async () => {
    return request<{ user: User }>('/auth/me');
  },
  getAdminDesktopInfo: async () =>
    request<AdminDesktopDownloadInfo>('/admin-desktop/info'),
  getAdminDesktopDownloadUrl: () => `${API_BASE}/admin-desktop/download`,
  updateProfile: async (name: string, email: string) => {
    return request<{ token: string; user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, email }),
    });
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    return request<{ success: boolean; message: string }>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  // Resident Account Auth & Self-Service
  loginStudent: async (identifier: string, password: string, captcha?: CaptchaPayload | null) =>
    request<StudentLoginResponse>('/student/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, ...(captcha || {}) }),
    }),
  getStudentMe: async () =>
    studentRequest<{ student: Student; permissions: string[] }>('/student/me'),
  getStudentBookingOptions: async () =>
    studentRequest<BookingOptions>('/student/booking-options'),
  getStudentBookings: async () =>
    studentRequest<BookingRequest[]>('/student/bookings'),
  createStudentBooking: async (booking: { bedId: string; requestNote?: string }) =>
    studentRequest<BookingRequest>('/student/bookings', {
      method: 'POST',
      body: JSON.stringify(booking),
    }),
  getStudentLeaveRequests: async () =>
    studentRequest<LeaveRequest[]>('/student/leave-requests'),
  createStudentLeaveRequest: async (leave: {
    requestType: 'Leave' | 'Checkout';
    reason: string;
    destination: string;
    fromDate?: string;
    toDate?: string;
    expectedReturn?: string;
  }) =>
    studentRequest<LeaveRequest>('/student/leave-requests', {
      method: 'POST',
      body: JSON.stringify(leave),
    }),
  getStudentGateLogs: async () =>
    studentRequest<GateLog[]>('/student/gate-logs'),
  getStudentComplaints: async () =>
    studentRequest<Complaint[]>('/student/complaints'),
  createStudentComplaint: async (complaint: { category: string; priority: string; description: string }) =>
    studentRequest<Complaint>('/student/complaints', {
      method: 'POST',
      body: JSON.stringify(complaint),
    }),
  getStudentAnnouncements: async () =>
    studentRequest<Announcement[]>('/student/announcements'),
  getBookingRequests: async () => request<BookingRequest[]>('/booking-requests'),
  updateBookingRequest: async (id: string, update: { status: string; decisionNote?: string }) =>
    request<BookingRequest>(`/booking-requests/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),
  getLeaveRequests: async () => request<LeaveRequest[]>('/leave-requests'),
  updateLeaveRequest: async (id: string, update: { status: string; staffResponse?: string }) =>
    request<LeaveRequest>(`/leave-requests/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),

  // Users Management (RBAC)
  getUsers: async () => request<User[]>('/users'),
  createUser: async (user: { email: string; name: string; role: string; password?: string }) =>
    request<User>('/users', { method: 'POST', body: JSON.stringify(user) }),
  updateUser: async (id: number, user: { email: string; name: string; role: string; password?: string }) =>
    request<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(user) }),
  deleteUser: async (id: number) =>
    request<{ success: boolean }>(`/users/${id}`, { method: 'DELETE' }),

  // RBAC Permissions Matrix
  getPermissions: async () => request<RolePermissionsMap>('/permissions'),
  updateRolePermissions: async (role: UserRole, permissions: ModuleId[]) =>
    request<{ role: string; permissions: ModuleId[] }>(`/permissions/${role}`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    }),

  // Hostel Blocks & Room/Bed Management
  getBlocks: async () => request<HostelBlock[]>('/blocks'),
  getBlockDetails: async (id: string) => request<HostelBlock>(`/blocks/${id}`),
  createBlock: async (block: Omit<HostelBlock, 'id'>) =>
    request<HostelBlock>('/blocks', { method: 'POST', body: JSON.stringify(block) }),
  updateBlock: async (id: string, block: Partial<HostelBlock>) =>
    request<HostelBlock>(`/blocks/${id}`, { method: 'PUT', body: JSON.stringify(block) }),
  deleteBlock: async (id: string) =>
    request<{ success: boolean }>(`/blocks/${id}`, { method: 'DELETE' }),
  addRoom: async (blockId: string, room: { roomNumber: string; floor: string; capacity?: number }) =>
    request<Room>(`/blocks/${blockId}/rooms`, { method: 'POST', body: JSON.stringify(room) }),
  assignBed: async (bedId: string, studentId: string | null) =>
    request<Bed>(`/beds/${bedId}/assign`, { method: 'PUT', body: JSON.stringify({ studentId }) }),

  // Residents
  getStudents: async () => request<Student[]>('/students'),
  syncStudentRegistration: async (options?: { createAccounts?: boolean }) =>
    request<RegistrationSyncSummary>('/students/sync-registration', {
      method: 'POST',
      body: JSON.stringify(options || {}),
    }),
  createStudent: async (student: Omit<Student, 'id'>) =>
    request<Student>('/students', { method: 'POST', body: JSON.stringify(student) }),
  updateStudent: async (id: string, student: Partial<Student>) =>
    request<Student>(`/students/${id}`, { method: 'PUT', body: JSON.stringify(student) }),
  deleteStudent: async (id: string) =>
    request<{ success: boolean }>(`/students/${id}`, { method: 'DELETE' }),

  // Gate Logs
  getGateLogs: async () => request<GateLog[]>('/gate-logs'),
  createGateLog: async (log: Omit<GateLog, 'id' | 'time'>) =>
    request<GateLog>('/gate-logs', { method: 'POST', body: JSON.stringify(log) }),

  // Roll Calls
  getRollCalls: async () => request<RollCallSession[]>('/rollcalls'),
  createRollCall: async (rollcall: { block: string; date?: string; records: Record<string, string> }) =>
    request<RollCallSession>('/rollcalls', { method: 'POST', body: JSON.stringify(rollcall) }),

  // Complaints
  getComplaints: async () => request<Complaint[]>('/complaints'),
  createComplaint: async (complaint: { studentId: string; category: string; priority: string; description: string }) =>
    request<Complaint>('/complaints', { method: 'POST', body: JSON.stringify(complaint) }),
  updateComplaint: async (id: string, update: { status?: string; response?: string }) =>
    request<Complaint>(`/complaints/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),

  // Announcements & Noticeboard
  getAnnouncements: async () => request<Announcement[]>('/announcements'),
  createAnnouncement: async (ann: { title: string; content: string; category?: string; targetBlock?: string }) =>
    request<Announcement>('/announcements', { method: 'POST', body: JSON.stringify(ann) }),
  deleteAnnouncement: async (id: string) =>
    request<{ success: boolean }>(`/announcements/${id}`, { method: 'DELETE' }),

  // Visitors Logbook
  getVisitors: async () => request<Visitor[]>('/visitors'),
  createVisitor: async (vis: { visitorName: string; visitorPhone: string; studentId: string; relation?: string; purpose?: string }) =>
    request<Visitor>('/visitors', { method: 'POST', body: JSON.stringify(vis) }),
  checkoutVisitor: async (id: string) =>
    request<Visitor>(`/visitors/${id}/out`, { method: 'PATCH' }),

  // Overdue Gate Returns
  getOverdueGateLogs: async () => request<OverdueGateLog[]>('/gate-logs/overdue'),

  // Login Logs & Audit Logs
  getLoginLogs: async (filters?: { search?: string; status?: string; from?: string; to?: string }) => {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.from) params.set('from', filters.from);
    if (filters?.to) params.set('to', filters.to);
    const qs = params.toString();
    return request<LoginLog[]>(`/login-logs${qs ? `?${qs}` : ''}`);
  },
  getAuditLogs: async (filters?: { search?: string; action?: string; actor?: string; from?: string; to?: string }) => {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.action) params.set('action', filters.action);
    if (filters?.actor) params.set('actor', filters.actor);
    if (filters?.from) params.set('from', filters.from);
    if (filters?.to) params.set('to', filters.to);
    const qs = params.toString();
    return request<AuditLog[]>(`/audit-logs${qs ? `?${qs}` : ''}`);
  },
};

/** Utility function to trigger a browser CSV file download */
export function exportToCSV(filename: string, rows: Record<string, any>[], headers?: { key: string; label: string }[]) {
  if (!rows || rows.length === 0) return;
  
  const keys = headers ? headers.map(h => h.key) : Object.keys(rows[0]);
  const headerRow = headers ? headers.map(h => `"${h.label.replace(/"/g, '""')}"`).join(',') : keys.map(k => `"${k}"`).join(',');
  
  const csvLines = [headerRow];
  
  for (const row of rows) {
    const values = keys.map(key => {
      const val = row[key] !== undefined && row[key] !== null ? String(row[key]) : '';
      return `"${val.replace(/"/g, '""')}"`;
    });
    csvLines.push(values.join(','));
  }
  
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
