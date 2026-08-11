import React, { useState, useEffect } from 'react';
import { api, ModuleId, UserRole, RolePermissionsMap } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Card, BrassButton, INK, BRASS, BRASS_DIM, LINE, PAPER, STAMP_GREEN, STAMP_RED } from './UI';
import { ShieldCheck, Check, Loader2, Lock } from 'lucide-react';

const ALL_MODULES: { id: ModuleId; label: string; desc: string }[] = [
  { id: 'dashboard',     label: 'Overview',                desc: 'Main stats dashboard and summary cards' },
  { id: 'blocks',        label: 'Hostel Blocks',           desc: 'Block inventory, rooms & bed allocation' },
  { id: 'students',      label: 'Residents',               desc: 'View and manage registered residents' },
  { id: 'gate',          label: 'Check In / Out',          desc: 'Gate movement log and pass recording' },
  { id: 'overdue_gate',  label: 'Overdue Return Alerts',   desc: 'Flag & track overdue resident gate returns' },
  { id: 'rollcall',      label: 'Roll Call',               desc: 'Conduct and review attendance sessions' },
  { id: 'complaints',    label: 'Complaints',              desc: 'Resident complaint submission & response' },
  { id: 'announcements', label: 'Noticeboard',             desc: 'Global and block-level notice broadcasting' },
  { id: 'visitors',      label: 'Visitor Logbook',         desc: 'Guest check-in, host matching & checkout' },
  { id: 'fines',         label: 'Fines & Ledger',          desc: 'Manage penalties, room damages & fee tracking' },
  { id: 'reports',       label: 'Reports & Data Export',   desc: 'Generate & download CSV/PDF system reports' },
  { id: 'audit',         label: 'System Audit Trail',      desc: 'Security event logs and administrative audit' },
  { id: 'users',         label: 'Users (RBAC)',            desc: 'User account management and this panel' },
];

const EDITABLE_ROLES: { id: UserRole; label: string; color: string }[] = [
  { id: 'admin',          label: 'Hostel Admin',    color: '#3B82F6' },
  { id: 'hostel_manager', label: 'Hostel Manager',  color: '#8B5CF6' },
  { id: 'receptionist',   label: 'Receptionist',    color: '#10B981' },
  { id: 'warden',         label: 'Warden',          color: '#F59E0B' },
  { id: 'staff',          label: 'Staff',           color: '#6B7280' },
];

