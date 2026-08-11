import React, { useState, useEffect } from 'react';
import { Student, GateLog, RollCallSession, Complaint, Announcement, api } from '../api/client';
import { SectionTitle, Card, Stamp, StatusPill, INK, BRASS, BRASS_DIM, STAMP_RED, LINE, fmtDateTime, fmtDate, Empty } from './UI';
import { Users, LogOut, AlertTriangle, ClipboardList, CheckCircle2, Megaphone, Bell, ArrowRight, LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface OverviewProps {
  students: Student[];
  logs: GateLog[];
  rollcalls: RollCallSession[];
  complaints: Complaint[];
  statusByStudent: Record<string, GateLog>;
  onNav: (tab: string) => void;
}

export const Overview: React.FC<OverviewProps> = ({
  students,
  logs,
  rollcalls,
  complaints,
  statusByStudent,
  onNav,
}) => {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    api.getAnnouncements()
      .then(setAnnouncements)
      .catch((err) => console.error('Failed to fetch overview announcements:', err));
  }, []);

  const outCount = students.filter((s) => statusByStudent[s.id]?.type === "OUT").length;
  const openComplaints = complaints.filter((c) => c.status !== "Resolved").length;
  const lastRC = [...rollcalls].sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime())[0];

  const lastRCPresentPct = lastRC && Object.keys(lastRC.records).length > 0
    ? Math.round((Object.values(lastRC.records).filter((v) => v === "Present").length / Object.values(lastRC.records).length) * 100)
    : null;

  const recentLogs = [...logs].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 6);
  const recentAnnouncements = announcements.slice(0, 3);

  // Filter top urgent banner: if targetBlock is a specific block, show as urgent at top only to that block's manager or admins
  const urgentAnnouncement = announcements.find((a) => {
    if (a.category !== 'Urgent') return false;
    if (!a.targetBlock || a.targetBlock === 'All') return true;
    const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';
    const isBlockManager = user?.assignedBlock === a.targetBlock || (user?.role === 'hostel_manager' && user?.assignedBlock === a.targetBlock);
    return isAdmin || isBlockManager;
  });

  return (
    <div className="space-y-5">
      <SectionTitle title="Overview" />

      {/* Urgent Notice Banner integrated into Overview */}
      {urgentAnnouncement && (
        <Card className="p-3 bg-amber-900/10 border-l-4 border-amber-600 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Megaphone size={18} className="text-amber-700 animate-pulse flex-shrink-0" />
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 mr-2">[URGENT NOTICE]</span>
              <strong className="text-sm text-slate-900">{urgentAnnouncement.title}</strong>
              <span className="text-xs text-slate-600 ml-2 hidden sm:inline">— {urgentAnnouncement.content.slice(0, 80)}…</span>
            </div>
          </div>
          <button
            onClick={() => onNav('announcements')}
            className="text-xs font-bold text-amber-900 hover:underline inline-flex items-center gap-1 flex-shrink-0"
          >
            View Noticeboard <ArrowRight size={13} />
          </button>
        </Card>
      )}

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Residents on roll" value={students.length} icon={Users} onClick={() => onNav("students")} />
        <StatCard label="Currently out" value={outCount} icon={LogOut} tone={outCount > 0 ? "amber" : "default"} onClick={() => onNav("gate")} />
        <StatCard label="Open complaints" value={openComplaints} icon={AlertTriangle} tone={openComplaints > 0 ? "red" : "default"} onClick={() => onNav("complaints")} />
        <StatCard
          label="Noticeboard"
          value={`${announcements.length} Notices`}
          sub="Broadcast board"
          icon={Bell}
          onClick={() => onNav("announcements")}
        />
      </div>

      {/* Three Column Overview Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Latest Announcements Widget */}
        <Card className="p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 border-b pb-2" style={{ borderColor: LINE }}>
              <h3 style={{ fontFamily: "Georgia, serif", color: INK }} className="font-bold text-sm flex items-center gap-1.5">
                <Bell size={15} style={{ color: BRASS }} /> Latest Notices
              </h3>
              <button onClick={() => onNav("announcements")} className="text-xs text-amber-800 hover:underline font-semibold">
                View all ({announcements.length})
              </button>
            </div>
            {recentAnnouncements.length === 0 ? (
              <Empty icon={Bell} text="No broadcast notices yet." />
            ) : (
              <ul className="divide-y" style={{ borderColor: LINE }}>
                {recentAnnouncements.map((a) => (
                  <li key={a.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-bold text-xs line-clamp-1" style={{ color: INK }}>
                        {a.title}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 flex-shrink-0">
                        {a.category}
                      </span>
                    </div>
                    <p className="text-xs line-clamp-2 text-slate-600 mb-1">
                      {a.content}
                    </p>
                    <div className="text-[10px] font-mono text-slate-500">
                      {fmtDate(a.createdAt)} · Target: {a.targetBlock}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {/* Gate Movement Widget */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3 border-b pb-2" style={{ borderColor: LINE }}>
            <h3 style={{ fontFamily: "Georgia, serif", color: INK }} className="font-bold text-sm flex items-center gap-1.5">
              <LogOut size={15} style={{ color: BRASS }} /> Gate Activity
            </h3>
            <button onClick={() => onNav("gate")} className="text-xs text-amber-800 hover:underline font-semibold">
              Full Gate Log
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <Empty icon={LogOut} text="No gate activity logged." />
          ) : (
            <ul className="divide-y" style={{ borderColor: LINE }}>
              {recentLogs.slice(0, 4).map((l) => {
                const s = students.find((x) => x.id === l.studentId);
                return (
                  <li key={l.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold" style={{ color: INK }}>
                        {s?.name ?? "Unknown"}
                      </span>
                      <div className="text-[11px] font-mono text-slate-500">
                        {s?.rollNo} · {l.reason || "—"}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <Stamp text={l.type} tone={l.type === "OUT" ? "red" : "green"} />
                      <div className="text-[10px] mt-0.5 font-mono text-slate-500">
                        {fmtDateTime(l.time)}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Complaints Widget */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3 border-b pb-2" style={{ borderColor: LINE }}>
            <h3 style={{ fontFamily: "Georgia, serif", color: INK }} className="font-bold text-sm flex items-center gap-1.5">
              <AlertTriangle size={15} style={{ color: BRASS }} /> Open Complaints
            </h3>
            <button onClick={() => onNav("complaints")} className="text-xs text-amber-800 hover:underline font-semibold">
              View All
            </button>
          </div>
          {complaints.filter((c) => c.status !== "Resolved").length === 0 ? (
            <Empty icon={CheckCircle2} text="No unresolved complaints." />
          ) : (
            <ul className="divide-y" style={{ borderColor: LINE }}>
              {complaints
                .filter((c) => c.status !== "Resolved")
                .slice(0, 4)
                .map((c) => {
                  const s = students.find((x) => x.id === c.studentId);
                  return (
                    <li key={c.id} className="py-2 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold" style={{ color: INK }}>
                          {c.category}
                        </span>
                        <StatusPill status={c.status} />
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s?.name} · {s?.block} Room {s?.room}
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = "default",
  onClick,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  tone?: "red" | "amber" | "default";
  onClick: () => void;
}) {
  const color = tone === "red" ? STAMP_RED : tone === "amber" ? BRASS : INK;
  return (
    <button onClick={onClick} className="text-left w-full">
      <Card className="p-3.5 h-full hover:shadow-md transition-all cursor-pointer border hover:border-amber-600">
        <div className="flex items-center justify-between mb-2">
          <Icon size={16} style={{ color }} />
        </div>
        <div style={{ color, fontFamily: "Georgia, serif" }} className="text-xl sm:text-2xl font-bold leading-none">
          {value}
        </div>
        <div style={{ color: INK }} className="text-xs mt-1.5 font-medium truncate">
          {label}
        </div>
        {sub && <div style={{ color: BRASS_DIM }} className="text-[10px] mt-0.5 truncate">{sub}</div>}
      </Card>
    </button>
  );
}
