import React, { useEffect, useMemo, useState } from 'react';
import {
  Announcement,
  BookingBlockOption,
  BookingOptions,
  BookingRequest,
  Complaint,
  GateLog,
  LeaveRequest,
  Student,
  api,
} from '../api/client';
import { BRASS, BRASS_DIM, INK, LINE, PAPER, STAMP_GREEN, STAMP_RED } from './UI';
import {
  AlertCircle,
  BedDouble,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  DoorOpen,
  Home,
  Loader2,
  LogOut,
  MessageSquareWarning,
  Send,
  User,
} from 'lucide-react';

interface StudentPortalProps {
  student: Student;
  onLogout: () => void;
}

type ResidentTab = 'home' | 'booking' | 'leave' | 'complaints' | 'notices';

export const StudentPortal: React.FC<StudentPortalProps> = ({ student, onLogout }) => {
  const [profile, setProfile] = useState<Student>(student);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [bookingOptions, setBookingOptions] = useState<BookingOptions | null>(null);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [gateLogs, setGateLogs] = useState<GateLog[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [tab, setTab] = useState<ResidentTab>('home');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedBedId, setSelectedBedId] = useState('');
  const [bookingNote, setBookingNote] = useState('');
  const [leaveForm, setLeaveForm] = useState({
    requestType: 'Leave' as 'Leave' | 'Checkout',
    reason: '',
    destination: '',
    fromDate: '',
    toDate: '',
    expectedReturn: '',
  });
  const [complaintForm, setComplaintForm] = useState({
    category: 'Maintenance',
    priority: 'Normal',
    description: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, options, bookingData, leaveData, gateData, complaintData, noticeData] = await Promise.all([
        api.getStudentMe(),
        api.getStudentBookingOptions(),
        api.getStudentBookings(),
        api.getStudentLeaveRequests(),
        api.getStudentGateLogs(),
        api.getStudentComplaints(),
        api.getStudentAnnouncements(),
      ]);
      setProfile(me.student);
      setPermissions(me.permissions || []);
      setBookingOptions(options);
      setBookings(bookingData);
      setLeaveRequests(leaveData);
      setGateLogs(gateData);
      setComplaints(complaintData);
      setNotices(noticeData);
    } catch (err: any) {
      setError(err.message || 'Could not load resident portal data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setProfile(student);
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id]);

  const currentGateStatus = useMemo(() => {
    return [...gateLogs].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())[0];
  }, [gateLogs]);

  const currentBed = bookingOptions?.currentBed || null;

  const handleLogout = () => {
    localStorage.removeItem('hostel_resident_token');
    onLogout();
  };

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBedId) {
      setError('Select an available bed first.');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.createStudentBooking({ bedId: selectedBedId, requestNote: bookingNote.trim() });
      setSelectedBedId('');
      setBookingNote('');
      setMessage('Bed booking submitted and your resident record was updated.');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Could not submit booking.');
    } finally {
      setBusy(false);
    }
  };

  const submitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.reason.trim() || !leaveForm.destination.trim()) {
      setError('Reason and destination are required.');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.createStudentLeaveRequest(leaveForm);
      setLeaveForm({ requestType: 'Leave', reason: '', destination: '', fromDate: '', toDate: '', expectedReturn: '' });
      setMessage('Leave or checkout request submitted.');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Could not submit leave request.');
    } finally {
      setBusy(false);
    }
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintForm.description.trim()) {
      setError('Complaint description is required.');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.createStudentComplaint({
        category: complaintForm.category,
        priority: complaintForm.priority,
        description: complaintForm.description.trim(),
      });
      setComplaintForm({ category: 'Maintenance', priority: 'Normal', description: '' });
      setMessage('Complaint filed successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Could not file complaint.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center" style={{ background: INK, color: PAPER }}>
        <div className="flex items-center gap-3">
          <Loader2 className="animate-spin" size={22} />
          <span className="font-serif">Opening resident portal...</span>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col" style={{ background: INK, color: PAPER }}>
      <header className="sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md" style={{ borderColor: BRASS_DIM, background: 'rgba(28,43,57,0.96)' }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm text-xs font-bold" style={{ background: BRASS, color: INK }}>HR</span>
            <div>
              <h1 className="font-serif text-lg font-bold">Resident Portal</h1>
              <p className="text-[11px]" style={{ color: '#D8CCA9' }}>{profile.name} - {profile.rollNo}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="inline-flex items-center gap-2 rounded-sm border px-3 py-2 text-xs font-bold" style={{ borderColor: BRASS_DIM, color: BRASS }}>
            <LogOut size={14} /> Exit
          </button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-5 px-4 py-6 lg:grid-cols-[230px_1fr]">
        <aside className="space-y-2">
          <ResidentNav active={tab} setActive={setTab} />
          <InfoCard title="Resident Record">
            <InfoRow label="Block" value={profile.block || 'Unassigned'} />
            <InfoRow label="Room" value={profile.room || 'Unassigned'} />
            <InfoRow label="Bed" value={currentBed?.bedNumber || 'No bed assigned'} />
            <InfoRow label="Gate Status" value={currentGateStatus?.type || 'No movement'} />
            <InfoRow label="Modules" value={`${permissions.length || 5} available`} />
          </InfoCard>
        </aside>

        <section className="space-y-4">
          {error && <PortalNotice tone="red" text={error} />}
          {message && <PortalNotice tone="green" text={message} />}

          {tab === 'home' && (
            <div className="grid gap-4 md:grid-cols-2">
              <StatPanel icon={User} label="Current Allocation" value={`${profile.block || 'No block'} / Room ${profile.room || 'N/A'}`} />
              <StatPanel icon={DoorOpen} label="Gate Status" value={currentGateStatus ? `${currentGateStatus.type} - ${formatDate(currentGateStatus.time)}` : 'No movement recorded'} />
              <HistoryPanel title="Recent Booking Activity" items={bookings.slice(0, 4).map((b) => `${b.status}: ${b.blockName} Room ${b.roomNumber} Bed ${b.bedNumber}`)} />
              <HistoryPanel title="Latest Notices" items={notices.slice(0, 4).map((n) => `${n.category}: ${n.title}`)} />
            </div>
          )}

          {tab === 'booking' && (
            <Panel title="Book Bed, Room, And Block">
              <form onSubmit={submitBooking} className="space-y-4">
                <div className="text-xs text-slate-600 mb-1 font-medium">
                  Available blocks tailored for resident gender: <strong className="text-amber-900 font-bold">{profile.gender || 'Male'}</strong>
                </div>
                <BlockCarousel
                  blocks={(bookingOptions?.blocks ?? []).filter((block) => {
                    const residentGender = (profile.gender || 'Male').toLowerCase();
                    const isMaleResident = !/female|girl|women/i.test(residentGender);
                    const blockGender = (block.gender || '').toLowerCase();
                    const isCoEd = /co-ed|coed|all/i.test(blockGender);
                    const isMaleBlock = /boys|male|men/i.test(blockGender);
                    const isFemaleBlock = /girls|female|women/i.test(blockGender);
                    return isMaleResident ? (isMaleBlock || isCoEd) : (isFemaleBlock || isCoEd);
                  })}
                  selectedBedId={selectedBedId}
                  onSelect={setSelectedBedId}
                />
                <textarea
                  value={bookingNote}
                  onChange={(e) => setBookingNote(e.target.value)}
                  rows={2}
                  className="ledger-input w-full rounded-sm px-3 py-2 text-sm"
                  placeholder="Optional booking note / special request..."
                />
                <SubmitButton busy={busy} label="Submit Booking" />
              </form>
              <RequestList requests={bookings.map((b) => `${b.status}: ${b.blockName} / Room ${b.roomNumber} / ${b.bedNumber}`)} empty="No booking activity yet." />
            </Panel>
          )}

          {tab === 'leave' && (
            <Panel title="Leave And Checkout Requests">
              <form onSubmit={submitLeave} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormGroup label="Request Type *">
                    <Select
                      value={leaveForm.requestType}
                      onChange={(value) => setLeaveForm((f) => ({ ...f, requestType: value as 'Leave' | 'Checkout' }))}
                      options={['Leave', 'Checkout']}
                    />
                  </FormGroup>

                  <FormGroup label="Destination Address *">
                    <Input
                      value={leaveForm.destination}
                      onChange={(value) => setLeaveForm((f) => ({ ...f, destination: value }))}
                      placeholder="e.g. Home, Hometown address..."
                    />
                  </FormGroup>

                  <FormGroup label="Leave Start Date (From Date) *">
                    <Input
                      type="date"
                      value={leaveForm.fromDate}
                      onChange={(value) => setLeaveForm((f) => ({ ...f, fromDate: value }))}
                      placeholder="Select leave start date"
                    />
                  </FormGroup>

                  <FormGroup label="Leave End Date (To Date) *">
                    <Input
                      type="date"
                      value={leaveForm.toDate}
                      onChange={(value) => setLeaveForm((f) => ({ ...f, toDate: value }))}
                      placeholder="Select leave end date"
                    />
                  </FormGroup>

                  <FormGroup label="Expected Return Date & Time *">
                    <Input
                      type="datetime-local"
                      value={leaveForm.expectedReturn}
                      onChange={(value) => setLeaveForm((f) => ({ ...f, expectedReturn: value }))}
                      placeholder="Select expected return date & time"
                    />
                  </FormGroup>

                  <FormGroup label="Reason for Request *">
                    <Input
                      value={leaveForm.reason}
                      onChange={(value) => setLeaveForm((f) => ({ ...f, reason: value }))}
                      placeholder="e.g. Family function, weekend trip..."
                    />
                  </FormGroup>
                </div>

                <SubmitButton busy={busy} label="Submit Request" />
              </form>

              <div className="mt-6 border-t pt-4" style={{ borderColor: LINE }}>
                <h3 className="font-bold text-sm mb-2" style={{ color: INK }}>Submitted Request History</h3>
                <RequestList
                  requests={leaveRequests.map(
                    (r) => `${r.status}: ${r.requestType} to ${r.destination || 'N/A'} [Leave Start: ${r.fromDate || 'N/A'} → Leave End: ${r.toDate || 'N/A'} | Expected Return: ${r.expectedReturn ? formatDate(r.expectedReturn) : 'N/A'}]`
                  )}
                  empty="No leave or checkout requests submitted yet."
                />
              </div>
            </Panel>
          )}

          {tab === 'complaints' && (
            <Panel title="File Complaint">
              <form onSubmit={submitComplaint} className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <Select value={complaintForm.category} onChange={(value) => setComplaintForm((f) => ({ ...f, category: value }))} options={['Maintenance', 'Electrical', 'Plumbing', 'Internet', 'Security', 'Other']} />
                  <Select value={complaintForm.priority} onChange={(value) => setComplaintForm((f) => ({ ...f, priority: value }))} options={['Normal', 'High']} />
                </div>
                <textarea
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm((f) => ({ ...f, description: e.target.value }))}
                  rows={5}
                  className="ledger-input w-full rounded-sm px-3 py-2 text-sm"
                  placeholder="Describe the complaint"
                />
                <SubmitButton busy={busy} label="File Complaint" />
              </form>
              <RequestList requests={complaints.map((c) => `${c.status}: ${c.category} - ${c.description}`)} empty="No complaints filed yet." />
            </Panel>
          )}

          {tab === 'notices' && (
            <Panel title="Noticeboard">
              {notices.length === 0 ? (
                <EmptyText text="No notices available for your block." />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {notices.map((notice) => (
                    <article key={notice.id} className="rounded-sm border p-4" style={{ borderColor: LINE, background: '#FFFDF7', color: INK }}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold">{notice.title}</h3>
                        <span className="text-[10px] font-bold uppercase" style={{ color: BRASS_DIM }}>{notice.category}</span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{notice.content}</p>
                      <p className="mt-3 text-[10px] text-slate-500">{formatDate(notice.createdAt)}</p>
                    </article>
                  ))}
                </div>
              )}
            </Panel>
          )}
        </section>
      </div>

      {/* Resident Portal Footer */}
      <footer
        className="mt-auto border-t px-4 py-5"
        style={{ borderColor: 'rgba(176,129,46,0.25)', background: 'rgba(10,16,22,0.5)' }}
      >
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]" style={{ color: '#9FAAB4' }}>
          {/* Left – branding */}
          <div className="flex items-center gap-2">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-xs text-[10px] font-bold"
              style={{ background: BRASS, color: INK }}
            >
              HR
            </span>
            <span className="font-semibold text-sm" style={{ fontFamily: 'Georgia, serif', color: PAPER }}>
              Hostel Registry
            </span>
            <span className="opacity-60">— Resident Portal</span>
          </div>

          {/* Centre – resident info */}
          <div className="flex items-center gap-3 opacity-75">
            <span className="flex items-center gap-1">
              <User size={12} style={{ color: BRASS }} /> {profile.name}
            </span>
            <span className="opacity-50">·</span>
            <span>{profile.rollNo}</span>
            <span className="opacity-50">·</span>
            <span>{profile.block || 'No Block'} / Room {profile.room || 'N/A'}</span>
          </div>

          {/* Right – version & copyright */}
          <div className="opacity-75 text-center sm:text-right">
            v1.2 &nbsp;·&nbsp; &copy; {new Date().getFullYear()} Hostel Registry. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
};

