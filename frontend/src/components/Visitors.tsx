import React, { useState, useEffect } from 'react';
import { api, Visitor, Student, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { Card, SectionTitle, BrassButton, Empty, BRASS_DIM, INK, LINE, fmtDate } from './UI';
import { UserCheck, Plus, LogOut, Download, Users, Phone, Clock, FileText } from 'lucide-react';

export const VisitorsModule: React.FC = () => {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterActive, setFilterActive] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [studentId, setStudentId] = useState('');
  const [relation, setRelation] = useState('Parent');
  const [purpose, setPurpose] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [visData, stuData] = await Promise.all([api.getVisitors(), api.getStudents()]);
      setVisitors(visData);
      setStudents(stuData);
    } catch (err) {
      console.error('Failed to load visitor data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !visitorPhone.trim() || !studentId) return;
    setBusy(true);
    try {
      await api.createVisitor({ visitorName, visitorPhone, studentId, relation, purpose });
      setVisitorName('');
      setVisitorPhone('');
      setStudentId('');
      setRelation('Parent');
      setPurpose('');
      setEditing(false);
      loadData();
    } catch (err) {
      alert('Failed to log visitor entry');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckout = async (id: string) => {
    try {
      await api.checkoutVisitor(id);
      loadData();
    } catch (err) {
      alert('Failed to log visitor checkout');
    }
  };

  const handleExport = () => {
    exportToCSV('Hostel_Visitor_Logbook', filtered, [
      { key: 'visitorName', label: 'Visitor Name' },
      { key: 'visitorPhone', label: 'Visitor Phone' },
      { key: 'studentName', label: 'Host Resident' },
      { key: 'studentRollNo', label: 'Roll No' },
      { key: 'studentBlock', label: 'Block' },
      { key: 'studentRoom', label: 'Room' },
      { key: 'relation', label: 'Relation' },
      { key: 'purpose', label: 'Purpose' },
      { key: 'timeIn', label: 'Time IN' },
      { key: 'timeOut', label: 'Time OUT' },
    ]);
  };

  const handleExportPDF = () => {
    exportToPDF(
      'Visitor & Guest Logbook',
      `Visitor Records · ${filtered.length} Entry(s)`,
      filtered.map(v => ({
        visitor: `${v.visitorName} (${v.visitorPhone})`,
        host: `${v.studentName || v.studentId} (${v.studentRollNo || ''}) — ${v.studentBlock || ''} Room ${v.studentRoom || ''}`,
        relation: `${v.relation} — ${v.purpose || 'Personal'}`,
        timeIn: fmtDate(v.timeIn),
        timeOut: v.timeOut ? fmtDate(v.timeOut) : 'ACTIVE',
      })),
      [
        { key: 'timeIn', label: 'Time IN', width: '15%' },
        { key: 'timeOut', label: 'Time OUT', width: '15%' },
        { key: 'visitor', label: 'Visitor Name & Phone', width: '22%' },
        { key: 'host', label: 'Host Resident', width: '28%' },
        { key: 'relation', label: 'Relation / Purpose', width: '20%' },
      ]
    );
  };

  const activeCount = visitors.filter((v) => !v.timeOut).length;

  const filtered = visitors.filter((v) => {
    const matchesSearch =
      v.visitorName.toLowerCase().includes(search.toLowerCase()) ||
      v.visitorPhone.toLowerCase().includes(search.toLowerCase()) ||
      (v.studentName && v.studentName.toLowerCase().includes(search.toLowerCase())) ||
      (v.studentRollNo && v.studentRollNo.toLowerCase().includes(search.toLowerCase()));
    const matchesActive = filterActive ? !v.timeOut : true;
    return matchesSearch && matchesActive;
  });

  return (
    <div>
      <SectionTitle
        eyebrow={`${visitors.length} TOTAL VISITS · ${activeCount} CURRENTLY IN HOSTEL`}
        title="Visitor & Guest Logbook"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExport}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> PDF
            </BrassButton>
            <BrassButton onClick={() => setEditing(true)}>
              <Plus size={15} /> Log Visitor Entry
            </BrassButton>
          </div>
        }
      />

      {editing && (
        <Card className="p-4 mb-6 border-l-4 border-indigo-600">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2" style={{ color: INK }}>
            <UserCheck size={16} /> New Visitor Check-In Form
          </h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                  Visitor Full Name *
                </label>
                <input
                  type="text"
                  required
                  className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                  placeholder="e.g. Rajesh Kumar"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                  Visitor Contact Phone *
                </label>
                <input
                  type="text"
                  required
                  className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                  placeholder="e.g. 9820011223"
                  value={visitorPhone}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                  Host Resident *
                </label>
                <select
                  required
                  className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                >
                  <option value="">-- Select Resident --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.rollNo}) — {s.block} Room {s.room}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                  Relationship to Resident
                </label>
                <select
                  className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                >
                  <option value="Parent">Parent (Father / Mother)</option>
                  <option value="Relative">Relative / Guardian</option>
                  <option value="Friend">Friend / Classmate</option>
                  <option value="Vendor">Vendor / Official</option>
                  <option value="Other">Other Visitor</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                Purpose of Visit
              </label>
              <input
                type="text"
                className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                placeholder="e.g. Delivering luggage / Brief meeting..."
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <BrassButton variant="outline" type="button" onClick={() => setEditing(false)}>
                Cancel
              </BrassButton>
              <BrassButton type="submit" disabled={busy}>
                Confirm Check-In
              </BrassButton>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-4 mb-4">
        <div className="flex gap-2 items-center flex-wrap justify-between">
          <input
            className="ledger-input flex-1 px-3 py-2 text-sm rounded-sm min-w-[200px]"
            placeholder="Search by visitor name, phone, or resident name/roll..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <button
            onClick={() => setFilterActive(!filterActive)}
            className={`px-3 py-2 text-xs font-semibold rounded-sm border transition-colors flex items-center gap-1.5 ${
              filterActive ? 'bg-amber-100 text-amber-900 border-amber-400 font-bold' : 'bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            <Clock size={14} /> Show Currently Active Visitors ({activeCount})
          </button>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
          Loading visitor logbook...
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-4">
          <Empty icon={Users} text="No visitor records found matching search." />
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm" style={{ borderColor: LINE }}>
            <thead>
              <tr className="border-b text-xs font-semibold uppercase tracking-wider" style={{ borderColor: LINE, color: BRASS_DIM }}>
                <th className="p-3">Visitor Info</th>
                <th className="p-3">Resident Host</th>
                <th className="p-3">Relation & Purpose</th>
                <th className="p-3">Time IN</th>
                <th className="p-3">Time OUT</th>
                <th className="p-3 text-right">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: LINE }}>
              {filtered.map((v) => {
                const isActive = !v.timeOut;
                return (
                  <tr key={v.id} className="hover:bg-black/5 transition-colors">
                    <td className="p-3 font-semibold" style={{ color: INK }}>
                      <div>{v.visitorName}</div>
                      <div className="text-xs font-mono font-normal flex items-center gap-1" style={{ color: BRASS_DIM }}>
                        <Phone size={12} /> {v.visitorPhone}
                      </div>
                    </td>

                    <td className="p-3 text-xs">
                      <div className="font-semibold" style={{ color: INK }}>
                        {v.studentName || v.studentId}
                      </div>
                      <div className="font-mono text-[11px]" style={{ color: BRASS_DIM }}>
                        {v.studentRollNo} · {v.studentBlock} Room {v.studentRoom}
                      </div>
                    </td>

                    <td className="p-3 text-xs">
                      <span className="px-2 py-0.5 text-[11px] font-semibold rounded-xs bg-slate-200 text-slate-800 mr-2">
                        {v.relation}
                      </span>
                      <span style={{ color: INK }}>{v.purpose || 'Personal'}</span>
                    </td>

                    <td className="p-3 text-xs font-mono" style={{ color: BRASS_DIM }}>
                      {fmtDate(v.timeIn)}
                    </td>

                    <td className="p-3 text-xs font-mono" style={{ color: BRASS_DIM }}>
                      {v.timeOut ? fmtDate(v.timeOut) : <span className="text-amber-700 font-semibold flex items-center gap-1"><Clock size={12} /> Active</span>}
                    </td>

                    <td className="p-3 text-right">
                      {isActive ? (
                        <button
                          onClick={() => handleCheckout(v.id)}
                          className="px-2.5 py-1 text-xs font-bold rounded-sm bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1 ml-auto"
                          title="Record Visitor Departure"
                        >
                          <LogOut size={13} /> Check OUT
                        </button>
                      ) : (
                        <span className="text-xs font-mono text-slate-500">Completed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
