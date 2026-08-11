import React from 'react';
import { useAuth } from '../context/AuthContext';
import { BRASS, BRASS_DIM, INK, PAPER, fmtDate } from './UI';
import { LogOut, Loader2, Menu, X, Shield, Building } from 'lucide-react';

interface HeaderProps {
  busy?: boolean;
  population?: number;
  onOpenProfile?: () => void;
  mobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  busy,
  population,
  onOpenProfile,
  mobileMenuOpen,
  onToggleMobileMenu,
}) => {
  const { user, logout } = useAuth();
  const isSuper = user?.email === 'admin@hostel.com' || user?.role === 'super_admin';

  return (
    <header style={{ borderBottom: `1px solid ${BRASS_DIM}`, background: 'rgba(28, 43, 57, 0.95)' }} className="sticky top-0 z-30 px-3 sm:px-6 py-2.5 backdrop-blur-md">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
        
        {/* Left Side: Brand Logo & Title */}
        <div className="flex items-center gap-2.5">
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="p-1.5 rounded-sm md:hidden text-slate-300 hover:bg-slate-800 transition-colors"
              title="Toggle Menu"
            >
              {mobileMenuOpen ? <X size={20} className="text-amber-400" /> : <Menu size={20} />}
            </button>
          )}

          <div
            style={{ background: BRASS, color: INK }}
            className="w-8 h-8 rounded-sm flex items-center justify-center font-bold text-xs shrink-0 shadow-sm"
          >
            HR
          </div>
          <div>
            <h1 style={{ fontFamily: "Georgia, serif", color: PAPER }} className="text-base sm:text-lg font-bold leading-tight">
              Hostel Registry
            </h1>
            <p style={{ color: "#9FAAB4" }} className="text-[11px] hidden sm:block">
              Check-in/out · Roll call · Complaints · Population {population != null ? population : '…'}
            </p>
          </div>
        </div>

        {/* Right Side: User Profile & Actions */}
        <div className="flex items-center gap-2.5">
          <div className="text-xs hidden lg:flex items-center gap-2" style={{ color: "#9FAAB4" }}>
            {busy ? (
              <span className="flex items-center gap-1 text-amber-400">
                <Loader2 className="animate-spin" size={13} /> Syncing…
              </span>
            ) : (
              <span>{fmtDate(new Date().toISOString())}</span>
            )}
          </div>

          {user && (
            <div className="flex items-center gap-2 border-l pl-2.5" style={{ borderColor: BRASS_DIM }}>
              <button
                onClick={onOpenProfile}
                className="text-right flex items-center gap-2 hover:opacity-90 transition-opacity p-1 rounded-sm"
                title="Manage User Profile & Password"
              >
                <div
                  className="w-7 h-7 rounded-full font-bold text-xs flex items-center justify-center shrink-0"
                  style={{ background: BRASS, color: INK }}
                >
                  {user.name?.[0]?.toUpperCase() || 'A'}
                </div>
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold flex items-center justify-end gap-1" style={{ color: PAPER }}>
                    {user.name}
                    {isSuper && (
                      <span className="text-[9px] px-1 uppercase font-sans font-bold bg-amber-900 text-amber-200 border border-amber-500 rounded-xs flex items-center gap-0.5">
                        <Shield size={9} /> Super
                      </span>
                    )}
                    {user.assignedBlock && (
                      <span className="text-[9px] px-1 py-0.2 uppercase font-sans font-bold bg-purple-950 text-purple-200 border border-purple-400 rounded-xs flex items-center gap-0.5">
                        <Building size={9} /> {user.assignedBlock}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] truncate max-w-[130px]" style={{ color: "#9FAAB4" }}>
                    {user.email}
                  </div>
                </div>
              </button>

              <button
                onClick={logout}
                title="Log out"
                className="p-1.5 rounded-sm hover:bg-amber-900/30 transition-colors flex items-center gap-1 text-xs font-semibold"
                style={{ color: BRASS, border: `1px solid ${BRASS_DIM}` }}
              >
                <LogOut size={14} />
                <span className="hidden md:inline">Exit</span>
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
};
