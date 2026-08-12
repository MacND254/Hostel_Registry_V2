import React from 'react';
import { LucideIcon, X } from 'lucide-react';

export const INK = "#1C2B39";
export const INK_SOFT = "#2C3E50";
export const PAPER = "#F6F1E4";
export const PAPER_DARK = "#EDE4CE";
export const BRASS = "#B0812E";
export const BRASS_DIM = "#8C6A26";
export const STAMP_RED = "#9C3B2E";
export const STAMP_GREEN = "#3F6B4A";
export const LINE = "#D8CCA9";

export function fmtDateTime(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtDate(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between mb-4 flex-wrap gap-2">
      <div>
        {eyebrow && (
          <div style={{ color: BRASS, letterSpacing: "0.12em" }} className="text-[11px] font-bold uppercase mb-0.5">
            {eyebrow}
          </div>
        )}
        <h2 style={{ fontFamily: "Georgia, serif", color: PAPER }} className="text-xl font-bold">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

export function Card({ children, style, className = "" }: { children: React.ReactNode; style?: React.CSSProperties; className?: string }) {
  return (
    <div style={{ background: PAPER, border: `1px solid ${LINE}`, ...style }} className={`rounded-sm ${className}`}>
      {children}
    </div>
  );
}

export function Stamp({ text, tone = "green" }: { text: string; tone?: "green" | "red" | "brass" }) {
  const color = tone === "green" ? STAMP_GREEN : tone === "red" ? STAMP_RED : BRASS_DIM;
  return (
    <span
      style={{
        color,
        border: `1.5px solid ${color}`,
        transform: "rotate(-3deg)",
        fontFamily: "Georgia, serif",
        letterSpacing: "0.06em",
      }}
      className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase rounded-sm"
    >
      {text}
    </span>
  );
}

export function BrassButton({
  children,
  onClick,
  variant = "solid",
  type = "button",
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "solid" | "outline" | "toolbar" | "danger";
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  className?: string;
}) {
  const styles =
    variant === "solid"
      ? { background: BRASS, color: INK }
      : variant === "toolbar"
      ? { background: "rgba(176, 129, 46, 0.18)", color: PAPER, border: `1px solid ${BRASS}` }
      : variant === "danger"
      ? { background: "rgba(156, 59, 46, 0.15)", color: STAMP_RED, border: `1px solid ${STAMP_RED}` }
      : { background: "rgba(176, 129, 46, 0.15)", color: INK, border: `1px solid ${BRASS_DIM}` };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      style={styles}
      className={`brass-btn flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-sm disabled:opacity-50 hover:opacity-90 transition-opacity ${className}`}
    >
      {children}
    </button>
  );
}

export function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center" style={{ color: BRASS_DIM }}>
      <Icon size={28} className="mb-2 opacity-70" />
      <p className="text-sm max-w-xs">{text}</p>
    </div>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(10,16,22,0.75)" }} onClick={onClose}>
      <div
        style={{ background: PAPER, border: `1px solid ${LINE}` }}
        className="rounded-sm w-full max-w-md p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 style={{ fontFamily: "Georgia, serif", color: INK }} className="font-bold text-lg">
            {title}
          </h3>
          <button onClick={onClose} style={{ color: BRASS_DIM }}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold" style={{ color: BRASS_DIM }}>
        {label}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function StatusPill({ status }: { status: string }) {
  const color = status === "Resolved" ? STAMP_GREEN : status === "In Progress" ? BRASS : STAMP_RED;
  return (
    <span style={{ background: color, color: PAPER }} className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full">
      {status}
    </span>
  );
}
