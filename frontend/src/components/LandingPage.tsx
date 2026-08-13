import React, { useState } from 'react';
import { api, CaptchaPayload, Student, User } from '../api/client';
import { CaptchaField } from './CaptchaField';
import { BRASS, BRASS_DIM, INK, LINE, PAPER, STAMP_RED } from './UI';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BedDouble,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  DoorOpen,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MessageSquareWarning,
  ShieldCheck,
  UserCheck,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';

interface LandingPageProps {
  onLoginSuccess: (token: string, user: User) => void;
  onStudentLoginSuccess: (student: Student) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const modules = [
  { title: 'Resident Registry', text: 'Resident profiles, room allocation, guardians, and contact records.', icon: UsersRound },
  { title: 'Blocks & Beds', text: 'Block, room, and bed inventory stays visible to authorized staff.', icon: BedDouble },
  { title: 'Gate Movement', text: 'Check-ins, check-outs, destinations, expected returns, and overdue alerts.', icon: DoorOpen },
  { title: 'Roll Call', text: 'Block-wise attendance sessions for daily resident accountability.', icon: ClipboardCheck },
  { title: 'Complaints', text: 'Resident issues move from filing to response and resolution.', icon: MessageSquareWarning },
  { title: 'Noticeboard', text: 'Announcements can be shared globally or targeted by block.', icon: Bell },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onLoginSuccess, onStudentLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [residentOpen, setResidentOpen] = useState(false);
  const [residentIdentifier, setResidentIdentifier] = useState('');
  const [residentPassword, setResidentPassword] = useState('');
  const [showResidentPassword, setShowResidentPassword] = useState(false);
  const [residentError, setResidentError] = useState<string | null>(null);
  const [residentMessage, setResidentMessage] = useState<string | null>(null);
  const [residentSubmitting, setResidentSubmitting] = useState(false);
  const [adminCaptcha, setAdminCaptcha] = useState<CaptchaPayload | null>(null);
  const [residentCaptcha, setResidentCaptcha] = useState<CaptchaPayload | null>(null);
  const [adminCaptchaResetKey, setAdminCaptchaResetKey] = useState(0);
  const [residentCaptchaResetKey, setResidentCaptchaResetKey] = useState(0);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Enter a valid admin email address.');
      return;
    }
    if (!password) {
      setError('Enter your admin password.');
      return;
    }
    if (!adminCaptcha) {
      setError('Complete the security verification before signing in.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.login(trimmedEmail, password, adminCaptcha);
      onLoginSuccess(data.token, data.user);
    } catch (err: any) {
      setAdminCaptchaResetKey((key) => key + 1);
      setAdminCaptcha(null);
      setError(err.message || 'Admin login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResidentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResidentError(null);
    setResidentMessage(null);
    const identifier = residentIdentifier.trim();

    if (!identifier) {
      setResidentError('Enter your resident roll number or account email.');
      return;
    }
    if (!residentPassword) {
      setResidentError('Enter your resident account password.');
      return;
    }
    if (!residentCaptcha) {
      setResidentError('Complete the security verification before signing in.');
      return;
    }

    setResidentSubmitting(true);
    try {
      const data = await api.loginStudent(identifier, residentPassword, residentCaptcha);
      localStorage.setItem('hostel_resident_token', data.token);
      setResidentOpen(false);
      setResidentIdentifier('');
      setResidentPassword('');
      setResidentCaptcha(null);
      onStudentLoginSuccess(data.student);
    } catch (err: any) {
      setResidentCaptchaResetKey((key) => key + 1);
      setResidentCaptcha(null);
      setResidentError(err.message || 'Resident sign-in failed.');
    } finally {
      setResidentSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setEmail('admin@hostel.com');
    setPassword('admin123');
    setError(null);
  };

  const fillDemoResident = () => {
    setResidentIdentifier('CS22B011');
    setResidentPassword('student123');
    setResidentError(null);
    setResidentMessage('Demo password filled. Sign in to open the resident portal.');
  };

  return (
    <main className="min-h-screen" style={{ background: PAPER, color: INK }}>
      <section
        className="min-h-[86svh] px-4 py-5 md:px-6"
        style={{
          background:
            'radial-gradient(circle at 75% 20%, rgba(176,129,46,0.28), transparent 28%), linear-gradient(135deg, #0B1218 0%, #1C2B39 55%, #284356 100%)',
          color: PAPER,
        }}
      >
        <header className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <a href="#overview" className="flex items-center gap-3" aria-label="Hostel Registry home">
            <span className="flex h-10 w-10 items-center justify-center rounded-sm text-sm font-bold shadow-lg" style={{ background: BRASS, color: INK }}>
              HR
            </span>
            <span>
              <span className="block font-serif text-lg font-bold leading-tight">Hostel Registry</span>
              <span className="block text-[11px] uppercase tracking-[0.16em]" style={{ color: '#D8CCA9' }}>Campus operations</span>
            </span>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setResidentOpen(true)}
              className="hidden rounded-sm border px-3 py-2 text-xs font-bold transition hover:bg-white/10 sm:inline-flex items-center gap-2"
              style={{ borderColor: 'rgba(216,204,169,0.65)', color: PAPER }}
            >
              <GraduationCap size={15} /> Resident
            </button>
            <a href="#access" className="inline-flex items-center gap-2 rounded-sm px-3 py-2 text-sm font-bold" style={{ background: BRASS, color: INK }}>
              Sign in <ArrowRight size={16} />
            </a>
          </div>
        </header>

        <div id="overview" className="mx-auto grid min-h-[calc(86svh-5rem)] max-w-7xl items-center gap-10 py-12 lg:grid-cols-[1fr_0.82fr]">
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.14em]" style={{ borderColor: 'rgba(216,204,169,0.45)' }}>
              <Activity size={14} style={{ color: BRASS }} /> Live hostel operations
            </div>
            <h1 className="font-serif text-5xl font-bold leading-[1.05] md:text-7xl">Hostel Registry</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 md:text-lg" style={{ color: '#EDE4CE' }}>
              A focused management portal for resident records, block inventory, gate movement, roll call,
              complaints, noticeboard updates, visitors, and audit-ready staff access.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#access" className="inline-flex items-center gap-2 rounded-sm px-5 py-3 text-sm font-bold shadow-lg" style={{ background: BRASS, color: INK }}>
                Open management portal <ArrowRight size={17} />
              </a>
              <button
                type="button"
                onClick={() => setResidentOpen(true)}
                className="inline-flex items-center gap-2 rounded-sm border px-5 py-3 text-sm font-bold transition hover:bg-white/10"
                style={{ borderColor: 'rgba(216,204,169,0.7)', color: PAPER }}
              >
                Resident access <GraduationCap size={17} />
              </button>
            </div>
            <div className="mt-10 grid max-w-2xl grid-cols-3 gap-3">
              <HeroStat value="1,250+" label="residents supported" />
              <HeroStat value="24/7" label="gate visibility" />
              <HeroStat value="10" label="operations modules" />
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="relative mx-auto aspect-[4/3] max-w-lg rounded-sm border p-6 shadow-2xl" style={{ borderColor: 'rgba(216,204,169,0.22)', background: 'rgba(246,241,228,0.08)' }}>
              <div className="absolute left-10 top-12 h-40 w-56 rounded-sm" style={{ background: 'rgba(246,241,228,0.78)' }}>
                <div className="h-9 rounded-t-sm" style={{ background: '#7A3A2E' }} />
                <div className="grid grid-cols-4 gap-4 p-5">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span key={i} className="h-7 rounded-sm" style={{ background: i % 3 === 0 ? INK : 'rgba(176,129,46,0.52)' }} />
                  ))}
                </div>
              </div>
              <div className="absolute bottom-10 right-8 w-72 rounded-sm shadow-xl" style={{ background: PAPER, color: INK }}>
                <div className="h-8 rounded-t-sm" style={{ background: INK }} />
                <div className="grid grid-cols-4 gap-3 p-4">
                  <span className="h-12 bg-emerald-900/50" />
                  <span className="h-12 bg-amber-700/70" />
                  <span className="h-12 bg-red-900/60" />
                  <span className="h-12 bg-slate-700/80" />
                </div>
                <div className="space-y-2 px-4 pb-5">
                  <span className="block h-2 w-52 bg-slate-500/35" />
                  <span className="block h-2 w-44 bg-slate-500/35" />
                  <span className="block h-2 w-60 bg-slate-500/35" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="modules" className="px-4 py-14 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: BRASS_DIM }}>Built for daily hostel work</p>
          <h2 className="mt-3 font-serif text-3xl font-bold md:text-4xl">One calm surface for the busy front desk.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => <ModuleTile key={module.title} {...module} />)}
          </div>
        </div>
      </section>

      <section id="access" className="px-4 py-14 md:px-6" style={{ background: '#F9F5EA' }}>
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: BRASS_DIM }}>Portal access</p>
            <h2 className="mt-3 font-serif text-3xl font-bold md:text-5xl">Sign in to continue into the right workspace.</h2>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <AccessNote icon={ShieldCheck} title="Staff dashboard" text="Uses the current backend admin login endpoint." />
              <AccessNote icon={GraduationCap} title="Resident portal" text="Uses the linked resident record for self-service." />
            </div>
          </div>

          <div className="rounded-sm p-6 shadow-xl md:p-8" style={{ background: PAPER, border: `1px solid ${LINE}` }}>
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-serif text-xl font-bold"><KeyRound size={19} style={{ color: BRASS }} /> Admin Authentication</h2>
                <p className="mt-1 text-xs" style={{ color: BRASS_DIM }}>Use an authorized hostel staff account.</p>
              </div>
              <button type="button" onClick={fillDemoAdmin} className="rounded-sm border px-3 py-2 text-xs font-bold transition hover:bg-black/5" style={{ borderColor: LINE, color: BRASS_DIM }}>
                Use demo
              </button>
            </div>

            {error && <AlertBox text={error} />}
            <form onSubmit={handleAdminSubmit} className="space-y-4" noValidate>
              <TextInput icon={Mail} label="Admin Email" type="email" value={email} onChange={setEmail} placeholder="admin@hostel.com" disabled={submitting} autoComplete="username" />
              <PasswordInput label="Password" value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword((v) => !v)} disabled={submitting} placeholder="Enter admin password" />
              <CaptchaField onChange={setAdminCaptcha} resetKey={adminCaptchaResetKey} theme="light" />
              <button type="submit" disabled={submitting || !adminCaptcha} className="inline-flex w-full items-center justify-center gap-2 rounded-sm px-4 py-3 text-sm font-bold disabled:opacity-60" style={{ background: BRASS, color: INK }}>
                {submitting ? <Loader2 className="animate-spin" size={16} /> : <LogIn size={16} />} Enter Admin Portal
              </button>
            </form>

            <button type="button" onClick={() => setResidentOpen(true)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-sm border px-4 py-3 text-sm font-bold transition hover:bg-black/5" style={{ borderColor: LINE, color: INK }}>
              <GraduationCap size={16} /> Resident access
            </button>
          </div>
        </div>
      </section>

      {residentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(10,16,22,0.78)' }} onClick={() => setResidentOpen(false)}>
          <div className="w-full max-w-md rounded-sm p-6 shadow-2xl" style={{ background: PAPER, border: `1px solid ${LINE}` }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-serif text-xl font-bold"><GraduationCap size={19} style={{ color: BRASS }} /> Resident Portal</h2>
                <p className="mt-1 text-xs" style={{ color: BRASS_DIM }}>Access is linked to resident records imported by the hostel office.</p>
              </div>
              <button type="button" onClick={() => setResidentOpen(false)} style={{ color: BRASS_DIM }} aria-label="Close resident access">
                <X size={18} />
              </button>
            </div>

            <button type="button" onClick={fillDemoResident} className="mb-4 rounded-sm border px-3 py-2 text-xs font-bold transition hover:bg-black/5" style={{ borderColor: LINE, color: BRASS_DIM }}>
              Use demo
            </button>
            {residentMessage && <div className="mb-4 flex items-start gap-2 rounded-sm border px-3 py-2 text-xs" style={{ borderColor: BRASS, background: '#FFFBEB', color: '#92400E' }}><CheckCircle2 size={15} /> {residentMessage}</div>}
            {residentError && <AlertBox text={residentError} />}

            <form onSubmit={handleResidentSubmit} className="space-y-4" noValidate>
              <TextInput icon={UserCheck} label="Roll Number or Email" value={residentIdentifier} onChange={setResidentIdentifier} placeholder="Enter resident roll number or email" disabled={residentSubmitting} autoComplete="username" />
              <PasswordInput label="Password" value={residentPassword} onChange={setResidentPassword} show={showResidentPassword} onToggle={() => setShowResidentPassword((v) => !v)} disabled={residentSubmitting} placeholder="Enter resident password" />
              <CaptchaField onChange={setResidentCaptcha} resetKey={residentCaptchaResetKey} theme="light" />
              <button type="submit" disabled={residentSubmitting || !residentCaptcha} className="inline-flex w-full items-center justify-center gap-2 rounded-sm px-4 py-3 text-sm font-bold disabled:opacity-60" style={{ background: BRASS, color: INK }}>
                {residentSubmitting ? <Loader2 className="animate-spin" size={16} /> : <UserCheck size={16} />} Enter Resident Portal
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-l pl-3" style={{ borderColor: 'rgba(216,204,169,0.45)' }}>
      <div className="font-serif text-2xl font-bold md:text-3xl">{value}</div>
      <div className="mt-1 text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: '#D8CCA9' }}>{label}</div>
    </div>
  );
}

function ModuleTile({ title, text, icon: Icon }: { title: string; text: string; icon: LucideIcon }) {
  return (
    <article className="rounded-sm border p-5" style={{ borderColor: LINE, background: '#FFFDF7' }}>
      <Icon size={20} style={{ color: BRASS }} />
      <h3 className="mt-4 font-serif text-lg font-bold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
    </article>
  );
}

function AccessNote({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="rounded-sm border p-4" style={{ borderColor: LINE, background: '#FFFDF7' }}>
      <Icon size={18} style={{ color: BRASS }} />
      <h3 className="mt-3 text-sm font-bold">{title}</h3>
      <p className="mt-1 text-xs leading-5 text-slate-600">{text}</p>
    </div>
  );
}

function AlertBox({ text }: { text: string }) {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-sm border px-3 py-2 text-xs" style={{ borderColor: STAMP_RED, background: '#FDF2F2', color: STAMP_RED }}>
      <AlertCircle size={15} className="mt-0.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function TextInput({
  icon: Icon,
  label,
  value,
  onChange,
  placeholder,
  disabled,
  type = 'text',
  autoComplete,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold">{label}</span>
      <span className="relative block">
        <Icon size={16} className="absolute left-2.5 top-2.5" style={{ color: BRASS_DIM }} />
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={autoComplete}
          className="ledger-input w-full rounded-sm py-2 pl-9 pr-3 text-sm"
        />
      </span>
    </label>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  show,
  onToggle,
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  disabled?: boolean;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold">{label}</span>
      <span className="relative block">
        <Lock size={16} className="absolute left-2.5 top-2.5" style={{ color: BRASS_DIM }} />
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="current-password"
          className="ledger-input w-full rounded-sm py-2 pl-9 pr-10 text-sm"
        />
        <button type="button" onClick={onToggle} className="absolute right-2.5 top-2.5 transition hover:opacity-70" style={{ color: BRASS_DIM }} tabIndex={-1}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
    </label>
  );
}
