import React, { useState, useEffect } from 'react';
import { User, api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SectionTitle, Card, BrassButton, Empty, Modal, Field, INK, BRASS, BRASS_DIM, PAPER, LINE, STAMP_RED, fmtDate } from './UI';
import { UserPlus, Pencil, Trash2, Shield, UserCheck, Check, ShieldAlert, Grid3x3 } from 'lucide-react';
import { PermissionsMatrix } from './PermissionsMatrix';
import { PasswordRequirements } from './PasswordRequirements';
import { validatePassword } from '../utils/passwordPolicy';

export const UsersModule: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [view, setView] = useState<'users' | 'matrix'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await api.getUsers();
      setUsers(res);
    } catch (err: any) {
      console.error('Failed to load users:', err);
      setError(err.message || 'Failed to load user accounts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSave = async (form: { id?: number; email: string; name: string; role: string; password?: string }) => {
    setBusy(true);
    try {
      if (form.id) {
        const updated = await api.updateUser(form.id, form);
        setUsers((prev) => prev.map((u) => (u.id === form.id ? updated : u)));
      } else {
        const created = await api.createUser({
          email: form.email,
          name: form.name,
          role: form.role,
          password: form.password,
        });
        setUsers((prev) => [...prev, created]);
      }
      setEditing(null);
    } catch (err: any) {
      alert(err.message || 'Failed to save user account');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deleteUser(deleting.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleting.id));
      setDeleting(null);
    } catch (err: any) {
      alert(err.message || 'Failed to delete user');
    } finally {
      setBusy(false);
    }
  };

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <SectionTitle
        eyebrow={view === 'users' ? `${users.length} SYSTEM ACCOUNTS` : 'ROLE PERMISSIONS'}
        title={view === 'users' ? 'User & RBAC Management' : 'Permissions Matrix'}
        action={
          view === 'users' ? (
            <div className="flex items-center gap-2">
              {currentUser?.role === 'super_admin' && (
                <BrassButton variant="outline" lightText onClick={() => setView('matrix')}>
                  <Grid3x3 size={15} /> Permissions Matrix
                </BrassButton>
              )}
              <BrassButton onClick={() => setEditing('new')}>
                <UserPlus size={15} /> Add new user
              </BrassButton>
            </div>
          ) : (
            <BrassButton variant="outline" lightText onClick={() => setView('users')}>
              ← Back to Users
            </BrassButton>
          )
        }
      />

      {view === 'matrix' && currentUser?.role === 'super_admin' ? (
        <PermissionsMatrix />
      ) : (
        <>
        <Card className="p-4 mb-4">
        <div className="flex gap-2 items-center flex-wrap">
          <input
            className="ledger-input flex-1 px-3 py-2 text-sm rounded-sm"
            placeholder="Search by name, email, or role…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
          Loading user registry…
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-4">
          <Empty icon={Shield} text="No user accounts match your search." />
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm" style={{ borderColor: LINE }}>
            <thead>
              <tr className="border-b text-xs font-semibold uppercase tracking-wider" style={{ borderColor: LINE, color: BRASS_DIM }}>
                <th className="p-3">User Name</th>
                <th className="p-3">Email Address</th>
                <th className="p-3">Role / Permissions</th>
                <th className="p-3">Created Date</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: LINE }}>
              {filtered.map((u) => {
                const isCurrent = currentUser?.id === u.id;
                const isSuper = u.email === 'admin@hostel.com' || u.role === 'super_admin';
                return (
                  <tr key={u.id} className="hover:bg-black/5 transition-colors">
                    <td className="p-3 font-semibold" style={{ color: INK }}>
                      <div className="flex items-center gap-2">
                        {u.name}
                        {isCurrent && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-sm font-sans font-bold bg-amber-200 text-amber-900">
                            You
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 font-mono text-xs" style={{ color: BRASS_DIM }}>
                      {u.email}
                    </td>
                    <td className="p-3">
                      <span
                        className="px-2 py-0.5 text-xs font-semibold rounded-full border inline-flex items-center gap-1"
                        style={{
                          background: isSuper ? '#3B2411' : u.role === 'warden' ? '#1B2E3C' : '#232F1E',
                          borderColor: isSuper ? BRASS : LINE,
                          color: isSuper ? '#D8CCA9' : PAPER,
                        }}
                      >
                        {isSuper ? <ShieldAlert size={12} /> : <UserCheck size={12} />}
                        {isSuper ? 'Super Admin' : u.role.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 text-xs" style={{ color: BRASS_DIM }}>
                      {u.createdAt ? fmtDate(u.createdAt) : 'Initial'}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEditing(u)}
                          className="p-1.5 rounded-sm hover:bg-black/10 text-slate-700"
                          title="Edit User"
                        >
                          <Pencil size={14} />
                        </button>
                        {!isCurrent && (
                          <button
                            onClick={() => setDeleting(u)}
                            className="p-1.5 rounded-sm hover:bg-red-100 text-red-700"
                            title="Delete User"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {editing && (
        <UserModal
          user={editing === 'new' ? null : editing}
          onSave={handleSave}
          onClose={() => setEditing(null)}
          busy={busy}
        />
      )}

      {deleting && (
        <Modal title="Confirm Delete User" onClose={() => setDeleting(null)}>
          <p className="text-sm mb-4" style={{ color: INK }}>
            Are you sure you want to remove user account <strong>{deleting.name}</strong> ({deleting.email})? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <BrassButton variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </BrassButton>
            <BrassButton disabled={busy} onClick={handleDelete}>
              <Trash2 size={15} /> Delete Account
            </BrassButton>
          </div>
        </Modal>
      )}
        </>
      )}
    </div>
  );
};

function UserModal({
  user,
  onSave,
  onClose,
  busy,
}: {
  user: User | null;
  onSave: (form: any) => Promise<void>;
  onClose: () => void;
  busy: boolean;
}) {
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [role, setRole] = useState(user?.role || 'warden');
  const [password, setPassword] = useState('');

  const passwordPolicy = password ? validatePassword(password, 'Password') : { valid: true, errors: [] as string[] };
  const passwordOk = user
    ? (!password || passwordPolicy.valid)
    : Boolean(password.trim()) && passwordPolicy.valid;
  const valid = name.trim() && email.trim() && passwordOk;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (password) {
      const policy = validatePassword(password, 'Password');
      if (!policy.valid) return;
    }
    onSave({
      id: user?.id,
      name: name.trim(),
      email: email.trim(),
      role,
      password: password ? password : undefined,
    });
  };

  return (
    <Modal title={user ? `Edit User: ${user.name}` : 'Add New User Account'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="Full Name">
          <input
            type="text"
            required
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Deputy Warden"
          />
        </Field>
        <Field label="Email Address">
          <input
            type="email"
            required
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. deputy@hostel.com"
          />
        </Field>
        <Field label="Role (RBAC Permission Level)">
          <select
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={role}
            onChange={(e) => setRole(e.target.value as any)}
          >
            <option value="super_admin">Super Admin (Full Operations & User RBAC)</option>
            <option value="admin">Hostel Admin (Hostel Blocks & Operations)</option>
            <option value="hostel_manager">Hostel Manager (Assigned Block & Bed Allocation)</option>
            <option value="receptionist">Receptionist (Gate Check-In/Out & Complaints)</option>
            <option value="warden">Warden (General Hostel Operations)</option>
            <option value="staff">Staff (Gate Movement Logs Only)</option>
          </select>
        </Field>
        <Field label={user ? 'New Password (leave blank to keep current)' : 'Password'}>
          <input
            type="password"
            required={!user}
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={user ? '••••••••' : 'Strong password required'}
          />
          {(password || !user) && <PasswordRequirements password={password} label="Password" />}
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <BrassButton variant="outline" type="button" onClick={onClose}>
            Cancel
          </BrassButton>
          <BrassButton disabled={!valid || busy} type="submit">
            <Check size={15} /> Save User Account
          </BrassButton>
        </div>
      </form>
    </Modal>
  );
}