function ResidentNav({ active, setActive }: { active: ResidentTab; setActive: (tab: ResidentTab) => void }) {
  const items: Array<{ id: ResidentTab; label: string; icon: React.ElementType }> = [
    { id: 'home', label: 'Overview', icon: Home },
    { id: 'booking', label: 'Booking', icon: BedDouble },
    { id: 'leave', label: 'Leave / Checkout', icon: ClipboardList },
    { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning },
    { id: 'notices', label: 'Noticeboard', icon: Bell },
  ];

  return (
    <nav className="rounded-sm border p-2" style={{ borderColor: BRASS_DIM, background: 'rgba(15,23,42,0.55)' }}>
      {items.map((item) => {
        const Icon = item.icon;
        const selected = active === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActive(item.id)}
            className="mb-1 flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs font-bold transition"
            style={selected ? { background: 'rgba(176,129,46,0.24)', color: '#FCD34D' } : { color: '#D8CCA9' }}
          >
            <Icon size={15} /> {item.label}
          </button>
        );
      })}
    </nav>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-sm border p-4" style={{ borderColor: BRASS_DIM, background: 'rgba(15,23,42,0.55)' }}>
      <h2 className="font-serif text-sm font-bold" style={{ color: PAPER }}>{title}</h2>
      <div className="mt-3 space-y-2">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-xs">
      <span style={{ color: '#94A3B8' }}>{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}