export const PermissionsMatrix: React.FC = () => {
  const { user, permissions: myPermissions, updatePermissions } = useAuth();
  const [matrix, setMatrix] = useState<RolePermissionsMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<UserRole | null>(null);
  const [savedRole, setSavedRole] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchMatrix = async () => {
    try {
      setLoading(true);
      const data = await api.getPermissions();
      setMatrix(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load permissions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatrix();
  }, []);

  const toggle = (role: UserRole, moduleId: ModuleId) => {
    if (!matrix) return;
    const current = matrix[role] || [];
    const updated = current.includes(moduleId)
      ? current.filter((m) => m !== moduleId)
      : [...current, moduleId];

    setMatrix({ ...matrix, [role]: updated });
  };

  const handleSave = async (role: UserRole) => {
    if (!matrix) return;
    setSaving(role);
    setError(null);
    try {
      await api.updateRolePermissions(role, matrix[role] || []);
      setSavedRole(role);
      setTimeout(() => setSavedRole(null), 2200);
    } catch (err: any) {
      setError(err.message || 'Failed to save permissions');
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 gap-3" style={{ color: BRASS_DIM }}>
        <Loader2 size={22} className="animate-spin" />
        <span className="text-sm">Loading permissions matrix…</span>
      </div>
    );
  }

  if (!matrix) {
    return (
      <div className="p-6 text-sm text-red-600 bg-red-50 border border-red-200 rounded-sm">
        {error || 'Failed to load permissions matrix.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header legend */}
      <div className="p-3 rounded-sm border text-xs flex items-start gap-3" style={{ background: '#FAF5E6', borderColor: BRASS }}>
        <ShieldCheck size={16} style={{ color: BRASS, flexShrink: 0, marginTop: 1 }} />
        <div style={{ color: INK }}>
          <strong>Dynamic RBAC Permissions Matrix</strong> — Tick modules to grant access to a role.
          Unticking a module removes its tab from that role's navigation entirely.
          <span className="ml-1 font-semibold" style={{ color: STAMP_RED }}>Super Admin always has full access and cannot be restricted.</span>
        </div>
      </div>

      {/* Matrix Table */}
      <Card className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ borderBottom: `2px solid ${BRASS}` }}>
              <th className="text-left p-3 text-xs uppercase font-semibold" style={{ color: BRASS_DIM, minWidth: 180 }}>
                Module
              </th>
              {EDITABLE_ROLES.map((r) => (
                <th key={r.id} className="p-3 text-center text-xs font-bold uppercase" style={{ color: r.color, minWidth: 130 }}>
                  {r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ALL_MODULES.map((mod, idx) => {
              const isLocked = mod.id === 'users'; // "users" tab is special — warn if given to non-admins
              return (
                <tr
                  key={mod.id}
                  style={{
                    background: idx % 2 === 0 ? 'white' : 'rgba(0,0,0,0.02)',
                    borderBottom: `1px solid ${LINE}`,
                  }}
                >
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      {isLocked && <Lock size={12} style={{ color: STAMP_RED }} />}
                      <div>
                        <div className="font-semibold text-xs" style={{ color: INK }}>{mod.label}</div>
                        <div className="text-[11px]" style={{ color: BRASS_DIM }}>{mod.desc}</div>
                      </div>
                    </div>
                  </td>
                  {EDITABLE_ROLES.map((r) => {
                    const hasAccess = (matrix[r.id] || []).includes(mod.id);
                    return (
                      <td key={r.id} className="p-3 text-center">
                        <button
                          type="button"
                          title={`${hasAccess ? 'Revoke' : 'Grant'} ${mod.label} for ${r.label}`}
                          onClick={() => toggle(r.id, mod.id)}
                          className="w-6 h-6 rounded border-2 flex items-center justify-center mx-auto transition-all duration-150 hover:scale-110 cursor-pointer"
                          style={{
                            background: hasAccess ? r.color : 'white',
                            borderColor: hasAccess ? r.color : LINE,
                          }}
                        >
                          {hasAccess && <Check size={13} color="white" strokeWidth={3} />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Per-role Save Buttons row */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <tbody>
            <tr>
              <td style={{ minWidth: 180 }} />
              {EDITABLE_ROLES.map((r) => (
                <td key={r.id} className="p-2 text-center" style={{ minWidth: 130 }}>
                  <button
                    type="button"
                    onClick={() => handleSave(r.id)}
                    disabled={saving === r.id}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-sm border transition-all cursor-pointer disabled:opacity-60"
                    style={{
                      background: savedRole === r.id ? STAMP_GREEN : r.color,
                      borderColor: savedRole === r.id ? STAMP_GREEN : r.color,
                      color: 'white',
                    }}
                  >
                    {saving === r.id ? (
                      <><Loader2 size={12} className="animate-spin" />Saving…</>
                    ) : savedRole === r.id ? (
                      <><Check size={12} />Saved!</>
                    ) : (
                      <>Save {r.label}</>
                    )}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {error && (
        <div className="text-xs px-3 py-2 bg-red-50 border border-red-200 text-red-700 rounded-sm">
          {error}
        </div>
      )}

      <div className="text-xs p-3 rounded-sm border" style={{ borderColor: LINE, color: BRASS_DIM, background: 'rgba(0,0,0,0.02)' }}>
        <strong style={{ color: INK }}>Important:</strong> Changes take effect on the user's next login. Current active sessions retain their existing permissions until they log out and log back in.
      </div>
    </div>
  );
};
