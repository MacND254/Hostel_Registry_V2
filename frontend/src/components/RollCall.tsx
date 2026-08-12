import React, { useState } from 'react';
import { Student, GateLog, RollCallSession, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { SectionTitle, Card, Stamp, BrassButton, Empty, Modal, Field, INK, BRASS, BRASS_DIM, PAPER, LINE, STAMP_GREEN, STAMP_RED, fmtDateTime, fmtDate } from './UI';
import { ClipboardList, Check, Download, FileText } from 'lucide-react';

const BLOCKS = ["A Block", "B Block", "C Block", "D Block"];
const RC_STATUSES = ["Present", "Absent", "On Leave"] as const;

interface RollCallProps {
  students: Student[];
  rollcalls: RollCallSession[];
  statusByStudent: Record<string, GateLog>;
  onSaveRollCall: (session: { block: string; date?: string; records: Record<string, string> }) => Promise<void>;
}

export const RollCall: React.FC<RollCallProps> = ({
  students,
  rollcalls,
  statusByStudent,
  onSaveRollCall,
}) => {
  const [block, setBlock] = useState("All");
  const [draft, setDraft] = useState<{ block: string; records: Record<string, 'Present' | 'Absent' | 'On Leave'> } | null>(null);
  const [viewing, setViewing] = useState<RollCallSession | null>(null);
  const [saving, setSaving] = useState(false);

  const roster = block === "All" ? students : students.filter((s) => s.block === block);

  const startSession = () => {
    const records: Record<string, 'Present' | 'Absent' | 'On Leave'> = {};
    roster.forEach((s) => {
      records[s.id] = statusByStudent[s.id]?.type === "OUT" ? "On Leave" : "Present";
    });
    setDraft({ records, block });
  };

  const setStatus = (studentId: string, status: 'Present' | 'Absent' | 'On Leave') => {
    if (!draft) return;
    setDraft({ ...draft, records: { ...draft.records, [studentId]: status } });
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await onSaveRollCall({
        block: draft.block,
        records: draft.records,
      });
      setDraft(null);
    } finally {
      setSaving(false);
    }
  };

  const presentCount = draft ? Object.values(draft.records).filter((v) => v === "Present").length : 0;
  const history = [...rollcalls].sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());

  const handleExportCSV = () => {
    const rows: any[] = [];
    history.forEach(rc => {
      Object.entries(rc.records).forEach(([stuId, st]) => {
        const s = students.find(x => x.id === stuId);
        rows.push({
          sessionDate: fmtDateTime(rc.takenAt),
          block: rc.block,
          studentName: s?.name || 'Unknown',
          rollNo: s?.rollNo || '',
          room: s?.room || '',
          attendance: st,
        });
      });
    });
    exportToCSV('RollCall_Attendance_Logs', rows, [
      { key: 'sessionDate', label: 'Session Date' },
      { key: 'block', label: 'Block' },
      { key: 'studentName', label: 'Resident Name' },
      { key: 'rollNo', label: 'Roll No' },
      { key: 'room', label: 'Room' },
      { key: 'attendance', label: 'Status' },
    ]);
  };

  const handleExportPDF = () => {
    const rows: any[] = [];
    history.forEach(rc => {
      Object.entries(rc.records).forEach(([stuId, st]) => {
        const s = students.find(x => x.id === stuId);
        rows.push({
          date: fmtDateTime(rc.takenAt),
          block: rc.block,
          student: `${s?.name || 'Unknown'} (${s?.rollNo || ''})`,
          room: `${s?.block || ''} ${s?.room || ''}`,
          status: st,
        });
      });
    });
    exportToPDF(
      'Roll Call Attendance Report',
      `Attendance Log · ${history.length} Session(s)`,
      rows,
      [
        { key: 'date', label: 'Taken At', width: '20%' },
        { key: 'block', label: 'Block', width: '15%' },
        { key: 'student', label: 'Resident', width: '30%' },
        { key: 'room', label: 'Room', width: '15%' },
        { key: 'status', label: 'Status', width: '20%' },
      ]
    );
  };

  return (
    <div>
      <SectionTitle
        eyebrow="ATTENDANCE"
        title="Roll call"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExportCSV}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> PDF
            </BrassButton>
          </div>
        }
      />

      {!draft ? (
        <Card className="p-4 mb-6 flex flex-wrap items-end gap-3">
          <Field label="Block">
            <select
              className="ledger-input px-3 py-2 text-sm rounded-sm"
              value={block}
              onChange={(e) => setBlock(e.target.value)}
            >
              <option>All</option>
              {BLOCKS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </Field>
          <BrassButton onClick={startSession}>
            <ClipboardList size={15} /> Start roll call ({roster.length} residents)
          </BrassButton>
        </Card>
      ) : (
        <Card className="p-4 mb-6">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div>
              <div className="font-bold text-base" style={{ color: INK, fontFamily: "Georgia, serif" }}>
                {draft.block} — {fmtDate()}
              </div>
              <div className="text-xs" style={{ color: BRASS_DIM }}>
                {presentCount} / {roster.length} marked present
              </div>
            </div>
            <div className="flex gap-2">
              <BrassButton variant="outline" onClick={() => setDraft(null)}>
                Discard
              </BrassButton>
              <BrassButton disabled={saving} onClick={handleSave}>
                <Check size={15} /> Save roll call
              </BrassButton>
            </div>
          </div>
          <div className="divide-y" style={{ borderColor: LINE }}>
            {roster.map((s) => (
              <div key={s.id} className="py-2 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="font-semibold text-sm" style={{ color: INK }}>
                    {s.name}
                  </span>
                  <span className="ml-2 text-xs font-mono" style={{ color: BRASS_DIM }}>
                    {s.rollNo} · {s.room}
                  </span>
                </div>
                <div className="flex gap-1">
                  {RC_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(s.id, st)}
                      className="px-2 py-1 text-xs font-semibold rounded-sm border transition-colors"
                      style={{
                        borderColor: draft.records[s.id] === st ? BRASS : LINE,
                        background: draft.records[s.id] === st ? BRASS : "transparent",
                        color: draft.records[s.id] === st ? INK : BRASS_DIM,
                      }}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <h3 style={{ fontFamily: "Georgia, serif", color: PAPER }} className="font-bold mb-2 text-sm">
        Past sessions
      </h3>
      {history.length === 0 ? (
        <Card className="p-4">
          <Empty icon={ClipboardList} text="No roll calls have been recorded yet." />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {history.map((h) => {
            const vals = Object.values(h.records);
            const present = vals.filter((v) => v === "Present").length;
            const absent = vals.filter((v) => v === "Absent").length;
            return (
              <button key={h.id} onClick={() => setViewing(h)} className="text-left w-full">
                <Card className="p-3.5 hover:shadow-md transition-shadow cursor-pointer">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm" style={{ color: INK }}>
                      {h.block}
                    </span>
                    <span className="text-xs" style={{ color: BRASS_DIM }}>
                      {fmtDateTime(h.takenAt)}
                    </span>
                  </div>
                  <div className="text-xs mt-1.5" style={{ color: INK }}>
                    <span style={{ color: STAMP_GREEN }} className="font-semibold">
                      {present} present
                    </span>
                    {" · "}
                    <span style={{ color: STAMP_RED }} className="font-semibold">
                      {absent} absent
                    </span>
                    {" · "}{vals.length} total
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      {viewing && (
        <Modal title={`${viewing.block} — ${fmtDate(viewing.takenAt)}`} onClose={() => setViewing(null)}>
          <div className="divide-y max-h-[60vh] overflow-y-auto" style={{ borderColor: LINE }}>
            {Object.entries(viewing.records).map(([sid, status]) => {
              const s = students.find((x) => x.id === sid);
              return (
                <div key={sid} className="py-1.5 flex items-center justify-between text-sm">
                  <span style={{ color: INK }}>
                    {s?.name ?? "Removed resident"}{" "}
                    <span className="text-xs font-mono" style={{ color: BRASS_DIM }}>
                      {s?.rollNo}
                    </span>
                  </span>
                  <Stamp text={status} tone={status === "Present" ? "green" : status === "Absent" ? "red" : "brass"} />
                </div>
              );
            })}
          </div>
        </Modal>
      )}
    </div>
  );
};
