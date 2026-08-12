import React, { useState, useEffect, useMemo } from 'react';
import {
  Student,
  GateLog,
  RollCallSession,
  Complaint,
  HostelBlock,
  Visitor,
  Announcement,
  AuditLog,
  api,
  exportToCSV,
} from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { SectionTitle, Card, BrassButton, Empty, BRASS_DIM, INK, LINE, fmtDateTime, fmtDate } from './UI';
import {
  FileBarChart,
  Users,
  LogOut,
  ClipboardList,
  MessageSquareWarning,
  UserCheck,
  Building2,
  Bell,
  ShieldCheck,
  Download,
  FileText,
  RefreshCw,
  Filter,
  BarChart3,
} from 'lucide-react';

interface ReportsProps {
  students: Student[];
  logs: GateLog[];
  rollcalls: RollCallSession[];
  complaints: Complaint[];
  statusByStudent: Record<string, GateLog>;
}

type ReportId =
  | 'residents'
  | 'occupancy'
  | 'gate'
  | 'rollcall'
  | 'complaints'
  | 'visitors'
  | 'blocks'
  | 'announcements'
  | 'audit';

const REPORT_TYPES: {
  id: ReportId;
  label: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  { id: 'residents', label: 'Resident Roster', desc: 'Full resident directory with gender, block, and contact details', icon: <Users size={18} /> },
  { id: 'occupancy', label: 'Occupancy Summary', desc: 'In/out status snapshot across all blocks', icon: <BarChart3 size={18} /> },
  { id: 'gate', label: 'Gate Movement Logs', desc: 'Check-in and check-out history with destinations', icon: <LogOut size={18} /> },
  { id: 'rollcall', label: 'Roll Call Attendance', desc: 'Historical attendance sessions by block', icon: <ClipboardList size={18} /> },
  { id: 'complaints', label: 'Complaints Register', desc: 'Resident complaints with status and warden responses', icon: <MessageSquareWarning size={18} /> },
  { id: 'visitors', label: 'Visitor Logbook', desc: 'Guest entries, hosts, and checkout times', icon: <UserCheck size={18} /> },
  { id: 'blocks', label: 'Blocks Inventory', desc: 'Room and bed occupancy by hostel block', icon: <Building2 size={18} /> },
  { id: 'announcements', label: 'Noticeboard Archive', desc: 'Published announcements and notices', icon: <Bell size={18} /> },
  { id: 'audit', label: 'System Audit Trail', desc: 'Administrative actions and security events', icon: <ShieldCheck size={18} /> },
];

const BLOCKS = ['All', 'A Block', 'B Block', 'C Block', 'D Block'];

