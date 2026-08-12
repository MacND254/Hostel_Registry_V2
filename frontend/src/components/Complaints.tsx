import React, { useState } from 'react';
import { Student, Complaint, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { SectionTitle, Card, BrassButton, Empty, Modal, Field, StatusPill, INK, BRASS, BRASS_DIM, PAPER, PAPER_DARK, LINE, STAMP_RED, fmtDateTime } from './UI';
import { Plus, Pencil, Check, AlertCircle, MessageSquareWarning, Download, FileText } from 'lucide-react';

const STATUS_FLOW = ["Open", "In Progress", "Resolved"];
const COMPLAINT_CATEGORIES = [
  "Electrical", "Plumbing", "Wi-Fi / Internet", "Mess / Food",
  "Cleanliness", "Furniture", "Safety / Security", "Other",
];

interface ComplaintsProps {
  students: Student[];
  complaints: Complaint[];
  onAddComplaint: (complaint: { studentId: string; category: string; priority: string; description: string }) => Promise<void>;
  onUpdateComplaint: (id: string, update: { status?: string; response?: string }) => Promise<void>;
}

export const Complaints: React.FC<ComplaintsProps> = ({
  students,
  complaints,
  onAddComplaint,
  onUpdateComplaint,
}) => {
  const [filter, setFilter] = useState("All");
  const [adding, setAdding] = useState(false);

  const handleAdd = async (form: any) => {
    await onAddComplaint(form);
    setAdding(false);
  };

  const filtered = filter === "All" ? complaints : complaints.filter((c) => c.status === filter);
  const sorted = [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleExportCSV = () => {
    const formatted = sorted.map(c => {
      const s = students.find(x => x.id === c.studentId);
      return {
        studentName: s?.name || 'Unknown',
        studentRollNo: s?.rollNo || '',
        location: `${s?.block || ''} ${s?.room || ''}`,
        category: c.category,
        priority: c.priority,
        status: c.status,
        description: c.description,
        response: c.response || '',
        date: fmtDateTime(c.createdAt),
      };
    });
    exportToCSV('Hostel_Complaints', formatted, [
      { key: 'date', label: 'Date' },
      { key: 'studentName', label: 'Resident Name' },
      { key: 'studentRollNo', label: 'Roll No' },
      { key: 'location', label: 'Block & Room' },
      { key: 'category', label: 'Category' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' },
      { key: 'description', label: 'Description' },
      { key: 'response', label: 'Warden Response' },
    ]);
  };

  const handleExportPDF = () => {
    const formatted = sorted.map(c => {
      const s = students.find(x => x.id === c.studentId);
      return {
        date: fmtDateTime(c.createdAt),
        student: `${s?.name || 'Unknown'} (${s?.rollNo || ''}) — ${s?.block || ''} ${s?.room || ''}`,
        category: c.category,
        priority: c.priority,
        status: c.status,
        issue: c.description,
      };
    });
    exportToPDF(
      'Complaints Register',
      `Filter: ${filter} · ${sorted.length} complaint(s)`,
      formatted,
      [
        { key: 'date', label: 'Date', width: '16%' },
        { key: 'student', label: 'Resident & Room', width: '24%' },
        { key: 'category', label: 'Category', width: '15%' },
        { key: 'priority', label: 'Priority', width: '10%' },
        { key: 'status', label: 'Status', width: '10%' },
        { key: 'issue', label: 'Description', width: '25%' },
      ]
    );
  };

  return (
    <div>
      <SectionTitle
        eyebrow={`${complaints.filter((c) => c.status !== "Resolved").length} OPEN`}
        title="Complaints"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExportCSV}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> PDF
            </BrassButton>
            <BrassButton onClick={() => setAdding(true)}>
              <Plus size={15} /> Log complaint
            </BrassButton>
          </div>
        }
      />

      <div className="flex gap-2 mb-4 flex-wrap">
        {["All", ...STATUS_FLOW].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 text-xs font-semibold rounded-full border transition-colors"
            style={{
              borderColor: filter === f ? BRASS : LINE,
              background: filter === f ? BRASS : "transparent",
              color: filter === f ? INK : PAPER,
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <Card className="p-4">
          <Empty icon={MessageSquareWarning} text="No complaints match this filter." />
        </Card>
      ) : (
        <div className="space-y-3">
          {sorted.map((c) => {
            const s = students.find((x) => x.id === c.studentId);
            return (
              <Card key={c.id} className="p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm" style={{ color: INK, fontFamily: "Georgia, serif" }}>
                        {c.category}
                      </span>
                      <StatusPill status={c.status} />
                      {c.priority === "High" && <AlertCircle size={14} style={{ color: STAMP_RED }} />}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: BRASS_DIM }}>
                      {s?.name ?? "Unknown"} · {s?.block} {s?.room} · {fmtDateTime(c.createdAt)}
                    </div>
                  </div>
                  <select
                    className="ledger-input text-xs px-2 py-1 rounded-sm cursor-pointer"
                    value={c.status}
                    onChange={(e) => onUpdateComplaint(c.id, { status: e.target.value })}
                  >
                    {STATUS_FLOW.map((st) => (
                      <option key={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <p className="text-sm mt-2" style={{ color: INK }}>
                  {c.description}
                </p>
                <ResponseBox complaint={c} onSave={(r) => onUpdateComplaint(c.id, { response: r })} />
              </Card>
            );
          })}
        </div>
      )}

      {adding && (
        <ComplaintModal students={students} onSave={handleAdd} onClose={() => setAdding(false)} />
      )}
    </div>
  );
};

function ResponseBox({
  complaint,
  onSave,
}: {
  complaint: Complaint;
  onSave: (response: string) => Promise<void>;
}) {
  const [value, setValue] = useState(complaint.response || "");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSaveResponse = async () => {
    setSaving(true);
    try {
      await onSave(value);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (!editing && !complaint.response) {
    return (
      <button onClick={() => setEditing(true)} className="text-xs font-semibold mt-2 hover:underline" style={{ color: BRASS_DIM }}>
        + Add warden response
      </button>
    );
  }

  if (!editing) {
    return (
      <div
        style={{ background: PAPER_DARK, borderLeft: `3px solid ${BRASS}` }}
        className="mt-2 px-3 py-2 text-xs rounded-sm flex items-start justify-between gap-2"
      >
        <span style={{ color: INK }}>{complaint.response}</span>
        <button onClick={() => setEditing(true)} style={{ color: BRASS_DIM }} className="p-1 hover:opacity-70">
          <Pencil size={12} />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 flex gap-2">
      <input
        className="ledger-input flex-1 px-2.5 py-1.5 text-xs rounded-sm"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Note action taken…"
      />
      <BrassButton disabled={saving} onClick={handleSaveResponse}>
        <Check size={13} />
      </BrassButton>
    </div>
  );
}

function ComplaintModal({
  students,
  onSave,
  onClose,
}: {
  students: Student[];
  onSave: (form: any) => Promise<void>;
  onClose: () => void;
}) {
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [category, setCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [priority, setPriority] = useState("Normal");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const valid = studentId && description.trim();

  const handleSubmit = async () => {
    if (!valid) return;
    setSubmitting(true);
    try {
      await onSave({ studentId, category, priority, description });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Log a complaint" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Resident">
          <select
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.rollNo}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select
              className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select
              className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option>Normal</option>
              <option>High</option>
            </select>
          </Field>
        </div>
        <Field label="Description">
          <textarea
            className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue…"
          />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <BrassButton variant="outline" onClick={onClose}>
          Cancel
        </BrassButton>
        <BrassButton disabled={!valid || submitting} onClick={handleSubmit}>
          <Check size={15} /> Submit
        </BrassButton>
      </div>
    </Modal>
  );
}
