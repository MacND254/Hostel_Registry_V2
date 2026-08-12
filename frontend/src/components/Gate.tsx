import React, { useState, useEffect } from 'react';
import { Student, GateLog, OverdueGateLog, LeaveRequest, api, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { SectionTitle, Card, Stamp, BrassButton, Empty, Field, INK, BRASS_DIM, PAPER, LINE, fmtDateTime } from './UI';
import { Search, LogIn, LogOut, X, AlertTriangle, Phone, Download, FileText, Clock, UserCheck, Filter } from 'lucide-react';

interface GateProps {
  students: Student[];
  logs: GateLog[];
  statusByStudent: Record<string, GateLog>;
  onLogAction: (action: {
    studentId: string;
    type: 'IN' | 'OUT';
    reason?: string;
    destination?: string;
    expectedReturn?: string;
  }) => Promise<void>;
  onRefreshData?: () => Promise<void>;
}

export const Gate: React.FC<GateProps> = ({
  students,
  logs,
  statusByStudent,
  onLogAction,
  onRefreshData,
}) => {
  const [query, setQuery] = useState("");
  const [logSearch, setLogSearch] = useState("");
  const [logTypeFilter, setLogTypeFilter] = useState<'All' | 'IN' | 'OUT'>('All');
  const [selected, setSelected] = useState<Student | null>(null);
  const [reason, setReason] = useState("");
  const [destination, setDestination] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [overdueLogs, setOverdueLogs] = useState<OverdueGateLog[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveLoading, setLeaveLoading] = useState(true);
  const [leaveUpdating, setLeaveUpdating] = useState<string | null>(null);
  const [leaveResponses, setLeaveResponses] = useState<Record<string, string>>({});
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<'action' | 'currently_out' | 'leave_requests'>('action');

  const loadOverdue = async () => {
    try {
      const data = await api.getOverdueGateLogs();
      setOverdueLogs(data);
    } catch (err) {
      console.error('Failed to load overdue gate logs:', err);
    }
  };

  useEffect(() => {
    loadOverdue();
  }, [logs]);

  const loadLeaveRequests = async () => {
    try {
      setLeaveLoading(true);
      setLeaveError(null);
      const data = await api.getLeaveRequests();
      setLeaveRequests(data);
    } catch (err: any) {
      setLeaveError(err.message || 'Failed to load leave and checkout requests');
    } finally {
      setLeaveLoading(false);
    }
  };

  useEffect(() => {
    loadLeaveRequests();
  }, []);

  const searchResults = query.length > 0
    ? students.filter((s) => `${s.name} ${s.rollNo} ${s.room} ${s.block}`.toLowerCase().includes(query.toLowerCase())).slice(0, 8)
    : [];

  const selStatus = selected ? statusByStudent[selected.id] : null;
  const isOut = selStatus?.type === "OUT";

  const handleAction = async (type: 'IN' | 'OUT') => {
    if (!selected) return;
    setSubmitting(true);
    try {
      await onLogAction({
        studentId: selected.id,
        type,
        reason: type === "OUT" ? reason : "",
        destination: type === "OUT" ? destination : "",
        expectedReturn: type === "OUT" ? expectedReturn : "",
      });
      setReason("");
      setDestination("");
      setExpectedReturn("");
      setSelected(null);
      setQuery("");
      loadOverdue();
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickCheckIn = async (studentId: string) => {
    try {
      await onLogAction({ studentId, type: 'IN' });
      loadOverdue();
    } catch (err) {
      alert('Failed to check in resident');
    }
  };

  const handleExportGateLogs = () => {
    const formatted = filteredLogs.map(l => {
      const s = students.find(x => x.id === l.studentId);
      return {
        studentName: s?.name || 'Unknown',
        studentRollNo: s?.rollNo || '',
        block: s?.block || '',
        room: s?.room || '',
        type: l.type,
        destination: l.destination || '',
        reason: l.reason || '',
        expectedReturn: l.expectedReturn || '',
        timestamp: l.time
      };
    });
    exportToCSV('Gate_Movement_Logs', formatted, [
      { key: 'studentName', label: 'Resident Name' },
      { key: 'studentRollNo', label: 'Roll No' },
      { key: 'block', label: 'Block' },
      { key: 'room', label: 'Room' },
      { key: 'type', label: 'Movement' },
      { key: 'destination', label: 'Destination' },
      { key: 'reason', label: 'Reason' },
      { key: 'expectedReturn', label: 'Expected Return' },
      { key: 'timestamp', label: 'Timestamp' }
    ]);
  };

  const handleExportGatePDF = () => {
    const formatted = filteredLogs.map(l => {
      const s = students.find(x => x.id === l.studentId);
      return {
        student: `${s?.name || 'Unknown'} (${s?.rollNo || ''})`,
        location: `${s?.block || ''} Room ${s?.room || ''}`,
        type: l.type,
        destination: l.destination || 'N/A',
        expectedReturn: l.expectedReturn ? fmtDateTime(l.expectedReturn) : 'N/A',
        timestamp: fmtDateTime(l.time),
      };
    });
    exportToPDF(
      'Gate Movement Logs',
      `Gate Movement Report · ${formatted.length} entry(s)`,
      formatted,
      [
        { key: 'timestamp', label: 'Timestamp', width: '18%' },
        { key: 'student', label: 'Resident', width: '22%' },
        { key: 'location', label: 'Block / Room', width: '15%' },
        { key: 'type', label: 'Type', width: '10%' },
        { key: 'destination', label: 'Destination', width: '18%' },
        { key: 'expectedReturn', label: 'Expected Return', width: '17%' },
      ]
    );
  };

  const currentlyOutStudents = students.filter(s => statusByStudent[s.id]?.type === 'OUT');
  const activeLeaveRequestCount = leaveRequests.filter((request) =>
    ['Pending', 'Approved', 'Checked Out'].includes(request.status)
  ).length;

  const handleReviewLeaveRequest = async (request: LeaveRequest, status: string) => {
    setLeaveUpdating(`${request.id}:${status}`);
    try {
      await api.updateLeaveRequest(request.id, {
        status,
        staffResponse: leaveResponses[request.id] || '',
      });
      await loadLeaveRequests();
      if ((status === 'Checked Out' || status === 'Returned') && onRefreshData) {
        await onRefreshData();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update leave request');
    } finally {
      setLeaveUpdating(null);
    }
  };

  const filteredLogs = logs
    .filter(l => {
      const s = students.find(x => x.id === l.studentId);
      const matchesSearch = `${s?.name} ${s?.rollNo} ${l.destination} ${l.reason}`.toLowerCase().includes(logSearch.toLowerCase());
      const matchesType = logTypeFilter === 'All' || l.type === logTypeFilter;
      return matchesSearch && matchesType;
    })
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

  return (
    <div className="space-y-6">
      <SectionTitle
        eyebrow="MAIN GATE ACCESS & MOVEMENT CONTROL"
        title="Check In / Check Out"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExportGateLogs}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportGatePDF}>
              <FileText size={14} /> PDF
            </BrassButton>
          </div>
        }
      />

      {/* Overdue Return Warnings Banner */}
      {overdueLogs.length > 0 && (
        <Card className="p-4 border-l-4 border-red-600 bg-red-950/20">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
              <h3 className="font-bold text-sm text-red-700 flex items-center gap-1.5">
                <AlertTriangle size={16} /> OVERDUE RETURN ALERTS ({overdueLogs.length} Resident{overdueLogs.length > 1 ? 's' : ''})
              </h3>
            </div>
            <span className="text-xs font-mono text-red-700 font-semibold">Exceeded Expected Return Time</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider text-red-800 border-red-200">
                  <th className="p-2">Overdue Resident</th>
                  <th className="p-2">Destination / Purpose</th>
                  <th className="p-2">Expected Return</th>
                  <th className="p-2">Emergency Contacts</th>
                  <th className="p-2 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-200">
                {overdueLogs.map((o) => (
                  <tr key={o.id} className="hover:bg-red-50/50">
                    <td className="p-2 font-semibold text-slate-900">
                      <div>{o.studentName}</div>
                      <div className="text-[11px] font-mono text-slate-600">
                        {o.studentRollNo} · {o.studentBlock} Room {o.studentRoom}
                      </div>
                    </td>
                    <td className="p-2 text-slate-800">
                      <div><strong>Destination:</strong> {o.destination || 'Not specified'}</div>
                      <div className="text-[11px] text-slate-600">{o.reason}</div>
                    </td>
                    <td className="p-2 font-mono text-red-700 font-bold">
                      {fmtDateTime(o.expectedReturn)}
                    </td>
                    <td className="p-2 font-mono text-[11px] text-slate-700">
                      <div className="flex items-center gap-1"><Phone size={10} /> Resident: {o.studentPhone}</div>
                      <div className="flex items-center gap-1 text-slate-500"><Phone size={10} /> Guardian: {o.guardianPhone}</div>
                    </td>
                    <td className="p-2 text-right">
                      <button
                        onClick={() => handleQuickCheckIn(o.studentId)}
                        className="px-2.5 py-1 bg-red-700 hover:bg-red-800 text-white rounded-xs font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <LogIn size={12} /> Log Return IN
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Main Gate Control Cards */}
      <div className="space-y-4">
        {/* Module Sub-tabs */}
        <div className="flex items-center gap-2 border-b border-slate-700 pb-1">
          <button
            onClick={() => setViewTab('action')}
            className={`px-3 py-1.5 text-xs font-bold rounded-t-sm transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewTab === 'action'
                ? 'bg-amber-900/40 text-amber-300 border-b-2 border-amber-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <LogOut size={14} /> Movement Control Panel
          </button>
          <button
            onClick={() => setViewTab('currently_out')}
            className={`px-3 py-1.5 text-xs font-bold rounded-t-sm transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewTab === 'currently_out'
                ? 'bg-amber-900/40 text-amber-300 border-b-2 border-amber-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserCheck size={14} /> Currently Out Directory ({currentlyOutStudents.length})
          </button>
          <button
            onClick={() => setViewTab('leave_requests')}
            className={`px-3 py-1.5 text-xs font-bold rounded-t-sm transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewTab === 'leave_requests'
                ? 'bg-amber-900/40 text-amber-300 border-b-2 border-amber-500'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Clock size={14} /> Leave / Checkout Requests ({activeLeaveRequestCount})
          </button>
        </div>

        {viewTab === 'action' && (
          <Card className="p-4">
            {!selected ? (
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Step 1: Search and Select Resident
                </div>
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-3" style={{ color: BRASS_DIM }} />
                  <input
                    className="ledger-input w-full pl-9 pr-3 py-2 text-sm rounded-sm"
                    placeholder="Search resident by name, roll number, block, or room..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {searchResults.length > 0 && (
                    <div style={{ border: `1px solid ${LINE}`, background: PAPER }} className="mt-1 rounded-sm overflow-hidden shadow-xl z-10 relative">
                      {searchResults.map((s) => {
                        const sOut = statusByStudent[s.id]?.type === "OUT";
                        return (
                          <button
                            key={s.id}
                            className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-amber-100 flex items-center justify-between transition-colors border-b last:border-b-0 cursor-pointer"
                            style={{ borderColor: LINE, color: INK }}
                            onClick={() => setSelected(s)}
                          >
                            <div>
                              <div className="font-bold">{s.name}</div>
                              <div className="text-xs font-mono" style={{ color: BRASS_DIM }}>
                                {s.rollNo} · {s.block} Room {s.room}
                              </div>
                            </div>
                            <Stamp text={sOut ? "OUT Premises" : "IN Hostel"} tone={sOut ? "red" : "green"} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: LINE }}>
                  <div>
                    <div className="font-bold text-lg" style={{ color: INK, fontFamily: "Georgia, serif" }}>
                      {selected.name}
                    </div>
                    <div className="text-xs font-mono" style={{ color: BRASS_DIM }}>
                      Roll No: <strong>{selected.rollNo}</strong> · {selected.block}, Room {selected.room}
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} style={{ color: BRASS_DIM }} className="p-1 hover:opacity-70 cursor-pointer">
                    <X size={18} />
                  </button>
                </div>

                {isOut ? (
                  <div className="space-y-3 bg-red-50 p-3 rounded border border-red-200">
                    <div className="text-xs text-red-900">
                      Resident is currently marked <Stamp text="OUT" tone="red" /> since <strong>{fmtDateTime(selStatus.time)}</strong>.
                      {selStatus.destination && (
                        <div>Destination: <strong>{selStatus.destination}</strong></div>
                      )}
                      {selStatus.expectedReturn && (
                        <div>Expected Return: <strong>{fmtDateTime(selStatus.expectedReturn)}</strong></div>
                      )}
                    </div>
                    <BrassButton disabled={submitting} onClick={() => handleAction("IN")}>
                      <LogIn size={15} /> Confirm Resident Return IN
                    </BrassButton>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                      Log Check OUT Pass Details
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="Destination *">
                        <input
                          className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          placeholder="e.g. Home, Market, Medical Clinic..."
                        />
                      </Field>
                      <Field label="Expected Return Date & Time *">
                        <input
                          type="datetime-local"
                          className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
                          value={expectedReturn}
                          onChange={(e) => setExpectedReturn(e.target.value)}
                        />
                      </Field>
                    </div>
                    <Field label="Reason / Notes">
                      <input
                        className="ledger-input w-full px-2.5 py-1.5 text-sm rounded-sm"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. Weekend leave, personal errand..."
                      />
                    </Field>
                    <div className="flex gap-2 justify-end pt-2">
                      <BrassButton variant="outline" onClick={() => setSelected(null)}>
                        Cancel
                      </BrassButton>
                      <BrassButton disabled={submitting} onClick={() => handleAction("OUT")}>
                        <LogOut size={15} /> Log Check OUT
                      </BrassButton>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {viewTab === 'currently_out' && (
          <Card className="p-4 overflow-x-auto">
            <h3 className="font-bold text-sm mb-3" style={{ color: INK }}>
              Residents Currently Outside Hostel Premises ({currentlyOutStudents.length})
            </h3>
            {currentlyOutStudents.length === 0 ? (
              <Empty icon={UserCheck} text="All residents are currently inside the hostel premises." />
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b text-slate-600 border-slate-300">
                    <th className="p-2">Resident</th>
                    <th className="p-2">Destination / Reason</th>
                    <th className="p-2">Checked OUT Time</th>
                    <th className="p-2">Expected Return</th>
                    <th className="p-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {currentlyOutStudents.map(s => {
                    const st = statusByStudent[s.id];
                    return (
                      <tr key={s.id}>
                        <td className="p-2 font-semibold text-slate-900">
                          <div>{s.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">{s.rollNo} · {s.block} Room {s.room}</div>
                        </td>
                        <td className="p-2 text-slate-800">
                          <div>To: <strong>{st?.destination || 'Not specified'}</strong></div>
                          <div className="text-[11px] text-slate-500">{st?.reason}</div>
                        </td>
                        <td className="p-2 font-mono text-slate-600">
                          {fmtDateTime(st?.time)}
                        </td>
                        <td className="p-2 font-mono text-slate-700 font-semibold">
                          {st?.expectedReturn ? fmtDateTime(st.expectedReturn) : '—'}
                        </td>
                        <td className="p-2 text-right">
                          <button
                            onClick={() => handleQuickCheckIn(s.id)}
                            className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xs font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <LogIn size={12} /> Log IN
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {viewTab === 'leave_requests' && (
          <Card className="p-4 overflow-x-auto">
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div>
                <h3 className="font-bold text-sm" style={{ color: INK }}>
                  Resident Leave & Checkout Requests
                </h3>
                <p className="text-xs mt-1" style={{ color: BRASS_DIM }}>
                  Approvals are tied to the same resident records used by gate movement logs.
                </p>
              </div>
              <BrassButton variant="outline" onClick={loadLeaveRequests}>
                <Filter size={14} /> Refresh Requests
              </BrassButton>
            </div>

            {leaveError && (
              <div className="mb-3 rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {leaveError}
              </div>
            )}

            {leaveLoading ? (
              <div className="p-8 text-center text-xs" style={{ color: BRASS_DIM }}>
                Loading leave and checkout requests...
              </div>
            ) : leaveRequests.length === 0 ? (
              <Empty icon={Clock} text="No resident leave or checkout requests have been submitted yet." />
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b text-slate-600 border-slate-300">
                    <th className="p-2">Resident</th>
                    <th className="p-2">Request</th>
                    <th className="p-2">Schedule</th>
                    <th className="p-2">Status</th>
                    <th className="p-2">Staff Response</th>
                    <th className="p-2 text-right">Review Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {leaveRequests.map((request) => (
                    <tr key={request.id} className="align-top hover:bg-amber-50/50">
                      <td className="p-2 font-semibold text-slate-900">
                        <div>{request.studentName || 'Resident'}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {request.studentRollNo || ''} {request.studentBlock ? `· ${request.studentBlock}` : ''} {request.studentRoom ? `Room ${request.studentRoom}` : ''}
                        </div>
                        {(request.studentPhone || request.guardianPhone) && (
                          <div className="mt-1 text-[11px] font-mono text-slate-500">
                            {request.studentPhone && <div>Resident: {request.studentPhone}</div>}
                            {request.guardianPhone && <div>Guardian: {request.guardianPhone}</div>}
                          </div>
                        )}
                      </td>
                      <td className="p-2 text-slate-800">
                        <div className="font-bold">{request.requestType}</div>
                        <div className="mt-1">{request.reason}</div>
                        <div className="text-[11px] text-slate-500">
                          Destination: {request.destination || 'Not specified'}
                        </div>
                      </td>
                      <td className="p-2 text-slate-700">
                        <div>From: {request.fromDate || 'Not set'}</div>
                        <div>To: {request.toDate || 'Not set'}</div>
                        <div className="font-mono text-[11px] text-amber-800">
                          Return: {request.expectedReturn || 'Not set'}
                        </div>
                      </td>
                      <td className="p-2">
                        <Stamp
                          text={request.status}
                          tone={['Approved', 'Returned'].includes(request.status) ? 'green' : ['Rejected', 'Cancelled'].includes(request.status) ? 'red' : 'brass'}
                        />
                      </td>
                      <td className="p-2 min-w-[190px]">
                        <textarea
                          rows={2}
                          className="ledger-input w-full px-2 py-1 text-xs rounded-sm resize-none"
                          placeholder={request.staffResponse || 'Optional response'}
                          value={leaveResponses[request.id] ?? ''}
                          onChange={(e) => setLeaveResponses((prev) => ({ ...prev, [request.id]: e.target.value }))}
                        />
                        {request.staffResponse && (
                          <div className="mt-1 text-[11px] text-slate-500">
                            Last response: {request.staffResponse}
                          </div>
                        )}
                      </td>
                      <td className="p-2">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {request.status === 'Pending' && (
                            <>
                              <ReviewButton
                                busy={leaveUpdating === `${request.id}:Approved`}
                                label="Approve"
                                onClick={() => handleReviewLeaveRequest(request, 'Approved')}
                              />
                              <ReviewButton
                                busy={leaveUpdating === `${request.id}:Rejected`}
                                label="Reject"
                                tone="red"
                                onClick={() => handleReviewLeaveRequest(request, 'Rejected')}
                              />
                            </>
                          )}

                          {request.status === 'Approved' && (
                            <ReviewButton
                              busy={leaveUpdating === `${request.id}:Checked Out`}
                              label="Check Out"
                              onClick={() => handleReviewLeaveRequest(request, 'Checked Out')}
                            />
                          )}

                          {request.status === 'Checked Out' && (
                            <ReviewButton
                              busy={leaveUpdating === `${request.id}:Returned`}
                              label="Returned"
                              onClick={() => handleReviewLeaveRequest(request, 'Returned')}
                            />
                          )}

                          {!['Pending', 'Approved', 'Checked Out'].includes(request.status) && (
                            <span className="text-[11px] text-slate-500">Reviewed</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}
      </div>

      {/* Recent Gate Movement Logs Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 style={{ fontFamily: "Georgia, serif", color: PAPER }} className="font-bold text-sm">
            Complete Gate Movement Logs ({filteredLogs.length})
          </h3>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Search logs..."
              className="ledger-input px-2.5 py-1 text-xs rounded-sm w-44"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
            />
            <select
              className="ledger-input px-2.5 py-1 text-xs rounded-sm"
              value={logTypeFilter}
              onChange={(e) => setLogTypeFilter(e.target.value as any)}
            >
              <option value="All">All Movement</option>
              <option value="OUT">OUT Only</option>
              <option value="IN">IN Only</option>
            </select>
          </div>
        </div>

        <Card className="overflow-x-auto">
          {filteredLogs.length === 0 ? (
            <Empty icon={LogOut} text="No gate movement logs found." />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid ${LINE}`, color: BRASS_DIM }} className="text-left text-xs uppercase">
                  <th className="px-3 py-2">Resident</th>
                  <th className="px-3 py-2">Movement</th>
                  <th className="px-3 py-2">Details & Destination</th>
                  <th className="px-3 py-2">Expected Return</th>
                  <th className="px-3 py-2">Log Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: LINE }}>
                {filteredLogs.slice(0, 30).map((l) => {
                  const s = students.find((x) => x.id === l.studentId);
                  return (
                    <tr key={l.id} className="hover:bg-amber-50/50 transition-colors">
                      <td className="px-3 py-2" style={{ color: INK }}>
                        <div className="font-semibold">{s?.name ?? "Unknown"}</div>
                        <div className="text-xs font-mono" style={{ color: BRASS_DIM }}>
                          {s?.rollNo} · {s?.block} Room {s?.room}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Stamp text={l.type} tone={l.type === "OUT" ? "red" : "green"} />
                      </td>
                      <td className="px-3 py-2 text-xs" style={{ color: INK }}>
                        {l.type === "OUT" ? (
                          <div>
                            <strong>To:</strong> {l.destination || "Not specified"}
                            {l.reason && <div className="text-slate-500">{l.reason}</div>}
                          </div>
                        ) : (
                          <span className="text-emerald-800 font-medium">Returned back to premises</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs font-mono" style={{ color: BRASS_DIM }}>
                        {l.expectedReturn ? fmtDateTime(l.expectedReturn) : '—'}
                      </td>
                      <td className="px-3 py-2 text-xs font-mono" style={{ color: BRASS_DIM }}>
                        {fmtDateTime(l.time)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
};

function ReviewButton({
  label,
  busy,
  tone = 'green',
  onClick,
}: {
  label: string;
  busy: boolean;
  tone?: 'green' | 'red';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-bold text-white transition disabled:opacity-60"
      style={{ background: tone === 'red' ? '#9C3B2E' : '#3F6B4A' }}
    >
      {busy ? 'Saving...' : label}
    </button>
  );
}
