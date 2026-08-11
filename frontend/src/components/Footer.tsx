import React from 'react';
import { BRASS, BRASS_DIM, INK, PAPER } from './UI';
import { Database, Download, MonitorDown, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const Footer: React.FC = () => {
  const { user } = useAuth();
  const canDownloadDesktop = user?.role === 'super_admin' || user?.role === 'admin';

  return (
    <footer
      style={{
        borderTop: `1px solid rgba(176, 129, 46, 0.25)`,
        background: 'rgba(10, 16, 22, 0.5)',
        color: '#9FAAB4',
      }}
      className="mt-auto py-6 px-4 md:px-6"
    >
      <div className="max-w-6xl mx-auto space-y-5 text-xs">
        {canDownloadDesktop && (
          <div
            className="flex flex-col gap-3 border p-4 sm:flex-row sm:items-center sm:justify-between"
            style={{
              borderColor: BRASS_DIM,
              background: 'rgba(216, 204, 169, 0.06)',
            }}
          >
            <div className="flex items-start gap-3">
              <div className="rounded-sm p-2" style={{ background: 'rgba(176,129,46,0.14)', color: BRASS }}>
                <MonitorDown size={20} />
              </div>
              <div>
                <h3 style={{ fontFamily: 'Georgia, serif', color: PAPER }} className="font-bold">
                  Admin Desktop Application
                </h3>
                <p className="mt-1 text-xs leading-5 text-slate-300">
                  Install the standalone admin app for desktop-only management access. The installer is protected and requires an admin session.
                </p>
              </div>
            </div>
            <a
              href={api.getAdminDesktopDownloadUrl()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-sm px-3 py-2 text-xs font-bold transition hover:opacity-90"
              style={{ background: BRASS, color: INK }}
            >
              <Download size={15} /> Download Installer
            </a>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div
              style={{ background: BRASS, color: INK }}
              className="w-5 h-5 rounded-xs flex items-center justify-center font-bold text-[10px]"
            >
              HR
            </div>
            <span style={{ fontFamily: 'Georgia, serif', color: PAPER }} className="font-semibold text-sm">
              Hostel Registry
            </span>
          </div>

          <div className="flex items-center gap-4 flex-wrap justify-center text-[11px]">
            <span className="flex items-center gap-1">
              <ShieldCheck size={13} style={{ color: BRASS }} /> RBAC Admin Enabled
            </span>
            <span className="flex items-center gap-1">
              <Database size={13} style={{ color: BRASS }} /> PostgreSQL v15
            </span>
            <span className="opacity-75">v1.2 Production</span>
          </div>

          <div className="text-[11px] text-center sm:text-right opacity-75">
            &copy; {new Date().getFullYear()} Hostel Registry. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
};
