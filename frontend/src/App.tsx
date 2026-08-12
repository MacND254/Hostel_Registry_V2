import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from './context/AuthContext';
import { Login } from './components/Login';
import { LandingPage } from './components/LandingPage';
import { StudentPortal } from './components/StudentPortal';
import { Header } from './components/Header';
import { Overview } from './components/Overview';
import { BlocksModule } from './components/Blocks';
import { Residents } from './components/Residents';
import { Gate } from './components/Gate';
import { RollCall } from './components/RollCall';
import { Complaints } from './components/Complaints';
import { AnnouncementsModule } from './components/Announcements';
import { VisitorsModule } from './components/Visitors';
import { AuditLogsModule } from './components/AuditLogs';
import { ReportsModule } from './components/Reports';
import { UsersModule } from './components/Users';
import { UserProfileModal } from './components/UserProfileModal';
import { Footer } from './components/Footer';
import { api, Student, GateLog, RollCallSession, Complaint } from './api/client';
import { INK, PAPER, BRASS, BRASS_DIM } from './components/UI';
import { Home, Building2, Users, LogOut, ClipboardList, MessageSquareWarning, ShieldCheck, Bell, UserCheck, History, FileBarChart, Loader2 } from 'lucide-react';

const ALL_TABS = [
  { id: 'dashboard',     label: 'Overview',        icon: Home                  },
  { id: 'blocks',        label: 'Hostel Blocks',   icon: Building2             },
  { id: 'students',      label: 'Residents',       icon: Users                 },
  { id: 'gate',          label: 'Check In / Out',  icon: LogOut                },
  { id: 'rollcall',      label: 'Roll Call',       icon: ClipboardList         },
  { id: 'complaints',    label: 'Complaints',      icon: MessageSquareWarning  },
  { id: 'announcements', label: 'Noticeboard',     icon: Bell                  },
  { id: 'visitors',      label: 'Visitors',        icon: UserCheck             },
  { id: 'reports',       label: 'Reports',         icon: FileBarChart          },
  { id: 'audit',         label: 'Audit Trail',     icon: History               },
  { id: 'users',         label: 'Users (RBAC)',    icon: ShieldCheck           },
];

