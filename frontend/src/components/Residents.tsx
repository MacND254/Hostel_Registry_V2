import React, { useState } from 'react';
import { Student, GateLog, RegistrationSyncSummary, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { SectionTitle, Card, Stamp, BrassButton, Empty, Modal, Field, INK, BRASS_DIM, LINE, STAMP_RED } from './UI';
import { Search, Plus, Pencil, Trash2, Check, Download, FileText, Database, RefreshCw } from 'lucide-react';

const BLOCKS = ["A Block", "B Block", "C Block", "D Block"];
const FLOORS = ["Ground", "1st Floor", "2nd Floor", "3rd Floor"];

interface ResidentsProps {
  students: Student[];
  statusByStudent: Record<string, GateLog>;
  onAdd: (student: Omit<Student, 'id'>) => Promise<void>;
  onUpdate: (id: string, student: Partial<Student>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSyncRegistration?: () => Promise<RegistrationSyncSummary>;
}

export const Residents: React.FC<ResidentsProps> = ({
  students,
  statusByStudent,
  onAdd,
  onUpdate,
  onDelete,
  onSyncRegistration,
}) => {
  const [query, setQuery] = useState("");
  const [blockFilter, setBlockFilter] = useState("All");
  const [editing, setEditing] = useState<Student | "new" | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncResult, setSyncResult] = useState<RegistrationSyncSummary | null>(null);

  const filtered = students.filter((s) => {
    const matchesQuery = `${s.name} ${s.rollNo} ${s.room}`.toLowerCase().includes(query.toLowerCase());
    const matchesBlock = blockFilter === "All" || s.block === blockFilter;
    return matchesQuery && matchesBlock;
  });

  const handleExportCSV = () => {
    exportToCSV('Hostel_Resident_Roster', filtered, [
      { key: 'rollNo', label: 'Roll No' },
      { key: 'name', label: 'Resident Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'block', label: 'Block' },
      { key: 'floor', label: 'Floor' },
      { key: 'room', label: 'Room' },
      { key: 'phone', label: 'Resident Phone' },
      { key: 'guardianPhone', label: 'Guardian Phone' },
    ]);
  };

  const handleExportPDF = () => {
    exportToPDF(
      'Resident Roster',
      `Block: ${blockFilter} · ${filtered.length} resident(s)`,
      filtered.map((s) => ({
        rollNo: s.rollNo,
        name: s.name,
        gender: s.gender || 'Male',
        location: `${s.block} · ${s.floor} · ${s.room}`,
        phone: s.phone,
        guardianPhone: s.guardianPhone,
      })),
      [
        { key: 'rollNo', label: 'Roll No', width: '10%' },
        { key: 'name', label: 'Name', width: '18%' },
        { key: 'gender', label: 'Gender', width: '8%' },
        { key: 'location', label: 'Block / Floor / Room', width: '22%' },
        { key: 'phone', label: 'Phone', width: '14%' },
        { key: 'guardianPhone', label: 'Guardian Phone', width: '14%' },
      ]
    );
  };

  const handleSave = async (payload: Omit<Student, 'id'>, residentId?: string) => {
    try {
      if (residentId) {
        await onUpdate(residentId, payload);
      } else {
        await onAdd(payload);
      }
      setEditing(null);
    } catch (err: any) {
      alert(err.message || 'Failed to save resident');
      throw err;
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setDeletingBusy(true);
    try {
      await onDelete(deletingStudent.id);
      setDeletingStudent(null);
    } catch (err: any) {
      alert(err.message || 'Failed to delete resident');
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleRegistrationSync = async () => {
    if (!onSyncRegistration) return;
    setSyncBusy(true);
    setSyncResult(null);
    try {
      const result = await onSyncRegistration();
      setSyncResult(result);
    } catch (err: any) {
      alert(err.message || 'Failed to sync the registration database');
    } finally {
      setSyncBusy(false);
    }
  };

  return (
    <div>
      <SectionTitle
        eyebrow={`${students.length} ON ROLL`}
        title="Residents"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExportCSV}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> PDF
            </BrassButton>
            {onSyncRegistration && (
              <BrassButton variant="outline" lightText disabled={syncBusy} onClick={handleRegistrationSync}>
                {syncBusy ? <RefreshCw size={14} className="animate-spin" /> : <Database size={14} />}
                Sync registration DB
              </BrassButton>
            )}
            <BrassButton onClick={() => setEditing("new")}>
              <Plus size={15} /> Add resident
            </BrassButton>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-2.5 top-2.5" style={{ color: BRASS_DIM }} />
          <input
            className="ledger-input w-full pl-8 pr-3 py-2 text-sm rounded-sm"
            placeholder="Search name, roll no, room…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className="ledger-input px-3 py-2 text-sm rounded-sm"
          value={blockFilter}
          onChange={(e) => setBlockFilter(e.target.value)}
        >
          <option>All</option>
          {BLOCKS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </div>

      {syncResult && (
        <Card className="mb-4 p-3 text-xs" style={{ color: INK }}>
          <strong>Registration sync complete:</strong> {syncResult.imported} imported, {syncResult.updated} updated, {syncResult.accountsCreated} portal account(s) created, {syncResult.skipped} skipped.
        </Card>
      )}

      <Card className="overflow-x-auto">
        {filtered.length === 0 ? (
          <Empty icon={Search} text="No residents match your search." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid ${LINE}`, color: BRASS_DIM }} className="text-left text-xs uppercase">
                <th className="px-3 py-2">Roll No</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Gender</th>
                <th className="px-3 py-2">Room</th>
                <th className="px-3 py-2">Phone</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const status = statusByStudent[s.id];
                const isOut = status?.type === "OUT";
                return (
                  <tr key={s.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                    <td className="px-3 py-2 font-mono text-xs" style={{ color: INK }}>
                      {s.rollNo}
                    </td>
                    <td className="px-3 py-2 font-semibold" style={{ color: INK }}>
                      {s.name}
                    </td>
                    <td className="px-3 py-2 text-xs font-medium" style={{ color: BRASS_DIM }}>
                      {s.gender || 'Male'}
                    </td>
                    <td className="px-3 py-2" style={{ color: INK }}>
                      {s.block} · {s.room}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs" style={{ color: INK }}>
                      {s.phone}
                    </td>
                    <td className="px-3 py-2">
                      <Stamp text={isOut ? "Out" : "In"} tone={isOut ? "red" : "green"} />
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <button onClick={() => setEditing(s)} className="p-1 hover:opacity-70" style={{ color: BRASS_DIM }} title="Edit resident">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => setDeletingStudent(s)} className="p-1 hover:opacity-70" style={{ color: STAMP_RED }} title="Delete resident">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {editing && (
        <StudentModal
          key={editing === 'new' ? 'new' : editing.id}
          student={editing === 'new' ? null : editing}
          residentId={editing === 'new' ? undefined : editing.id}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}

      {deletingStudent && (
        <Modal title="Confirm Remove Resident" onClose={() => setDeletingStudent(null)}>
          <p className="text-sm mb-4" style={{ color: INK }}>
            Are you sure you want to remove resident <strong>{deletingStudent.name}</strong> ({deletingStudent.rollNo}, {deletingStudent.block} {deletingStudent.room}) from the registry?
          </p>
          <div className="flex justify-end gap-2">
            <BrassButton variant="outline" onClick={() => setDeletingStudent(null)}>
              Cancel
            </BrassButton>
            <BrassButton disabled={deletingBusy} onClick={handleConfirmDelete}>
              <Trash2 size={15} /> Remove Resident
            </BrassButton>
          </div>
        </Modal>
      )}
    </div>
  );
};

const GENDER_OPTIONS = ['Male', 'Female', 'Other'] as const;

function buildStudentForm(student: Student | null) {
  if (!student) {
    return {
      studentId: '',
      rollNo: '',
      name: '',
      gender: 'Male' as const,
      block: BLOCKS[0],
      floor: FLOORS[0],
      room: '',
      phone: '',
      guardianPhone: '',
    };
  }

  const normalizedGender = GENDER_OPTIONS.find(
    (option) => option.toLowerCase() === String(student.gender || 'Male').trim().toLowerCase()
  ) || 'Male';

  return {
    studentId: student.studentId || '',
    rollNo: student.rollNo,
    name: student.name,
    gender: normalizedGender,
    block: student.block,
    floor: student.floor,
    room: student.room,
    phone: student.phone,
    guardianPhone: student.guardianPhone,
  };
}

function StudentModal({
  student,
  residentId,
  onSave,
  onClose,
}: {
  student: Student | null;
  residentId?: string;
  onSave: (payload: Omit<Student, 'id'>, residentId?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(() => buildStudentForm(student));
  const [saving, setSaving] = useState(false);
  const valid = form.rollNo.trim() && form.name.trim() && form.room.trim();

  const handleSubmit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      const payload: Omit<Student, 'id'> = {
        studentId: form.studentId.trim() || undefined,
        rollNo: form.rollNo.trim(),
        name: form.name.trim(),
        gender: form.gender,
        block: form.block,
        floor: form.floor,
        room: form.room.trim(),
        phone: form.phone,
        guardianPhone: form.guardianPhone,
      };
      await onSave(payload, residentId);
    } catch {
      // Error surfaced by handleSave
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} title={student ? "Edit resident" : "Add resident"}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Roll number *">
          <input
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.rollNo}
            onChange={(e) => setForm({ ...form, rollNo: e.target.value })}
            placeholder="e.g. CS22B011"
          />
        </Field>
        <Field label="Full name *">
          <input
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Arjun Mehta"
          />
        </Field>
        <Field label="Gender *">
          <select
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value as typeof form.gender })}
          >
            {GENDER_OPTIONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </Field>
        <Field label="Student ID (Optional)">
          <input
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.studentId || ""}
            onChange={(e) => setForm({ ...form, studentId: e.target.value })}
            placeholder="e.g. STU-2026-011"
          />
        </Field>
        <Field label="Block">
          <select
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.block}
            onChange={(e) => setForm({ ...form, block: e.target.value })}
          >
            {BLOCKS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </Field>
        <Field label="Floor">
          <select
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.floor}
            onChange={(e) => setForm({ ...form, floor: e.target.value })}
          >
            {FLOORS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </Field>
        <Field label="Room number *">
          <input
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.room}
            onChange={(e) => setForm({ ...form, room: e.target.value })}
            placeholder="e.g. 104"
          />
        </Field>
        <Field label="Phone">
          <input
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="9820011234"
          />
        </Field>
        <Field label="Guardian phone">
          <input
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={form.guardianPhone}
            onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
            placeholder="9876543210"
          />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <BrassButton variant="outline" onClick={onClose}>
          Cancel
        </BrassButton>
        <BrassButton disabled={!valid || saving} onClick={handleSubmit}>
          <Check size={15} /> Save
        </BrassButton>
      </div>
    </Modal>
  );
}
