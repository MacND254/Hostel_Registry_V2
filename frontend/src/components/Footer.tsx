import React from 'react';
import { BRASS, INK, PAPER } from './UI';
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
      <div className="max-w-6xl mx-auto text-xs">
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

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[11px] sm:justify-end">
            <div className="text-center opacity-75 sm:text-right">
              &copy; {new Date().getFullYear()} Hostel Registry. All rights reserved.
            </div>
            {canDownloadDesktop && (
              <a
                href={api.getAdminDesktopDownloadUrl()}
                aria-label="Download the Hostel Registry admin desktop application"
                title="Download admin desktop application"
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 font-semibold transition hover:opacity-90"
                style={{ background: BRASS, color: INK }}
              >
                <MonitorDown size={13} /> Admin desktop <Download size={12} />
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