export function AppContent() {
  const { user, token, permissions, login, loading: authLoading } = useAuth();
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);
  const [studentSessionLoading, setStudentSessionLoading] = useState(true);
  const [tab, setTab] = useState('dashboard');
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students,   setStudents]   = useState<Student[] | null>(null);
  const [logs,       setLogs]       = useState<GateLog[] | null>(null);
  const [rollcalls,  setRollcalls]  = useState<RollCallSession[] | null>(null);
  const [complaints, setComplaints] = useState<Complaint[] | null>(null);

  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAdminDesktop = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('adminDesktop') === '1';
  }, []);

  // Navigation tabs driven entirely from server-assigned permissions
  const visibleTabs = useMemo(() => {
    if (!user) return [];
    // super_admin always gets everything regardless
    if (user.role === 'super_admin') return ALL_TABS;
    // Everyone else: filter tabs by their permissions array
    return ALL_TABS.filter((t) => permissions.includes(t.id as any));
  }, [user, permissions]);

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      setBusy(true);
      const [stuRes, logRes, rcRes, cmpRes] = await Promise.all([
        api.getStudents(),
        api.getGateLogs(),
        api.getRollCalls(),
        api.getComplaints(),
      ]);
      setStudents(stuRes);
      setLogs(logRes);
      setRollcalls(rcRes);
      setComplaints(cmpRes);
    } catch (err: any) {
      console.error('Error fetching data:', err);
      setError(err.message || 'Failed to load registry data');
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => {
    if (user && token) fetchData();
  }, [user, token, fetchData]);

  useEffect(() => {
    if (authLoading) return;
    if (isAdminDesktop || user || token || activeStudent) {
      setStudentSessionLoading(false);
      return;
    }

    const storedStudentToken = localStorage.getItem('hostel_resident_token');
    if (!storedStudentToken) {
      setStudentSessionLoading(false);
      return;
    }

    let cancelled = false;
    setStudentSessionLoading(true);
    api.getStudentMe()
      .then(({ student }) => {
        if (!cancelled) setActiveStudent(student);
      })
      .catch(() => {
        localStorage.removeItem('hostel_resident_token');
      })
      .finally(() => {
        if (!cancelled) setStudentSessionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeStudent, authLoading, isAdminDesktop, token, user]);

  const statusByStudent = useMemo(() => {
    const map: Record<string, GateLog> = {};
    if (!logs) return map;
    const sorted = [...logs].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
    for (const l of sorted) map[l.studentId] = l;
    return map;
  }, [logs]);

  // ── Auth loading ──
  if (authLoading || studentSessionLoading) {
    return (
      <div style={{ background: INK, minHeight: '100vh' }} className="flex items-center justify-center">
        <div className="flex items-center gap-3 text-[#D8CCA9]">
          <Loader2 className="animate-spin" size={24} />
          <span style={{ fontFamily: 'Georgia, serif' }}>Opening the registry…</span>
        </div>
      </div>
    );
  }

  // Admin-only desktop app entry
  if (isAdminDesktop && (!user || !token)) {
    return <Login />;
  }

  // Public web landing page with staff and resident access
  if (!user || !token) {
    if (activeStudent) {
      return <StudentPortal student={activeStudent} onLogout={() => setActiveStudent(null)} />;
    }

    return (
      <LandingPage
        onLoginSuccess={(tok, u) => login(tok, u)}
        onStudentLoginSuccess={(student) => setActiveStudent(student)}
      />
    );
  }

  const dataLoading = students === null || logs === null || rollcalls === null || complaints === null;
  if (dataLoading) {
    return (
      <div style={{ background: INK, minHeight: '100vh' }} className="flex items-center justify-center flex-col gap-3">
        <div className="flex items-center gap-3 text-[#D8CCA9]">
          <Loader2 className="animate-spin" size={24} />
          <span style={{ fontFamily: 'Georgia, serif' }}>Fetching logbook records from server…</span>
        </div>
        {error && <div className="text-xs text-red-400 max-w-sm text-center font-mono">{error}</div>}
      </div>
    );
  }

  // ── Mutators ──
  const handleAddStudent = async (d: Omit<Student, 'id'>) => {
    const s = await api.createStudent(d);
    setStudents((p) => (p ? [...p, s] : [s]));
  };
  const handleUpdateStudent = async (id: string, d: Partial<Student>) => {
    const s = await api.updateStudent(id, d);
    setStudents((p) =>
      p
        ? p.map((x) =>
            x.id === id
              ? {
                  ...x,
                  ...d,
                  ...s,
                  gender: s.gender ?? d.gender ?? x.gender,
                }
              : x
          )
        : [s]
    );
  };
  const handleDeleteStudent = async (id: string) => { await api.deleteStudent(id); setStudents(p => p ? p.filter(x => x.id !== id) : []); };
  const handleLogGateAction = async (a: { studentId: string; type: 'IN' | 'OUT'; reason?: string; destination?: string; expectedReturn?: string }) => { const l = await api.createGateLog(a); setLogs(p => p ? [...p, l] : [l]); };
  const handleSaveRollCall  = async (s: { block: string; date?: string; records: Record<string, string> }) => { const r = await api.createRollCall(s); setRollcalls(p => p ? [r, ...p] : [r]); };
  const handleAddComplaint  = async (c: { studentId: string; category: string; priority: string; description: string }) => { const n = await api.createComplaint(c); setComplaints(p => p ? [n, ...p] : [n]); };
  const handleUpdateComplaint = async (id: string, u: { status?: string; response?: string }) => { const n = await api.updateComplaint(id, u); setComplaints(p => p ? p.map(c => c.id === id ? n : c) : [n]); };
  const handleSyncRegistration = async () => {
    const summary = await api.syncStudentRegistration({ createAccounts: true });
    await fetchData();
    return summary;
  };

  return (
    <div style={{ background: INK, minHeight: '100vh', fontFamily: "'Segoe UI', system-ui, sans-serif" }} className="flex flex-col">
      {/* ── Top brand header ── */}
      <Header
        busy={busy}
        population={students?.length}
        onOpenProfile={() => setProfileOpen(true)}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
      />

      {/* ── Mobile Navigation Drawer ── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          {/* Drawer Sidebar */}
          <div
            style={{ background: '#17232F', borderRight: `1px solid ${BRASS_DIM}` }}
            className="relative w-64 max-w-[80vw] h-full p-4 flex flex-col justify-between shadow-2xl z-50 animate-in slide-in-from-left duration-200"
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-3 px-2" style={{ color: BRASS }}>
                Navigation Modules
              </div>
              <div className="space-y-1">
                {visibleTabs.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => {
                        setTab(t.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-medium transition-colors ${
                        active
                          ? 'bg-amber-900/40 text-amber-300 font-bold border-l-2 border-amber-500'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon size={16} className={active ? 'text-amber-400' : 'text-slate-400'} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-500 font-mono text-center">
              Hostel Registry v2.4
            </div>
          </div>
        </div>
      )}

      {/* ── Compact Horizontal Navigation Bar (Desktop & Tablet) ── */}
      <nav
        style={{ borderBottom: `1px solid rgba(176,129,46,0.25)`, background: 'rgba(15,23,32,0.6)' }}
        className="sticky top-[45px] z-20 px-2 sm:px-4 hidden md:block"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-center gap-1 overflow-x-auto scrollbar-none">
          {visibleTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-all duration-150 relative cursor-pointer hover:text-amber-300"
                style={{
                  color: active ? BRASS : '#9FAAB4',
                  fontWeight: active ? 700 : 500,
                  background: active ? 'rgba(176,129,46,0.08)' : 'transparent',
                  borderBottom: active ? `2px solid ${BRASS}` : '2px solid transparent',
                  marginBottom: '-1px',
                }}
              >
                <Icon size={14} className={active ? 'text-amber-400' : 'text-slate-400'} />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── Main content area ── */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 py-6 pb-16 flex-1 w-full">
        {tab === 'dashboard'     && <Overview students={students} logs={logs} rollcalls={rollcalls} complaints={complaints} statusByStudent={statusByStudent} onNav={setTab} />}
        {tab === 'blocks'        && <BlocksModule students={students} />}
        {tab === 'students'      && <Residents students={students} statusByStudent={statusByStudent} onAdd={handleAddStudent} onUpdate={handleUpdateStudent} onDelete={handleDeleteStudent} onSyncRegistration={user?.role === 'super_admin' || user?.role === 'admin' ? handleSyncRegistration : undefined} />}
        {tab === 'gate'          && <Gate students={students} logs={logs} statusByStudent={statusByStudent} onLogAction={handleLogGateAction} onRefreshData={fetchData} />}
        {tab === 'rollcall'      && <RollCall students={students} rollcalls={rollcalls} statusByStudent={statusByStudent} onSaveRollCall={handleSaveRollCall} />}
        {tab === 'complaints'    && <Complaints students={students} complaints={complaints} onAddComplaint={handleAddComplaint} onUpdateComplaint={handleUpdateComplaint} />}
        {tab === 'announcements' && <AnnouncementsModule />}
        {tab === 'visitors'      && <VisitorsModule />}
        {tab === 'reports'       && <ReportsModule students={students} logs={logs} rollcalls={rollcalls} complaints={complaints} statusByStudent={statusByStudent} />}
        {tab === 'audit'         && <AuditLogsModule />}
        {tab === 'users'         && <UsersModule />}
      </main>

      {/* ── Footer ── */}
      <Footer />

      {/* ── Profile Modal ── */}
      {profileOpen && <UserProfileModal onClose={() => setProfileOpen(false)} />}
    </div>
  );
}

export default AppContent;