export const ReportsModule: React.FC<ReportsProps> = ({
  students,
  logs,
  rollcalls,
  complaints,
  statusByStudent,
}) => {
  const [selectedReport, setSelectedReport] = useState<ReportId>('residents');
  const [blockFilter, setBlockFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [blocks, setBlocks] = useState<HostelBlock[]>([]);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingExtra, setLoadingExtra] = useState(false);

  const loadExtraData = async () => {
    setLoadingExtra(true);
    try {
      const [blocksRes, visitorsRes, announcementsRes, auditRes] = await Promise.all([
        api.getBlocks(),
        api.getVisitors(),
        api.getAnnouncements(),
        api.getAuditLogs(),
      ]);
      setBlocks(blocksRes);
      setVisitors(visitorsRes);
      setAnnouncements(announcementsRes);
      setAuditLogs(auditRes);
    } catch (err) {
      console.error('Failed to load report data:', err);
    } finally {
      setLoadingExtra(false);
    }
  };

  useEffect(() => {
    loadExtraData();
  }, []);

  const filteredStudents = useMemo(
    () => (blockFilter === 'All' ? students : students.filter((s) => s.block === blockFilter)),
    [students, blockFilter]
  );

  const inDateRange = (isoDate: string) => {
    if (!isoDate) return true;
    const d = new Date(isoDate).getTime();
    if (fromDate && d < new Date(fromDate).getTime()) return false;
    if (toDate && d > new Date(toDate + 'T23:59:59').getTime()) return false;
    return true;
  };

  const filteredLogs = useMemo(() => {
    let result = [...logs].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    if (blockFilter !== 'All') {
      const ids = new Set(filteredStudents.map((s) => s.id));
      result = result.filter((l) => ids.has(l.studentId));
    }
    return result.filter((l) => inDateRange(l.time));
  }, [logs, blockFilter, filteredStudents, fromDate, toDate]);

  const filteredComplaints = useMemo(() => {
    let result = [...complaints].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if (blockFilter !== 'All') {
      const ids = new Set(filteredStudents.map((s) => s.id));
      result = result.filter((c) => ids.has(c.studentId));
    }
    return result.filter((c) => inDateRange(c.createdAt));
  }, [complaints, blockFilter, filteredStudents, fromDate, toDate]);

  const filteredVisitors = useMemo(
    () =>
      [...visitors]
        .filter((v) => blockFilter === 'All' || v.studentBlock === blockFilter)
        .filter((v) => inDateRange(v.timeIn))
        .sort((a, b) => new Date(b.timeIn).getTime() - new Date(a.timeIn).getTime()),
    [visitors, blockFilter, fromDate, toDate]
  );

  const filteredAnnouncements = useMemo(
    () =>
      [...announcements]
        .filter((a) => blockFilter === 'All' || a.targetBlock === 'All' || a.targetBlock === blockFilter)
        .filter((a) => inDateRange(a.createdAt))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [announcements, blockFilter, fromDate, toDate]
  );

  const filteredAuditLogs = useMemo(
    () =>
      [...auditLogs]
        .filter((a) => inDateRange(a.createdAt))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [auditLogs, fromDate, toDate]
  );

  const getRowCount = (): number => {
    switch (selectedReport) {
      case 'residents':
      case 'occupancy':
        return filteredStudents.length;
      case 'gate':
        return filteredLogs.length;
      case 'rollcall':
        return rollcalls.reduce((n, rc) => n + Object.keys(rc.records).length, 0);
      case 'complaints':
        return filteredComplaints.length;
      case 'visitors':
        return filteredVisitors.length;
      case 'blocks':
        return blocks.length;
      case 'announcements':
        return filteredAnnouncements.length;
      case 'audit':
        return filteredAuditLogs.length;
      default:
        return 0;
    }
  };

  const activeMeta = REPORT_TYPES.find((r) => r.id === selectedReport)!;
  const recordCount = getRowCount();

  const exportResidentsCSV = () => {
    exportToCSV('Hostel_Resident_Roster', filteredStudents, [
      { key: 'rollNo', label: 'Roll No' },
      { key: 'name', label: 'Resident Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'block', label: 'Block' },
      { key: 'floor', label: 'Floor' },
      { key: 'room', label: 'Room' },
      { key: 'phone', label: 'Resident Phone' },
      { key: 'guardianPhone', label: 'Guardian Phone' },
    ]);
  };

  const exportResidentsPDF = () => {
    exportToPDF(
      'Resident Roster',
      `Block: ${blockFilter} · ${filteredStudents.length} resident(s)`,
      filteredStudents.map((s) => ({
        rollNo: s.rollNo,
        name: s.name,
        gender: s.gender || 'Male',
        location: `${s.block} · ${s.floor} · ${s.room}`,
        phone: s.phone,
        guardian: s.guardianPhone,
      })),
      [
        { key: 'rollNo', label: 'Roll No', width: '10%' },
        { key: 'name', label: 'Name', width: '18%' },
        { key: 'gender', label: 'Gender', width: '8%' },
        { key: 'location', label: 'Block / Floor / Room', width: '22%' },
        { key: 'phone', label: 'Phone', width: '14%' },
        { key: 'guardian', label: 'Guardian', width: '14%' },
      ]
    );
  };

  const exportOccupancyCSV = () => {
    const rows = filteredStudents.map((s) => {
      const status = statusByStudent[s.id];
      return {
        rollNo: s.rollNo,
        name: s.name,
        gender: s.gender || 'Male',
        block: s.block,
        room: s.room,
        status: status?.type === 'OUT' ? 'Out' : 'In',
        lastMovement: status ? fmtDateTime(status.time) : '—',
      };
    });
    exportToCSV('Hostel_Occupancy_Summary', rows, [
      { key: 'rollNo', label: 'Roll No' },
      { key: 'name', label: 'Resident Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'block', label: 'Block' },
      { key: 'room', label: 'Room' },
      { key: 'status', label: 'Gate Status' },
      { key: 'lastMovement', label: 'Last Movement' },
    ]);
  };

  const exportOccupancyPDF = () => {
    const rows = filteredStudents.map((s) => {
      const status = statusByStudent[s.id];
      return {
        resident: `${s.name} (${s.rollNo})`,
        gender: s.gender || 'Male',
        location: `${s.block} · ${s.room}`,
        status: status?.type === 'OUT' ? 'Out' : 'In',
        lastMovement: status ? fmtDateTime(status.time) : '—',
      };
    });
    exportToPDF(
      'Occupancy Summary',
      `Block: ${blockFilter} · ${filteredStudents.length} resident(s)`,
      rows,
      [
        { key: 'resident', label: 'Resident', width: '28%' },
        { key: 'gender', label: 'Gender', width: '10%' },
        { key: 'location', label: 'Block / Room', width: '20%' },
        { key: 'status', label: 'Status', width: '12%' },
        { key: 'lastMovement', label: 'Last Movement', width: '22%' },
      ]
    );
  };

  const exportGateCSV = () => {
    const rows = filteredLogs.map((l) => {
      const s = students.find((x) => x.id === l.studentId);
      return {
        timestamp: fmtDateTime(l.time),
        studentName: s?.name || 'Unknown',
        studentRollNo: s?.rollNo || '',
        block: s?.block || '',
        room: s?.room || '',
        type: l.type,
        destination: l.destination || '',
        reason: l.reason || '',
        expectedReturn: l.expectedReturn ? fmtDateTime(l.expectedReturn) : '',
      };
    });
    exportToCSV('Gate_Movement_Logs', rows, [
      { key: 'timestamp', label: 'Timestamp' },
      { key: 'studentName', label: 'Resident Name' },
      { key: 'studentRollNo', label: 'Roll No' },
      { key: 'block', label: 'Block' },
      { key: 'room', label: 'Room' },
      { key: 'type', label: 'Movement' },
      { key: 'destination', label: 'Destination' },
      { key: 'reason', label: 'Reason' },
      { key: 'expectedReturn', label: 'Expected Return' },
    ]);
  };

  const exportGatePDF = () => {
    const rows = filteredLogs.map((l) => {
      const s = students.find((x) => x.id === l.studentId);
      return {
        timestamp: fmtDateTime(l.time),
        student: `${s?.name || 'Unknown'} (${s?.rollNo || ''})`,
        location: `${s?.block || ''} Room ${s?.room || ''}`,
        type: l.type,
        destination: l.destination || 'N/A',
        expectedReturn: l.expectedReturn ? fmtDateTime(l.expectedReturn) : 'N/A',
      };
    });
    exportToPDF(
      'Gate Movement Logs',
      `Block: ${blockFilter} · ${rows.length} entry(s)`,
      rows,
      [
        { key: 'timestamp', label: 'Timestamp', width: '18%' },
        { key: 'student', label: 'Resident', width: '22%' },
        { key: 'location', label: 'Block / Room', width: '15%' },
        { key: 'type', label: 'Type', width: '10%' },
        { key: 'destination', label: 'Destination', width: '18%' },
        { key: 'expectedReturn', label: 'Expected Return', width: '17%' },
      ]
    );
  };

  const exportRollCallCSV = () => {
    const rows: Record<string, string>[] = [];
    rollcalls.forEach((rc) => {
      Object.entries(rc.records).forEach(([stuId, st]) => {
        const s = students.find((x) => x.id === stuId);
        if (blockFilter !== 'All' && s?.block !== blockFilter) return;
        if (!inDateRange(rc.takenAt)) return;
        rows.push({
          sessionDate: fmtDateTime(rc.takenAt),
          block: rc.block,
          studentName: s?.name || 'Unknown',
          rollNo: s?.rollNo || '',
          gender: s?.gender || 'Male',
          room: s?.room || '',
          attendance: st,
        });
      });
    });
    exportToCSV('RollCall_Attendance_Logs', rows, [
      { key: 'sessionDate', label: 'Session Date' },
      { key: 'block', label: 'Block' },
      { key: 'studentName', label: 'Resident Name' },
      { key: 'rollNo', label: 'Roll No' },
      { key: 'gender', label: 'Gender' },
      { key: 'room', label: 'Room' },
      { key: 'attendance', label: 'Attendance' },
    ]);
  };

  const exportRollCallPDF = () => {
    const rows: Record<string, string>[] = [];
    rollcalls.forEach((rc) => {
      Object.entries(rc.records).forEach(([stuId, st]) => {
        const s = students.find((x) => x.id === stuId);
        if (blockFilter !== 'All' && s?.block !== blockFilter) return;
        if (!inDateRange(rc.takenAt)) return;
        rows.push({
          sessionDate: fmtDateTime(rc.takenAt),
          block: rc.block,
          resident: `${s?.name || 'Unknown'} (${s?.rollNo || ''})`,
          room: s?.room || '',
          attendance: st,
        });
      });
    });
    exportToPDF(
      'Roll Call Attendance Report',
      `Block: ${blockFilter} · ${rows.length} record(s)`,
      rows,
      [
        { key: 'sessionDate', label: 'Session Date', width: '22%' },
        { key: 'block', label: 'Block', width: '12%' },
        { key: 'resident', label: 'Resident', width: '30%' },
        { key: 'room', label: 'Room', width: '12%' },
        { key: 'attendance', label: 'Status', width: '14%' },
      ]
    );
  };

  const exportComplaintsCSV = () => {
    const rows = filteredComplaints.map((c) => {
      const s = students.find((x) => x.id === c.studentId);
      return {
        date: fmtDateTime(c.createdAt),
        studentName: s?.name || 'Unknown',
        studentRollNo: s?.rollNo || '',
        location: `${s?.block || ''} ${s?.room || ''}`,
        category: c.category,
        priority: c.priority,
        status: c.status,
        description: c.description,
        response: c.response || '',
      };
    });
    exportToCSV('Hostel_Complaints', rows, [
      { key: 'date', label: 'Date' },
      { key: 'studentName', label: 'Resident Name' },
      { key: 'studentRollNo', label: 'Roll No' },
      { key: 'location', label: 'Block & Room' },
      { key: 'category', label: 'Category' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' },
      { key: 'description', label: 'Description' },
      { key: 'response', label: 'Warden Response' },
    ]);
  };

  const exportComplaintsPDF = () => {
    const rows = filteredComplaints.map((c) => {
      const s = students.find((x) => x.id === c.studentId);
      return {
        date: fmtDateTime(c.createdAt),
        student: `${s?.name || 'Unknown'} (${s?.rollNo || ''}) — ${s?.block || ''} ${s?.room || ''}`,
        category: c.category,
        priority: c.priority,
        status: c.status,
        issue: c.description,
      };
    });
    exportToPDF(
      'Complaints Register',
      `Block: ${blockFilter} · ${rows.length} complaint(s)`,
      rows,
      [
        { key: 'date', label: 'Date', width: '16%' },
        { key: 'student', label: 'Resident', width: '26%' },
        { key: 'category', label: 'Category', width: '14%' },
        { key: 'priority', label: 'Priority', width: '10%' },
        { key: 'status', label: 'Status', width: '12%' },
        { key: 'issue', label: 'Issue', width: '22%' },
      ]
    );
  };

  const exportVisitorsCSV = () => {
    exportToCSV('Hostel_Visitor_Logbook', filteredVisitors, [
      { key: 'visitorName', label: 'Visitor Name' },
      { key: 'visitorPhone', label: 'Visitor Phone' },
      { key: 'studentName', label: 'Host Resident' },
      { key: 'studentRollNo', label: 'Roll No' },
      { key: 'studentBlock', label: 'Block' },
      { key: 'studentRoom', label: 'Room' },
      { key: 'relation', label: 'Relation' },
      { key: 'purpose', label: 'Purpose' },
      { key: 'timeIn', label: 'Time IN' },
      { key: 'timeOut', label: 'Time OUT' },
    ]);
  };

  const exportVisitorsPDF = () => {
    exportToPDF(
      'Visitor & Guest Logbook',
      `Block: ${blockFilter} · ${filteredVisitors.length} entry(s)`,
      filteredVisitors.map((v) => ({
        visitor: `${v.visitorName} (${v.visitorPhone})`,
        host: `${v.studentName || v.studentId} (${v.studentRollNo || ''}) — ${v.studentBlock || ''} Room ${v.studentRoom || ''}`,
        relation: `${v.relation} — ${v.purpose || 'Personal'}`,
        timeIn: fmtDate(v.timeIn),
        timeOut: v.timeOut ? fmtDate(v.timeOut) : 'ACTIVE',
      })),
      [
        { key: 'timeIn', label: 'Time IN', width: '15%' },
        { key: 'timeOut', label: 'Time OUT', width: '15%' },
        { key: 'visitor', label: 'Visitor', width: '22%' },
        { key: 'host', label: 'Host Resident', width: '28%' },
        { key: 'relation', label: 'Relation / Purpose', width: '20%' },
      ]
    );
  };

  const exportBlocksCSV = () => {
    const formatted = blocks.map((b) => ({
      name: b.name,
      gender: b.gender,
      floors: b.totalFloors,
      manager: b.managerName,
      managerEmail: b.managerEmail,
      totalRooms: b.totalRooms || 0,
      occupiedRooms: b.occupiedRooms || 0,
      vacantRooms: b.vacantRooms || 0,
      totalBeds: b.totalBeds || 0,
      occupiedBeds: b.occupiedBeds || 0,
      vacantBeds: b.vacantBeds || 0,
    }));
    exportToCSV('Hostel_Blocks_Inventory', formatted, [
      { key: 'name', label: 'Block Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'floors', label: 'Total Floors' },
      { key: 'manager', label: 'Manager Name' },
      { key: 'managerEmail', label: 'Manager Email' },
      { key: 'totalRooms', label: 'Total Rooms' },
      { key: 'occupiedRooms', label: 'Occupied Rooms' },
      { key: 'vacantRooms', label: 'Vacant Rooms' },
      { key: 'totalBeds', label: 'Total Beds' },
      { key: 'occupiedBeds', label: 'Occupied Beds' },
      { key: 'vacantBeds', label: 'Vacant Beds' },
    ]);
  };

  const exportBlocksPDF = () => {
    exportToPDF(
      'Hostel Blocks & Inventory Report',
      `Summary Report · ${blocks.length} Block(s)`,
      blocks.map((b) => ({
        block: `${b.name} (${b.gender})`,
        manager: `${b.managerName} (${b.managerEmail})`,
        floors: b.totalFloors,
        rooms: `${b.occupiedRooms || 0} / ${b.totalRooms || 0} occupied`,
        beds: `${b.occupiedBeds || 0} / ${b.totalBeds || 0} occupied`,
      })),
      [
        { key: 'block', label: 'Block', width: '22%' },
        { key: 'manager', label: 'Manager', width: '28%' },
        { key: 'floors', label: 'Floors', width: '10%' },
        { key: 'rooms', label: 'Rooms', width: '18%' },
        { key: 'beds', label: 'Beds', width: '18%' },
      ]
    );
  };

  const exportAnnouncementsCSV = () => {
    exportToCSV('Hostel_Noticeboard', filteredAnnouncements.map((a) => ({
      ...a,
      postedBy: a.authorName,
    })), [
      { key: 'createdAt', label: 'Date' },
      { key: 'title', label: 'Title' },
      { key: 'category', label: 'Category' },
      { key: 'targetBlock', label: 'Target Block' },
      { key: 'content', label: 'Content' },
      { key: 'postedBy', label: 'Posted By' },
    ]);
  };

  const exportAnnouncementsPDF = () => {
    exportToPDF(
      'Noticeboard Archive',
      `Block: ${blockFilter} · ${filteredAnnouncements.length} notice(s)`,
      filteredAnnouncements.map((a) => ({
        date: fmtDate(a.createdAt),
        title: a.title,
        category: a.category,
        target: a.targetBlock,
        content: a.content.slice(0, 120) + (a.content.length > 120 ? '…' : ''),
      })),
      [
        { key: 'date', label: 'Date', width: '12%' },
        { key: 'title', label: 'Title', width: '22%' },
        { key: 'category', label: 'Category', width: '12%' },
        { key: 'target', label: 'Target', width: '12%' },
        { key: 'content', label: 'Content', width: '42%' },
      ]
    );
  };

  const exportAuditCSV = () => {
    exportToCSV('System_Audit_Trail', filteredAuditLogs.map((a) => ({
      timestamp: fmtDateTime(a.createdAt),
      actorName: a.actorName,
      actorEmail: a.actorEmail,
      action: a.action,
      details: a.details,
      ipAddress: a.ipAddress || '',
    })), [
      { key: 'timestamp', label: 'Timestamp' },
      { key: 'actorName', label: 'Actor' },
      { key: 'actorEmail', label: 'Email' },
      { key: 'action', label: 'Action' },
      { key: 'details', label: 'Details' },
      { key: 'ipAddress', label: 'IP Address' },
    ]);
  };

  const exportAuditPDF = () => {
    exportToPDF(
      'System Audit Trail',
      `${filteredAuditLogs.length} event(s)`,
      filteredAuditLogs.map((a) => ({
        timestamp: fmtDateTime(a.createdAt),
        actor: `${a.actorName} (${a.actorEmail})`,
        action: a.action,
        details: a.details,
      })),
      [
        { key: 'timestamp', label: 'Timestamp', width: '18%' },
        { key: 'actor', label: 'Actor', width: '22%' },
        { key: 'action', label: 'Action', width: '18%' },
        { key: 'details', label: 'Details', width: '42%' },
      ]
    );
  };

  const handleExportCSV = () => {
    const count = getRowCount();
    if (count === 0) {
      alert('No data matches the current filters.');
      return;
    }
    switch (selectedReport) {
      case 'residents': exportResidentsCSV(); break;
      case 'occupancy': exportOccupancyCSV(); break;
      case 'gate': exportGateCSV(); break;
      case 'rollcall': exportRollCallCSV(); break;
      case 'complaints': exportComplaintsCSV(); break;
      case 'visitors': exportVisitorsCSV(); break;
      case 'blocks': exportBlocksCSV(); break;
      case 'announcements': exportAnnouncementsCSV(); break;
      case 'audit': exportAuditCSV(); break;
    }
  };

  const handleExportPDF = () => {
    const count = getRowCount();
    if (count === 0) {
      alert('No data matches the current filters.');
      return;
    }
    switch (selectedReport) {
      case 'residents': exportResidentsPDF(); break;
      case 'occupancy': exportOccupancyPDF(); break;
      case 'gate': exportGatePDF(); break;
      case 'rollcall': exportRollCallPDF(); break;
      case 'complaints': exportComplaintsPDF(); break;
      case 'visitors': exportVisitorsPDF(); break;
      case 'blocks': exportBlocksPDF(); break;
      case 'announcements': exportAnnouncementsPDF(); break;
      case 'audit': exportAuditPDF(); break;
    }
  };

  const showBlockFilter = !['blocks', 'audit'].includes(selectedReport);
  const showDateFilter = !['blocks', 'residents', 'occupancy'].includes(selectedReport);

  const statsCards = useMemo(() => {
    const inCount = filteredStudents.filter((s) => statusByStudent[s.id]?.type !== 'OUT').length;
    const outCount = filteredStudents.length - inCount;
    const openComplaints = filteredComplaints.filter((c) => c.status === 'Open').length;
    return { inCount, outCount, openComplaints };
  }, [filteredStudents, statusByStudent, filteredComplaints]);

  return (
    <div>
      <SectionTitle
        eyebrow="DATA EXPORT CENTER"
        title="Reports"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText disabled={loadingExtra} onClick={loadExtraData}>
              <RefreshCw size={14} className={loadingExtra ? 'animate-spin' : ''} /> Refresh
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportCSV}>
              <Download size={14} /> Download CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> Download PDF
            </BrassButton>
          </div>
        }
      />

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { label: 'Residents', value: students.length, sub: blockFilter !== 'All' ? `${filteredStudents.length} in ${blockFilter}` : 'All blocks' },
          { label: 'Currently In', value: statsCards.inCount, sub: 'On premises' },
          { label: 'Currently Out', value: statsCards.outCount, sub: 'Off premises' },
          { label: 'Open Complaints', value: statsCards.openComplaints, sub: 'Needs attention' },
        ].map((stat) => (
          <Card key={stat.label} className="p-3">
            <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: BRASS_DIM }}>{stat.label}</div>
            <div className="text-2xl font-bold mt-0.5" style={{ color: INK, fontFamily: 'Georgia, serif' }}>{stat.value}</div>
            <div className="text-[10px] mt-0.5" style={{ color: BRASS_DIM }}>{stat.sub}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Report type selector */}
        <Card className="lg:col-span-1 p-3">
          <div className="text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5" style={{ color: BRASS_DIM }}>
            <FileBarChart size={14} /> Report Types
          </div>
          <div className="space-y-1">
            {REPORT_TYPES.map((report) => {
              const active = selectedReport === report.id;
              return (
                <button
                  key={report.id}
                  onClick={() => setSelectedReport(report.id)}
                  className="w-full text-left px-3 py-2.5 rounded-sm transition-colors flex items-start gap-2.5"
                  style={{
                    background: active ? 'rgba(176,129,46,0.12)' : 'transparent',
                    borderLeft: active ? `2px solid #B0812E` : '2px solid transparent',
                  }}
                >
                  <span style={{ color: active ? '#B0812E' : BRASS_DIM }} className="mt-0.5 shrink-0">
                    {report.icon}
                  </span>
                  <div>
                    <div className="text-sm font-semibold" style={{ color: active ? INK : BRASS_DIM }}>{report.label}</div>
                    <div className="text-[10px] leading-snug mt-0.5" style={{ color: BRASS_DIM }}>{report.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Report preview & filters */}
        <Card className="lg:col-span-2 p-4">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span style={{ color: '#B0812E' }}>{activeMeta.icon}</span>
                <h3 className="text-base font-bold" style={{ color: INK, fontFamily: 'Georgia, serif' }}>{activeMeta.label}</h3>
              </div>
              <p className="text-xs" style={{ color: BRASS_DIM }}>{activeMeta.desc}</p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-2xl font-bold" style={{ color: INK, fontFamily: 'Georgia, serif' }}>{recordCount}</div>
              <div className="text-[10px] uppercase tracking-wider" style={{ color: BRASS_DIM }}>Records</div>
            </div>
          </div>

          {/* Download actions */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 mb-4 p-3 rounded-sm"
            style={{ background: 'rgba(176,129,46,0.08)', border: `1px solid ${LINE}` }}
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: INK }}>
                Download {activeMeta.label}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: BRASS_DIM }}>
                {recordCount} record{recordCount === 1 ? '' : 's'} ready to export
                {blockFilter !== 'All' ? ` · ${blockFilter}` : ''}
                {(fromDate || toDate) ? ` · ${fromDate || '…'} to ${toDate || '…'}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <BrassButton onClick={handleExportCSV} disabled={recordCount === 0}>
                <Download size={14} /> Download CSV
              </BrassButton>
              <BrassButton variant="outline" onClick={handleExportPDF} disabled={recordCount === 0}>
                <FileText size={14} /> Download PDF
              </BrassButton>
            </div>
          </div>

          {/* Filters */}
          {(showBlockFilter || showDateFilter) && (
            <div className="flex flex-wrap gap-2 mb-4 p-3 rounded-sm" style={{ background: 'rgba(176,129,46,0.05)', border: `1px solid ${LINE}` }}>
              <div className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider w-full mb-1" style={{ color: BRASS_DIM }}>
                <Filter size={12} /> Filters
              </div>
              {showBlockFilter && (
                <select
                  className="ledger-input px-3 py-1.5 text-xs rounded-sm"
                  value={blockFilter}
                  onChange={(e) => setBlockFilter(e.target.value)}
                >
                  {BLOCKS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              )}
              {showDateFilter && (
                <>
                  <input
                    type="date"
                    className="ledger-input px-3 py-1.5 text-xs rounded-sm"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    title="From date"
                  />
                  <input
                    type="date"
                    className="ledger-input px-3 py-1.5 text-xs rounded-sm"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    title="To date"
                  />
                  {(fromDate || toDate) && (
                    <button
                      className="text-xs px-2 py-1 rounded-sm hover:opacity-70"
                      style={{ color: BRASS_DIM }}
                      onClick={() => { setFromDate(''); setToDate(''); }}
                    >
                      Clear dates
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Preview table */}
          <ReportPreview
            reportId={selectedReport}
            students={filteredStudents}
            logs={filteredLogs}
            rollcalls={rollcalls}
            complaints={filteredComplaints}
            visitors={filteredVisitors}
            blocks={blocks}
            announcements={filteredAnnouncements}
            auditLogs={filteredAuditLogs}
            statusByStudent={statusByStudent}
            allStudents={students}
            blockFilter={blockFilter}
            fromDate={fromDate}
            toDate={toDate}
            loading={loadingExtra}
          />
        </Card>
      </div>
    </div>
  );
};

function ReportPreview({
  reportId,
  students,
  logs,
  rollcalls,
  complaints,
  visitors,
  blocks,
  announcements,
  auditLogs,
  statusByStudent,
  allStudents,
  blockFilter,
  fromDate,
  toDate,
  loading,
}: {
  reportId: ReportId;
  students: Student[];
  logs: GateLog[];
  rollcalls: RollCallSession[];
  complaints: Complaint[];
  visitors: Visitor[];
  blocks: HostelBlock[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  statusByStudent: Record<string, GateLog>;
  allStudents: Student[];
  blockFilter: string;
  fromDate: string;
  toDate: string;
  loading: boolean;
}) {
  const inDateRange = (isoDate: string) => {
    if (!isoDate) return true;
    const d = new Date(isoDate).getTime();
    if (fromDate && d < new Date(fromDate).getTime()) return false;
    if (toDate && d > new Date(toDate + 'T23:59:59').getTime()) return false;
    return true;
  };

  if (loading && ['visitors', 'blocks', 'announcements', 'audit'].includes(reportId)) {
    return <div className="text-xs text-center py-8" style={{ color: BRASS_DIM }}>Loading report data…</div>;
  }

  const thClass = 'px-3 py-2 text-left text-xs uppercase';
  const tdClass = 'px-3 py-2 text-sm';

  switch (reportId) {
    case 'residents':
      if (students.length === 0) return <Empty icon={Users} text="No residents match the selected block." />;
      return (
        <PreviewTable headers={['Roll No', 'Name', 'Gender', 'Block', 'Room', 'Phone']}>
          {students.slice(0, 8).map((s) => (
            <tr key={s.id} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${tdClass} font-mono text-xs`} style={{ color: INK }}>{s.rollNo}</td>
              <td className={`${tdClass} font-semibold`} style={{ color: INK }}>{s.name}</td>
              <td className={tdClass} style={{ color: BRASS_DIM }}>{s.gender || 'Male'}</td>
              <td className={tdClass} style={{ color: INK }}>{s.block}</td>
              <td className={tdClass} style={{ color: INK }}>{s.room}</td>
              <td className={`${tdClass} font-mono text-xs`} style={{ color: INK }}>{s.phone}</td>
            </tr>
          ))}
        </PreviewTable>
      );

    case 'occupancy':
      if (students.length === 0) return <Empty icon={BarChart3} text="No residents match the selected block." />;
      return (
        <PreviewTable headers={['Resident', 'Gender', 'Block / Room', 'Status', 'Last Movement']}>
          {students.slice(0, 8).map((s) => {
            const status = statusByStudent[s.id];
            const isOut = status?.type === 'OUT';
            return (
              <tr key={s.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                <td className={`${tdClass} font-semibold`} style={{ color: INK }}>{s.name} <span className="font-mono text-xs font-normal">({s.rollNo})</span></td>
                <td className={tdClass} style={{ color: BRASS_DIM }}>{s.gender || 'Male'}</td>
                <td className={tdClass} style={{ color: INK }}>{s.block} · {s.room}</td>
                <td className={tdClass}>
                  <span className="text-xs font-bold px-1.5 py-0.5 rounded-sm" style={{ background: isOut ? '#FEE2E2' : '#D1FAE5', color: isOut ? '#991B1B' : '#065F46' }}>
                    {isOut ? 'Out' : 'In'}
                  </span>
                </td>
                <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{status ? fmtDateTime(status.time) : '—'}</td>
              </tr>
            );
          })}
        </PreviewTable>
      );

    case 'gate':
      if (logs.length === 0) return <Empty icon={LogOut} text="No gate logs match the current filters." />;
      return (
        <PreviewTable headers={['Timestamp', 'Resident', 'Type', 'Destination']}>
          {logs.slice(0, 8).map((l) => {
            const s = allStudents.find((x) => x.id === l.studentId);
            return (
              <tr key={l.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{fmtDateTime(l.time)}</td>
                <td className={tdClass} style={{ color: INK }}>{s?.name || 'Unknown'} ({s?.rollNo})</td>
                <td className={tdClass}>
                  <span className="text-xs font-bold" style={{ color: l.type === 'OUT' ? '#991B1B' : '#065F46' }}>{l.type}</span>
                </td>
                <td className={tdClass} style={{ color: INK }}>{l.destination || '—'}</td>
              </tr>
            );
          })}
        </PreviewTable>
      );

    case 'rollcall': {
      const rows: { key: string; date: string; block: string; name: string; status: string }[] = [];
      rollcalls.forEach((rc) => {
        Object.entries(rc.records).forEach(([stuId, st]) => {
          const s = allStudents.find((x) => x.id === stuId);
          if (blockFilter !== 'All' && s?.block !== blockFilter) return;
          if (!inDateRange(rc.takenAt)) return;
          rows.push({ key: `${rc.id}-${stuId}`, date: fmtDateTime(rc.takenAt), block: rc.block, name: s?.name || 'Unknown', status: st });
        });
      });
      if (rows.length === 0) return <Empty icon={ClipboardList} text="No roll call records match the current filters." />;
      return (
        <PreviewTable headers={['Session Date', 'Block', 'Resident', 'Attendance']}>
          {rows.slice(0, 8).map((r) => (
            <tr key={r.key} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{r.date}</td>
              <td className={tdClass} style={{ color: INK }}>{r.block}</td>
              <td className={tdClass} style={{ color: INK }}>{r.name}</td>
              <td className={tdClass} style={{ color: INK }}>{r.status}</td>
            </tr>
          ))}
        </PreviewTable>
      );
    }

    case 'complaints':
      if (complaints.length === 0) return <Empty icon={MessageSquareWarning} text="No complaints match the current filters." />;
      return (
        <PreviewTable headers={['Date', 'Resident', 'Category', 'Priority', 'Status']}>
          {complaints.slice(0, 8).map((c) => {
            const s = allStudents.find((x) => x.id === c.studentId);
            return (
              <tr key={c.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{fmtDateTime(c.createdAt)}</td>
                <td className={tdClass} style={{ color: INK }}>{s?.name || 'Unknown'}</td>
                <td className={tdClass} style={{ color: INK }}>{c.category}</td>
                <td className={tdClass} style={{ color: INK }}>{c.priority}</td>
                <td className={tdClass} style={{ color: INK }}>{c.status}</td>
              </tr>
            );
          })}
        </PreviewTable>
      );

    case 'visitors':
      if (visitors.length === 0) return <Empty icon={UserCheck} text="No visitor entries match the current filters." />;
      return (
        <PreviewTable headers={['Time IN', 'Visitor', 'Host Resident', 'Relation', 'Status']}>
          {visitors.slice(0, 8).map((v) => (
            <tr key={v.id} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{fmtDate(v.timeIn)}</td>
              <td className={tdClass} style={{ color: INK }}>{v.visitorName}</td>
              <td className={tdClass} style={{ color: INK }}>{v.studentName} ({v.studentRollNo})</td>
              <td className={tdClass} style={{ color: INK }}>{v.relation}</td>
              <td className={tdClass}>
                <span className="text-xs font-bold" style={{ color: v.timeOut ? BRASS_DIM : '#065F46' }}>
                  {v.timeOut ? 'Checked out' : 'Active'}
                </span>
              </td>
            </tr>
          ))}
        </PreviewTable>
      );

    case 'blocks':
      if (blocks.length === 0) return <Empty icon={Building2} text="No block data available." />;
      return (
        <PreviewTable headers={['Block', 'Gender', 'Floors', 'Rooms', 'Beds']}>
          {blocks.map((b) => (
            <tr key={b.id} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${tdClass} font-semibold`} style={{ color: INK }}>{b.name}</td>
              <td className={tdClass} style={{ color: BRASS_DIM }}>{b.gender}</td>
              <td className={tdClass} style={{ color: INK }}>{b.totalFloors}</td>
              <td className={tdClass} style={{ color: INK }}>{b.occupiedRooms || 0} / {b.totalRooms || 0}</td>
              <td className={tdClass} style={{ color: INK }}>{b.occupiedBeds || 0} / {b.totalBeds || 0}</td>
            </tr>
          ))}
        </PreviewTable>
      );

    case 'announcements':
      if (announcements.length === 0) return <Empty icon={Bell} text="No announcements match the current filters." />;
      return (
        <PreviewTable headers={['Date', 'Title', 'Category', 'Target', 'Posted By']}>
          {announcements.slice(0, 8).map((a) => (
            <tr key={a.id} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{fmtDate(a.createdAt)}</td>
              <td className={`${tdClass} font-semibold`} style={{ color: INK }}>{a.title}</td>
              <td className={tdClass} style={{ color: INK }}>{a.category}</td>
              <td className={tdClass} style={{ color: INK }}>{a.targetBlock}</td>
              <td className={tdClass} style={{ color: BRASS_DIM }}>{a.authorName}</td>
            </tr>
          ))}
        </PreviewTable>
      );

    case 'audit':
      if (auditLogs.length === 0) return <Empty icon={ShieldCheck} text="No audit events match the current filters." />;
      return (
        <PreviewTable headers={['Timestamp', 'Actor', 'Action', 'Details']}>
          {auditLogs.slice(0, 8).map((a) => (
            <tr key={a.id} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${tdClass} text-xs`} style={{ color: BRASS_DIM }}>{fmtDateTime(a.createdAt)}</td>
              <td className={tdClass} style={{ color: INK }}>{a.actorName}</td>
              <td className={`${tdClass} font-mono text-xs`} style={{ color: INK }}>{a.action}</td>
              <td className={`${tdClass} text-xs truncate max-w-[200px]`} style={{ color: BRASS_DIM }}>{a.details}</td>
            </tr>
          ))}
        </PreviewTable>
      );

    default:
      return null;
  }
}

function PreviewTable({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr style={{ borderBottom: `1px solid ${LINE}`, color: BRASS_DIM }}>
              {headers.map((h) => (
                <th key={h} className="px-3 py-2 text-left text-xs uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      <p className="text-[10px] mt-2 text-center" style={{ color: BRASS_DIM }}>
        Showing preview of first 8 records. Export CSV or PDF for the full dataset.
      </p>
    </div>
  );
}
