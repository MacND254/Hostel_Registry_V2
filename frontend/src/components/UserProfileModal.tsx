import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { validatePassword } from '../utils/passwordPolicy';
import { PasswordRequirements } from './PasswordRequirements';
import { Modal, Field, BrassButton, INK, BRASS, BRASS_DIM, PAPER, LINE, STAMP_RED, STAMP_GREEN } from './UI';
import { User, KeyRound, Check, ShieldCheck, UserCheck } from 'lucide-react';

interface UserProfileModalProps {
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ onClose }) => {
  const { user, token, updateUserSession } = useAuth();

  const [tab, setTab] = useState<'profile' | 'password'>('profile');

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const res = await api.updateProfile(name.trim(), email.trim());
      updateUserSession(res.token, res.user);
      setProfileMsg({ type: 'success', text: 'Profile details updated successfully!' });
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update profile' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'New passwords do not match' });
      return;
    }

    const policy = validatePassword(newPassword, 'New password');
    if (!policy.valid) {
      setPasswordMsg({ type: 'error', text: policy.errors[0] });
      return;
    }

    setPasswordSaving(true);
    setPasswordMsg(null);
    try {
      await api.changePassword(currentPassword, newPassword);
      setPasswordMsg({ type: 'success', text: 'Password updated successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordMsg({ type: 'error', text: err.message || 'Failed to update password' });
    } finally {
      setPasswordSaving(false);
    }
  };

  const isSuperAdmin = user?.email === 'admin@hostel.com' || user?.role === 'super_admin';

  return (
    <Modal title="Admin Account Settings" onClose={onClose}>
      <div className="mb-4 pb-3 border-b flex items-center justify-between" style={{ borderColor: LINE }}>
        <div className="flex items-center gap-2">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-base"
            style={{ background: BRASS, color: INK }}
          >
            {user?.name?.[0]?.toUpperCase() || 'A'}
          </div>
          <div>
            <div className="font-bold text-sm flex items-center gap-1.5" style={{ color: INK, fontFamily: "Georgia, serif" }}>
              {user?.name}
              {isSuperAdmin && (
                <span
                  className="px-2 py-0.5 text-[10px] font-sans font-bold uppercase rounded-full tracking-wider"
                  style={{ background: '#3B2411', color: '#D8CCA9', border: `1px solid ${BRASS}` }}
                >
                  Super Admin
                </span>
              )}
            </div>
            <div className="text-xs" style={{ color: BRASS_DIM }}>
              {user?.email}
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setTab('profile')}
          className="flex-1 py-1.5 text-xs font-semibold rounded-sm border transition-colors flex items-center justify-center gap-1.5"
          style={{
            borderColor: tab === 'profile' ? BRASS : LINE,
            background: tab === 'profile' ? BRASS : 'rgba(0, 0, 0, 0.04)',
            color: tab === 'profile' ? INK : '#000000',
          }}
        >
          <User size={13} /> Details
        </button>
        <button
          type="button"
          onClick={() => setTab('password')}
          className="flex-1 py-1.5 text-xs font-semibold rounded-sm border transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            borderColor: tab === 'password' ? BRASS : LINE,
            background: tab === 'password' ? BRASS : 'rgba(0, 0, 0, 0.04)',
            color: tab === 'password' ? INK : '#000000',
          }}
        >
          <KeyRound size={13} /> Change Password
        </button>
      </div>

      {tab === 'profile' ? (
        <form onSubmit={handleUpdateProfile} className="space-y-3">
          {profileMsg && (
            <div
              className="px-3 py-2 text-xs rounded-sm border font-medium"
              style={{
                background: profileMsg.type === 'success' ? '#12251B' : '#2A1414',
                borderColor: profileMsg.type === 'success' ? STAMP_GREEN : STAMP_RED,
                color: profileMsg.type === 'success' ? '#A3E635' : '#FCA5A5',
              }}
            >
              {profileMsg.text}
            </div>
          )}

          <Field label="Full Name">
            <input
              type="text"
              required
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Warden Admin"
            />
          </Field>

          <Field label="Email Address">
            <input
              type="email"
              required
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. admin@hostel.com"
            />
          </Field>

          <Field label="System Role">
            <input
              type="text"
              disabled
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm opacity-70 cursor-not-allowed font-mono"
              value={isSuperAdmin ? 'super_admin (Full Privileges)' : user?.role || 'warden'}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <BrassButton variant="outline" type="button" onClick={onClose}>
              Cancel
            </BrassButton>
            <BrassButton disabled={profileSaving} type="submit">
              <Check size={15} /> Save Details
            </BrassButton>
          </div>
        </form>
      ) : (
        <form onSubmit={handleChangePassword} className="space-y-3">
          {passwordMsg && (
            <div
              className="px-3 py-2 text-xs rounded-sm border font-medium"
              style={{
                background: passwordMsg.type === 'success' ? '#12251B' : '#2A1414',
                borderColor: passwordMsg.type === 'success' ? STAMP_GREEN : STAMP_RED,
                color: passwordMsg.type === 'success' ? '#A3E635' : '#FCA5A5',
              }}
            >
              {passwordMsg.text}
            </div>
          )}

          <Field label="Current Password">
            <input
              type="password"
              required
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder=""
            />
          </Field>

          <Field label="New Password">
            <input
              type="password"
              required
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Strong password required"
            />
            <PasswordRequirements password={newPassword} label="New password" />
          </Field>

          <Field label="Confirm New Password">
            <input
              type="password"
              required
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <BrassButton variant="outline" type="button" onClick={onClose}>
              Cancel
            </BrassButton>
            <BrassButton disabled={passwordSaving} type="submit">
              <KeyRound size={15} /> Update Password
            </BrassButton>
          </div>
        </form>
      )}
    </Modal>
  );
};
