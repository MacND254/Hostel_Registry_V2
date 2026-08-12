import React, { useState, useEffect, useCallback } from 'react';
import { api, AuditLog, LoginLog, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { SectionTitle, Card, BrassButton, Empty, BRASS_DIM, INK, LINE, fmtDateTime, BRASS } from './UI';
import {
  ShieldCheck,
  Search,
  Download,
  FileText,
  RefreshCw,
  Filter,
  User,
  LogIn,
  LogOut,
  Trash2,
  Plus,
  Edit3,
  KeyRound,
  Bell,
  Building2,
  Users2,
  CheckSquare,
  MessageSquare,
  Activity,
  Laptop,
  Globe,
  AlertTriangle,
  Lock,
  CheckCircle2,
  XCircle,
  ShieldAlert,
} from 'lucide-react';

const ACTION_ICONS: Record<string, React.ReactNode> = {
  USER_LOGIN:              <LogIn size={13} />,
  GATE_CHECKOUT:           <LogOut size={13} />,
  GATE_CHECKIN:            <LogIn size={13} />,
  CREATE_RESIDENT:         <Plus size={13} />,
  UPDATE_RESIDENT:         <Edit3 size={13} />,
  DELETE_RESIDENT:         <Trash2 size={13} />,
  CREATE_COMPLAINT:        <MessageSquare size={13} />,
  UPDATE_COMPLAINT:        <MessageSquare size={13} />,
  CREATE_ANNOUNCEMENT:     <Bell size={13} />,
  DELETE_ANNOUNCEMENT:     <Bell size={13} />,
  ROLLCALL_TAKEN:          <CheckSquare size={13} />,
  LOG_VISITOR_ENTRY:       <User size={13} />,
  LOG_VISITOR_EXIT:        <User size={13} />,
  CREATE_USER:             <Users2 size={13} />,
  UPDATE_USER:             <Users2 size={13} />,
  DELETE_USER:             <Users2 size={13} />,
  CHANGE_PASSWORD:         <KeyRound size={13} />,
  UPDATE_PROFILE:          <User size={13} />,
  UPDATE_RBAC_PERMISSIONS: <ShieldCheck size={13} />,
  CREATE_BLOCK:            <Building2 size={13} />,
  UPDATE_BLOCK:            <Building2 size={13} />,
  DELETE_BLOCK:            <Building2 size={13} />,
  ADD_ROOM:                <Building2 size={13} />,
  ASSIGN_BED:              <Building2 size={13} />,
};

const ACTION_COLORS: Record<string, { bg: string; text: string }> = {
  USER_LOGIN:              { bg: '#1A2E20', text: '#6EE7A0' },
  GATE_CHECKOUT:           { bg: '#2E1A1A', text: '#FCA5A5' },
  GATE_CHECKIN:            { bg: '#1A2E20', text: '#6EE7A0' },
  CREATE_RESIDENT:         { bg: '#1A2035', text: '#93C5FD' },
  UPDATE_RESIDENT:         { bg: '#1A2035', text: '#93C5FD' },
  DELETE_RESIDENT:         { bg: '#3B1818', text: '#FCA5A5' },
  CREATE_COMPLAINT:        { bg: '#2E2010', text: '#FCD34D' },
  UPDATE_COMPLAINT:        { bg: '#2E2010', text: '#FCD34D' },
  CREATE_ANNOUNCEMENT:     { bg: '#2E1A35', text: '#C4B5FD' },
  DELETE_ANNOUNCEMENT:     { bg: '#3B1818', text: '#FCA5A5' },
  ROLLCALL_TAKEN:          { bg: '#1C2E28', text: '#6EE7B7' },
  LOG_VISITOR_ENTRY:       { bg: '#1A2E2E', text: '#67E8F9' },
  LOG_VISITOR_EXIT:        { bg: '#1A2E2E', text: '#67E8F9' },
  CREATE_USER:             { bg: '#291C35', text: '#D8B4FE' },
  UPDATE_USER:             { bg: '#291C35', text: '#D8B4FE' },
  DELETE_USER:             { bg: '#3B1818', text: '#FCA5A5' },
  CHANGE_PASSWORD:         { bg: '#2E2A10', text: '#FDE68A' },
  UPDATE_PROFILE:          { bg: '#2E2A10', text: '#FDE68A' },
  UPDATE_RBAC_PERMISSIONS: { bg: '#3B1818', text: '#F97316' },
  CREATE_BLOCK:            { bg: '#1A202E', text: '#60A5FA' },
  UPDATE_BLOCK:            { bg: '#1A202E', text: '#60A5FA' },
  DELETE_BLOCK:            { bg: '#3B1818', text: '#FCA5A5' },
  ADD_ROOM:                { bg: '#1A202E', text: '#60A5FA' },
  ASSIGN_BED:              { bg: '#1A202E', text: '#60A5FA' },
};

const ALL_ACTIONS = Object.keys(ACTION_ICONS).sort();

export const AuditLogsModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'login_logs' | 'system_operations'>('login_logs');

  // Login Logs state
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>([]);
  const [loginLoading, setLoginLoading] = useState(true);
  const [loginSearch, setLoginSearch] = useState('');
  const [loginStatusFilter, setLoginStatusFilter] = useState('');
  const [loginFromDate, setLoginFromDate] = useState('');
  const [loginToDate, setLoginToDate] = useState('');

  // Operations Audit state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditSearch, setAuditSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [auditFromDate, setAuditFromDate] = useState('');
  const [auditToDate, setAuditToDate] = useState('');

  const [refreshKey, setRefreshKey] = useState(0);

  // Load Login Activity Logs
  const loadLoginLogs = useCallback(async () => {
    setLoginLoading(true);
    try {
      const data = await api.getLoginLogs({
        search: loginSearch || undefined,
        status: loginStatusFilter || undefined,
        from: loginFromDate ? new Date(loginFromDate).toISOString() : undefined,
        to: loginToDate ? new Date(loginToDate + 'T23:59:59').toISOString() : undefined,
      });
      setLoginLogs(data);
    } catch (err) {
      console.error('Failed to load login logs:', err);
    } finally {
      setLoginLoading(false);
    }
  }, [loginSearch, loginStatusFilter, loginFromDate, loginToDate, refreshKey]);

  // Load System Operations Audit Logs
  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const data = await api.getAuditLogs({
        search: auditSearch || undefined,
        action: actionFilter || undefined,
        actor: actorFilter || undefined,
        from: auditFromDate ? new Date(auditFromDate).toISOString() : undefined,
        to: auditToDate ? new Date(auditToDate + 'T23:59:59').toISOString() : undefined,
      });
      setAuditLogs(data);
    } catch (err) {
      console.error('Failed to load system audit logs:', err);
    } finally {
      setAuditLoading(false);
    }
  }, [auditSearch, actionFilter, actorFilter, auditFromDate, auditToDate, refreshKey]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (activeTab === 'login_logs') loadLoginLogs();
      else loadAuditLogs();
    }, 300);
    return () => clearTimeout(t);
  }, [activeTab, loadLoginLogs, loadAuditLogs]);

  // Export handlers for Login Logs
  const handleExportLoginCSV = () => {
    exportToCSV('Login_Activity_Logs', loginLogs, [
      { key: 'createdAt', label: 'Timestamp' },
      { key: 'email', label: 'User Email' },
      { key: 'userName', label: 'User Name' },
      { key: 'status', label: 'Status' },
      { key: 'ipAddress', label: 'Source IP' },
      { key: 'deviceInfo', label: 'Device & Browser' },
      { key: 'failureReason', label: 'Details / Failure Reason' },
    ]);
  };

  const handleExportLoginPDF = () => {
    exportToPDF(
      'Login Activity Logs Report',
      `Login Logs Report · ${loginLogs.length} Attempt(s)`,
      loginLogs.map(l => ({
        timestamp: fmtDateTime(l.createdAt),
        user: l.userName ? `${l.userName} (${l.email})` : l.email,
        status: l.status,
        ip: l.ipAddress || 'Unknown IP',
        device: l.deviceInfo || 'Unknown Device',
        details: l.failureReason || (l.status === 'SUCCESS' ? 'Successful authentication' : 'Failed attempt'),
      })),
      [
        { key: 'timestamp', label: 'Timestamp', width: '18%' },
        { key: 'user', label: 'User / Account', width: '22%' },
        { key: 'status', label: 'Status', width: '12%' },
        { key: 'ip', label: 'Source IP', width: '14%' },
        { key: 'device', label: 'Device Info', width: '16%' },
        { key: 'details', label: 'Details / Reason', width: '18%' },
      ]
    );
  };

  // Export handlers for Operations Audit Logs
  const handleExportAuditCSV = () => {
    exportToCSV('System_Operations_Audit', auditLogs, [
      { key: 'createdAt', label: 'Timestamp' },
      { key: 'actorName', label: 'User Name' },
      { key: 'actorEmail', label: 'User Email' },
      { key: 'ipAddress', label: 'Source IP' },
      { key: 'action', label: 'Action' },
      { key: 'details', label: 'Details' },
    ]);
  };

  const handleExportAuditPDF = () => {
    exportToPDF(
      'System Operations Audit Trail',
      `System Operations Report · ${auditLogs.length} Event(s)`,
      auditLogs.map(l => ({
        timestamp: fmtDateTime(l.createdAt),
        actor: `${l.actorName} (${l.actorEmail})`,
        ip: l.ipAddress || 'N/A',
        action: l.action.replace(/_/g, ' '),
        details: l.details,
      })),
      [
        { key: 'timestamp', label: 'Timestamp', width: '16%' },
        { key: 'actor', label: 'User / Operator', width: '22%' },
        { key: 'ip', label: 'IP Address', width: '14%' },
        { key: 'action', label: 'Operation Action', width: '18%' },
        { key: 'details', label: 'Change Details', width: '30%' },
      ]
    );
  };

  const clearLoginFilters = () => {
    setLoginSearch('');
    setLoginStatusFilter('');
    setLoginFromDate('');
    setLoginToDate('');
  };

  const clearAuditFilters = () => {
    setAuditSearch('');
    setActionFilter('');
    setActorFilter('');
    setAuditFromDate('');
    setAuditToDate('');
  };

  const hasLoginFilters = loginSearch || loginStatusFilter || loginFromDate || loginToDate;
  const hasAuditFilters = auditSearch || actionFilter || actorFilter || auditFromDate || auditToDate;

  return (
    <div className="space-y-5">
      <SectionTitle
        eyebrow="ENTERPRISE SECURITY & AUDIT SYSTEM"
        title="Audit Trail & Security Logs"
        action={
          <div className="flex items-center gap-2">
            <BrassButton variant="outline" lightText onClick={() => setRefreshKey(k => k + 1)}>
              <RefreshCw size={14} /> Refresh
            </BrassButton>
            {activeTab === 'login_logs' ? (
              <>
                <BrassButton variant="outline" lightText onClick={handleExportLoginCSV}>
                  <Download size={14} /> CSV
                </BrassButton>
                <BrassButton variant="outline" lightText onClick={handleExportLoginPDF}>
                  <FileText size={14} /> PDF
                </BrassButton>
              </>
            ) : (
              <>
                <BrassButton variant="outline" lightText onClick={handleExportAuditCSV}>
                  <Download size={14} /> CSV
                </BrassButton>
                <BrassButton variant="outline" lightText onClick={handleExportAuditPDF}>
                  <FileText size={14} /> PDF
                </BrassButton>
              </>
            )}
          </div>
        }
      />

      {/* Dual Tab Navigation Header */}
      <div className="flex border-b" style={{ borderColor: LINE }}>
        <button
          onClick={() => setActiveTab('login_logs')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'login_logs'
              ? 'border-amber-700 text-amber-900 bg-amber-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
          style={{ fontFamily: 'Georgia, serif' }}
        >
          <LogIn size={16} style={{ color: activeTab === 'login_logs' ? BRASS : 'inherit' }} />
          <span>Login Activity Logs</span>
          <span
            className="ml-1.5 px-2 py-0.5 text-[10px] rounded-full font-mono font-semibold"
            style={{
              background: activeTab === 'login_logs' ? BRASS : '#E2E8F0',
              color: activeTab === 'login_logs' ? INK : '#475569',
            }}
          >
            {loginLogs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('system_operations')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'system_operations'
              ? 'border-amber-700 text-amber-900 bg-amber-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
          style={{ fontFamily: 'Georgia, serif' }}
        >
          <Activity size={16} style={{ color: activeTab === 'system_operations' ? BRASS : 'inherit' }} />
          <span>Operations & System Changes</span>
          <span
            className="ml-1.5 px-2 py-0.5 text-[10px] rounded-full font-mono font-semibold"
            style={{
              background: activeTab === 'system_operations' ? BRASS : '#E2E8F0',
              color: activeTab === 'system_operations' ? INK : '#475569',
            }}
          >
            {auditLogs.length}
          </span>
        </button>
      </div>

      {/* TAB 1: LOGIN ACTIVITY LOGS */}
      {activeTab === 'login_logs' && (
        <div className="space-y-4">
          {/* Filters for Login Logs */}
          <Card className="p-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Search Login Records</label>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    className="ledger-input w-full pl-8 pr-3 py-1.5 text-sm rounded-sm"
                    placeholder="Search user email, IP, device..."
                    value={loginSearch}
                    onChange={e => setLoginSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="min-w-[160px]">
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Login Status</label>
                <select
                  className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
                  value={loginStatusFilter}
                  onChange={e => setLoginStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="SUCCESS">SUCCESS (Authenticated)</option>
                  <option value="FAILED">FAILED (Invalid Credentials)</option>
                  <option value="LOCKED_OUT">LOCKED_OUT (Rate Limited)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">From Date</label>
                <input
                  type="date"
                  className="ledger-input px-2.5 py-1.5 text-sm rounded-sm"
                  value={loginFromDate}
                  onChange={e => setLoginFromDate(e.target.value)}
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">To Date</label>
                <input
                  type="date"
                  className="ledger-input px-2.5 py-1.5 text-sm rounded-sm"
                  value={loginToDate}
                  onChange={e => setLoginToDate(e.target.value)}
                />
              </div>

              {hasLoginFilters && (
                <BrassButton variant="outline" onClick={clearLoginFilters}>
                  <Filter size={13} /> Clear
                </BrassButton>
              )}
            </div>
          </Card>

          {/* Login Logs Table */}
          <Card className="overflow-x-auto">
            {loginLoading ? (
              <div className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
                <RefreshCw size={16} className="animate-spin inline-block mr-2" />
                Loading login activity records…
              </div>
            ) : loginLogs.length === 0 ? (
              <Empty icon={ShieldCheck} text="No login log entries match your specified criteria." />
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider border-b" style={{ color: BRASS_DIM, borderColor: LINE }}>
                    <th className="px-3 py-2.5">Timestamp</th>
                    <th className="px-3 py-2.5">User / Account</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Source IP</th>
                    <th className="px-3 py-2.5">Device & Browser</th>
                    <th className="px-3 py-2.5">Details / Failure Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: LINE }}>
                  {loginLogs.map(log => {
                    let statusBadge = (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-950 text-emerald-300">
                        <CheckCircle2 size={12} /> SUCCESS
                      </span>
                    );
                    if (log.status === 'FAILED') {
                      statusBadge = (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-950 text-red-300">
                          <XCircle size={12} /> FAILED
                        </span>
                      );
                    } else if (log.status === 'LOCKED_OUT') {
                      statusBadge = (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-950 text-amber-300">
                          <Lock size={12} /> LOCKED OUT
                        </span>
                      );
                    }

                    return (
                      <tr key={log.id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap" style={{ color: BRASS_DIM }}>
                          {fmtDateTime(log.createdAt)}
                        </td>
                        <td className="px-3 py-2.5" style={{ color: INK }}>
                          <div className="font-semibold">{log.userName || log.email}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{log.email}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{statusBadge}</td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Globe size={12} className="text-slate-400 shrink-0" />
                            {log.ipAddress || '127.0.0.1'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Laptop size={12} className="text-slate-400 shrink-0" />
                            {log.deviceInfo || 'Unknown Browser'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5" style={{ color: INK }}>
                          <span className={`text-xs ${log.status !== 'SUCCESS' ? 'text-red-700 font-medium' : 'text-slate-600'}`}>
                            {log.failureReason || (log.status === 'SUCCESS' ? 'Authenticated successfully' : 'Login failed')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: SYSTEM OPERATIONS & CHANGES */}
      {activeTab === 'system_operations' && (
        <div className="space-y-4">
          {/* Filters for Operations */}
          <Card className="p-4">
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[180px]">
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Search Operations</label>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    className="ledger-input w-full pl-8 pr-3 py-1.5 text-sm rounded-sm"
                    placeholder="Search details, users, actions..."
                    value={auditSearch}
                    onChange={e => setAuditSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="min-w-[160px]">
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Action Type</label>
                <select
                  className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
                  value={actionFilter}
                  onChange={e => setActionFilter(e.target.value)}
                >
                  <option value="">All Actions</option>
                  {ALL_ACTIONS.map(a => (
                    <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>

              <div className="min-w-[140px]">
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Operator / User</label>
                <input
                  className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
                  placeholder="Filter by user..."
                  value={actorFilter}
                  onChange={e => setActorFilter(e.target.value)}
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">From Date</label>
                <input
                  type="date"
                  className="ledger-input px-2.5 py-1.5 text-sm rounded-sm"
                  value={auditFromDate}
                  onChange={e => setAuditFromDate(e.target.value)}
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">To Date</label>
                <input
                  type="date"
                  className="ledger-input px-2.5 py-1.5 text-sm rounded-sm"
                  value={auditToDate}
                  onChange={e => setAuditToDate(e.target.value)}
                />
              </div>

              {hasAuditFilters && (
                <BrassButton variant="outline" onClick={clearAuditFilters}>
                  <Filter size={13} /> Clear
                </BrassButton>
              )}
            </div>
          </Card>

          {/* Operations Table */}
          <Card className="overflow-x-auto">
            {auditLoading ? (
              <div className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
                <RefreshCw size={16} className="animate-spin inline-block mr-2" />
                Loading system operations audit trail…
              </div>
            ) : auditLogs.length === 0 ? (
              <Empty icon={ShieldCheck} text="No operations or system changes match your specified filters." />
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider border-b" style={{ color: BRASS_DIM, borderColor: LINE }}>
                    <th className="px-3 py-2.5">Timestamp</th>
                    <th className="px-3 py-2.5">Operator (User)</th>
                    <th className="px-3 py-2.5">Source IP</th>
                    <th className="px-3 py-2.5">Action Executed</th>
                    <th className="px-3 py-2.5">Operation Details & System Changes</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: LINE }}>
                  {auditLogs.map(log => {
                    const col = ACTION_COLORS[log.action] || { bg: '#1A2035', text: '#94A3B8' };
                    const icon = ACTION_ICONS[log.action] || <ShieldCheck size={13} />;
                    return (
                      <tr key={log.id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap" style={{ color: BRASS_DIM }}>
                          {fmtDateTime(log.createdAt)}
                        </td>
                        <td className="px-3 py-2.5" style={{ color: INK }}>
                          <div className="font-semibold">{log.actorName}</div>
                          <div className="text-[11px] text-slate-500">{log.actorEmail}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap text-slate-600">
                          {log.ipAddress || '127.0.0.1'}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold"
                            style={{ background: col.bg, color: col.text }}
                          >
                            {icon}
                            {log.action.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5" style={{ color: INK }}>
                          <span className="text-xs">{log.details}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