function StatPanel({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="rounded-sm border p-5" style={{ borderColor: LINE, background: PAPER, color: INK }}>
      <Icon size={19} style={{ color: BRASS }} />
      <div className="mt-4 text-xs font-bold uppercase tracking-[0.12em]" style={{ color: BRASS_DIM }}>{label}</div>
      <div className="mt-1 font-serif text-xl font-bold">{value}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-sm border p-5" style={{ borderColor: LINE, background: PAPER, color: INK }}>
      <h2 className="mb-4 font-serif text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function HistoryPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <Panel title={title}>
      <RequestList requests={items} empty="No records yet." />
    </Panel>
  );
}
function BlockCarousel({ blocks, selectedBedId, onSelect }: {
  blocks: BookingBlockOption[];
  selectedBedId: string;
  onSelect: (bedId: string) => void;
}) {
  const [activeIndex, setActiveIndex] = React.useState(0);

  if (blocks.length === 0) {
    return (
      <div className="rounded-sm border px-4 py-8 text-center text-sm text-slate-500" style={{ borderColor: LINE }}>
        No available blocks match your gender profile.
      </div>
    );
  }

  const currentBlock = blocks[activeIndex];
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < blocks.length - 1;

  return (
    <div className="space-y-3">
      {/* Block navigator header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: BRASS_DIM }}>
          Block <span className="font-bold text-sm" style={{ color: INK }}>{activeIndex + 1}</span>
          <span style={{ color: BRASS_DIM }}>of</span>
          <span className="font-bold text-sm" style={{ color: INK }}>{blocks.length}</span>
        </div>

        {/* Dot indicators */}
        <div className="flex items-center gap-1.5">
          {blocks.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActiveIndex(i)}
              className="rounded-full transition-all"
              style={{
                width: i === activeIndex ? 18 : 8,
                height: 8,
                background: i === activeIndex ? BRASS : '#CBD5E1',
              }}
              title={`Go to ${blocks[i].name}`}
            />
          ))}
        </div>

        {/* Prev / Next arrows */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            className="p-1.5 rounded border transition disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ borderColor: LINE, background: '#FFF', color: INK }}
            title="Previous block"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => setActiveIndex((i) => Math.min(blocks.length - 1, i + 1))}
            className="p-1.5 rounded border transition disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ borderColor: LINE, background: '#FFF', color: INK }}
            title="Next block"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Current block */}
      <BlockBookingPicker
        key={currentBlock.id}
        block={currentBlock}
        selectedBedId={selectedBedId}
        onSelect={onSelect}
      />
    </div>
  );
}

function BlockBookingPicker({ block, selectedBedId, onSelect }: { block: BookingBlockOption; selectedBedId: string; onSelect: (bedId: string) => void }) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const scrollLeft = () => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: -260, behavior: 'smooth' });
  };

  const scrollRight = () => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: 260, behavior: 'smooth' });
  };

  return (
    <div className="rounded-sm border p-4" style={{ borderColor: LINE, background: '#FFFDF7' }}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-base" style={{ color: INK }}>{block.name}</h3>
          <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border" style={{ background: 'rgba(176,129,46,0.12)', color: BRASS_DIM, borderColor: LINE }}>
            {block.gender} Block
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded border border-amber-300">
            {block.availableBeds} available bed{block.availableBeds !== 1 ? 's' : ''}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={scrollLeft}
              title="Scroll rooms left"
              className="p-1.5 rounded border border-slate-300 bg-white hover:bg-amber-50 text-slate-700 transition cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={scrollRight}
              title="Scroll rooms right"
              className="p-1.5 rounded border border-slate-300 bg-white hover:bg-amber-50 text-slate-700 transition cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal scroll container for rooms */}
      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto pb-3 scroll-smooth scrollbar-thin"
        style={{ scrollbarWidth: 'thin' }}
      >
        {block.rooms.map((room) => (
          <div
            key={room.id}
            className="min-w-[190px] shrink-0 rounded-sm border p-3 bg-white shadow-xs"
            style={{ borderColor: LINE }}
          >
            <div className="flex items-center justify-between mb-2 pb-1 border-b" style={{ borderColor: LINE }}>
              <span className="text-xs font-bold" style={{ color: INK }}>Room {room.roomNumber}</span>
              <span className="text-[10px] font-mono" style={{ color: BRASS_DIM }}>{room.floor}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {room.beds.map((bed) => {
                const isSelected = selectedBedId === bed.id;
                return (
                  <button
                    key={bed.id}
                    type="button"
                    disabled={!bed.available && !bed.isMine}
                    onClick={() => onSelect(bed.id)}
                    className="rounded-sm border px-2.5 py-1.5 text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                    style={
                      isSelected
                        ? { borderColor: BRASS, background: BRASS, color: INK }
                        : bed.isMine
                        ? { borderColor: STAMP_GREEN, background: 'rgba(63,107,74,0.15)', color: STAMP_GREEN }
                        : bed.available
                        ? { borderColor: LINE, background: '#FFFDF7', color: INK }
                        : { borderColor: LINE, background: '#F1F5F9', color: BRASS_DIM, opacity: 0.5 }
                    }
                  >
                    <BedDouble size={13} /> {bed.bedNumber} {bed.isMine ? '(Mine)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RequestList({ requests, empty }: { requests: string[]; empty: string }) {
  if (!requests.length) return <EmptyText text={empty} />;
  return (
    <ul className="mt-4 divide-y" style={{ borderColor: LINE }}>
      {requests.map((request, index) => (
        <li key={`${request}-${index}`} className="py-2 text-sm text-slate-700">{request}</li>
      ))}
    </ul>
  );
}

function EmptyText({ text }: { text: string }) {
  return <div className="rounded-sm border px-4 py-8 text-center text-sm text-slate-500" style={{ borderColor: LINE }}>{text}</div>;
}

function PortalNotice({ tone, text }: { tone: 'red' | 'green'; text: string }) {
  const red = tone === 'red';
  return (
    <div className="flex items-center gap-2 rounded-sm border px-3 py-2 text-sm" style={{ borderColor: red ? STAMP_RED : STAMP_GREEN, color: red ? '#FCA5A5' : '#BBF7D0', background: red ? 'rgba(156,59,46,0.16)' : 'rgba(63,107,74,0.16)' }}>
      <AlertCircle size={16} /> {text}
    </div>
  );
}

function Input({ value, onChange, placeholder, type = 'text' }: { value: string; onChange: (value: string) => void; placeholder: string; type?: string }) {
  return <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="ledger-input w-full rounded-sm px-3 py-2 text-sm" />;
}

function Select({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: string[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="ledger-input w-full rounded-sm px-3 py-2 text-sm">
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 text-sm font-bold disabled:opacity-60" style={{ background: BRASS, color: INK }}>
      {busy ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />} {label}
    </button>
  );
}

function FormGroup({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold" style={{ color: BRASS_DIM }}>
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] font-mono text-slate-500">{hint}</p>}
    </div>
  );
}

function formatDate(value?: string) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
