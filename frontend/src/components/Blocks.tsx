import React, { useState, useEffect } from 'react';
import { HostelBlock, Room, Bed, Student, api, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { useAuth } from '../context/AuthContext';
import { SectionTitle, Card, BrassButton, Empty, Modal, Field, INK, BRASS, BRASS_DIM, PAPER, LINE, STAMP_RED, STAMP_GREEN } from './UI';
import { Building2, Plus, Users, BedDouble, CheckCircle2, User, Pencil, Trash2, Eye, DoorClosed, Shield, Sparkles, Download, FileText } from 'lucide-react';

interface BlocksProps {
  students: Student[];
}

export const BlocksModule: React.FC<BlocksProps> = ({ students }) => {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState<HostelBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [blockDetails, setBlockDetails] = useState<HostelBlock | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [editingBlock, setEditingBlock] = useState<HostelBlock | 'new' | null>(null);
  const [addingRoomTo, setAddingRoomTo] = useState<HostelBlock | null>(null);
  const [assigningBed, setAssigningBed] = useState<{ bed: Bed; room: Room } | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  const canManage = user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'hostel_manager';

  const fetchBlocks = async () => {
    try {
      setLoading(true);
      const res = await api.getBlocks();
      setBlocks(res);
    } catch (err) {
      console.error('Failed to load blocks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlocks();
  }, []);

  const handleOpenDetails = async (blockId: string) => {
    try {
      setSelectedBlockId(blockId);
      setDetailsLoading(true);
      const res = await api.getBlockDetails(blockId);
      setBlockDetails(res);
    } catch (err: any) {
      alert(err.message || 'Failed to load block details');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleSaveBlock = async (form: any) => {
    try {
      if (form.id) {
        await api.updateBlock(form.id, form);
      } else {
        await api.createBlock(form);
      }
      setEditingBlock(null);
      fetchBlocks();
      if (selectedBlockId) handleOpenDetails(selectedBlockId);
    } catch (err: any) {
      alert(err.message || 'Failed to save block');
    }
  };

  const handleDeleteBlock = async (id: string) => {
    if (!confirm('Are you sure you want to delete this block and all its room inventory?')) return;
    try {
      await api.deleteBlock(id);
      if (selectedBlockId === id) {
        setSelectedBlockId(null);
        setBlockDetails(null);
      }
      fetchBlocks();
    } catch (err: any) {
      alert(err.message || 'Failed to delete block');
    }
  };

  const handleAddRoomSubmit = async (roomNumber: string, floor: string, capacity: number) => {
    if (!addingRoomTo) return;
    try {
      await api.addRoom(addingRoomTo.id, { roomNumber, floor, capacity });
      setAddingRoomTo(null);
      fetchBlocks();
      if (selectedBlockId === addingRoomTo.id) handleOpenDetails(addingRoomTo.id);
    } catch (err: any) {
      alert(err.message || 'Failed to add room');
    }
  };

  const handleAssignBedSubmit = async () => {
    if (!assigningBed) return;
    try {
      await api.assignBed(assigningBed.bed.id, selectedStudentId || null);
      setAssigningBed(null);
      setSelectedStudentId('');
      fetchBlocks();
      if (selectedBlockId) handleOpenDetails(selectedBlockId);
    } catch (err: any) {
      alert(err.message || 'Failed to update bed assignment');
    }
  };

  const handleExportCSV = () => {
    const formatted = blocks.map(b => ({
      name: b.name,
      gender: b.gender,
      floors: b.totalFloors,
      manager: b.managerName,
      managerEmail: b.managerEmail,
      totalRooms: b.totalRooms || 0,
      occupiedRooms: b.occupiedRooms || 0,
      vacantRooms: b.vacantRooms || 0,
      totalBeds: b.totalBeds || 0,
      occupiedBeds: b.occupiedBeds || 0,
      vacantBeds: b.vacantBeds || 0,
    }));
    exportToCSV('Hostel_Blocks_Inventory', formatted, [
      { key: 'name', label: 'Block Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'floors', label: 'Total Floors' },
      { key: 'manager', label: 'Manager Name' },
      { key: 'managerEmail', label: 'Manager Email' },
      { key: 'totalRooms', label: 'Total Rooms' },
      { key: 'occupiedRooms', label: 'Occupied Rooms' },
      { key: 'vacantRooms', label: 'Vacant Rooms' },
      { key: 'totalBeds', label: 'Total Beds' },
      { key: 'occupiedBeds', label: 'Occupied Beds' },
      { key: 'vacantBeds', label: 'Vacant Beds' },
    ]);
  };

  const handleExportPDF = () => {
    const formatted = blocks.map(b => ({
      block: `${b.name} (${b.gender})`,
      manager: `${b.managerName} (${b.managerEmail})`,
      floors: b.totalFloors,
      rooms: `${b.occupiedRooms || 0} / ${b.totalRooms || 0} occupied`,
      beds: `${b.occupiedBeds || 0} / ${b.totalBeds || 0} occupied`,
    }));
    exportToPDF(
      'Hostel Blocks & Inventory Report',
      `Summary Report · ${blocks.length} Block(s)`,
      formatted,
      [
        { key: 'block', label: 'Block Name & Type', width: '22%' },
        { key: 'manager', label: 'Block Manager', width: '28%' },
        { key: 'floors', label: 'Floors', width: '12%' },
        { key: 'rooms', label: 'Room Occupancy', width: '19%' },
        { key: 'beds', label: 'Bed Capacity', width: '19%' },
      ]
    );
  };

  return (
    <div>
      <SectionTitle
        eyebrow="INVENTORY & ALLOCATION"
        title="Hostel Blocks & Bed Inventory"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExportCSV}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> PDF
            </BrassButton>
            {canManage && (
              <BrassButton onClick={() => setEditingBlock('new')}>
                <Plus size={15} /> Add New Block
              </BrassButton>
            )}
          </div>
        }
      />

      {loading ? (
        <Card className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
          Loading hostel block inventory…
        </Card>
      ) : blocks.length === 0 ? (
        <Card className="p-6">
          <Empty icon={Building2} text="No hostel blocks registered yet." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {blocks.map((b) => {
            const occBeds = b.occupiedBeds || 0;
            const totBeds = b.totalBeds || 0;
            const pct = totBeds > 0 ? Math.round((occBeds / totBeds) * 100) : 0;

            return (
              <Card key={b.id} className="p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-lg" style={{ fontFamily: 'Georgia, serif', color: INK }}>
                          {b.name}
                        </span>
                        <span
                          className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            borderColor: b.gender === 'Girls' ? '#DB2777' : b.gender === 'Boys' ? '#2563EB' : BRASS,
                            color: b.gender === 'Girls' ? '#9D174D' : b.gender === 'Boys' ? '#1E40AF' : INK,
                            background: b.gender === 'Girls' ? '#FCE7F3' : b.gender === 'Boys' ? '#DBEAFE' : '#FEF3C7',
                          }}
                        >
                          {b.gender}
                        </span>
                      </div>
                      <div className="text-xs mt-0.5 flex items-center gap-1" style={{ color: BRASS_DIM }}>
                        <User size={12} /> Manager: <strong>{b.managerName || 'Unassigned'}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {canManage && (
                        <button
                          onClick={() => setEditingBlock(b)}
                          className="p-1.5 rounded-sm hover:bg-black/5"
                          style={{ color: BRASS_DIM }}
                          title="Edit Block Details"
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                      {user?.role === 'super_admin' && (
                        <button
                          onClick={() => handleDeleteBlock(b.id)}
                          className="p-1.5 rounded-sm hover:bg-red-50 text-red-700"
                          title="Delete Block"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs mb-4 line-clamp-2" style={{ color: INK }}>
                    {b.description || 'Standard resident block with modern amenities.'}
                  </p>

                  <div className="grid grid-cols-3 gap-2 mb-4 bg-black/5 p-3 rounded-sm text-center">
                    <div>
                      <div className="text-[10px] uppercase font-semibold" style={{ color: BRASS_DIM }}>
                        Total Rooms
                      </div>
                      <div className="text-base font-bold" style={{ color: INK }}>
                        {b.totalRooms || 0}
                      </div>
                      <div className="text-[10px]" style={{ color: BRASS_DIM }}>
                        {b.vacantRooms || 0} vacant
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold" style={{ color: BRASS_DIM }}>
                        Total Beds
                      </div>
                      <div className="text-base font-bold" style={{ color: INK }}>
                        {b.totalBeds || 0}
                      </div>
                      <div className="text-[10px]" style={{ color: STAMP_GREEN }}>
                        {b.vacantBeds || 0} empty
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold" style={{ color: BRASS_DIM }}>
                        Occupied
                      </div>
                      <div className="text-base font-bold" style={{ color: STAMP_RED }}>
                        {occBeds}
                      </div>
                      <div className="text-[10px]" style={{ color: BRASS_DIM }}>
                        {pct}% full
                      </div>
                    </div>
                  </div>

                  {/* Occupancy Progress Bar */}
                  <div className="w-full bg-black/10 h-2 rounded-full overflow-hidden mb-4">
                    <div
                      className="h-full transition-all duration-500 rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: pct > 90 ? STAMP_RED : pct > 60 ? BRASS : STAMP_GREEN,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: LINE }}>
                  <span className="text-xs" style={{ color: BRASS_DIM }}>
                    {b.totalFloors} Floors Structure
                  </span>
                  <BrassButton variant="solid" onClick={() => handleOpenDetails(b.id)}>
                    <Eye size={14} /> View Rooms & Beds
                  </BrassButton>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Block Details & Room/Bed Matrix Modal ── */}
      {selectedBlockId && (
        <Modal
          title={blockDetails ? `${blockDetails.name} — Room & Bed Inventory` : 'Loading Block Details…'}
          onClose={() => {
            setSelectedBlockId(null);
            setBlockDetails(null);
          }}
        >
          {detailsLoading || !blockDetails ? (
            <div className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
              Fetching room breakdown…
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-amber-50 rounded-sm border flex items-center justify-between text-xs" style={{ borderColor: LINE }}>
                <div>
                  <span className="font-semibold" style={{ color: INK }}>
                    Manager: {blockDetails.managerName || 'Unassigned'}
                  </span>
                  {blockDetails.managerEmail && (
                    <span className="ml-2 font-mono text-[11px]" style={{ color: BRASS_DIM }}>
                      ({blockDetails.managerEmail})
                    </span>
                  )}
                </div>
                {canManage && (
                  <button
                    onClick={() => setAddingRoomTo(blockDetails)}
                    className="flex items-center gap-1 font-semibold text-amber-900 hover:underline"
                  >
                    <Plus size={13} /> Add Room
                  </button>
                )}
              </div>

              {blockDetails.rooms?.length === 0 ? (
                <Empty icon={DoorClosed} text="No rooms configured for this block yet." />
              ) : (
                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                  {blockDetails.rooms?.map((r) => {
                    const occCount = r.beds?.filter((bd) => bd.studentId).length || 0;
                    const isFull = occCount >= r.capacity;

                    return (
                      <div key={r.id} className="p-3 border rounded-sm bg-white" style={{ borderColor: LINE }}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <DoorClosed size={15} style={{ color: BRASS }} />
                            <span className="font-bold text-sm" style={{ color: INK }}>
                              Room {r.roomNumber}
                            </span>
                            <span className="text-xs" style={{ color: BRASS_DIM }}>
                              ({r.floor})
                            </span>
                          </div>
                          <span
                            className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm"
                            style={{
                              background: isFull ? '#FEE2E2' : '#DCFCE7',
                              color: isFull ? '#991B1B' : '#166534',
                            }}
                          >
                            {occCount}/{r.capacity} Occupied
                          </span>
                        </div>

                        {/* Beds Breakdown */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                          {r.beds?.map((bd) => {
                            const isOccupied = Boolean(bd.studentId);
                            return (
                              <div
                                key={bd.id}
                                className="p-2 text-xs rounded-sm border flex items-center justify-between"
                                style={{
                                  background: isOccupied ? 'rgba(0,0,0,0.03)' : '#FAF5E6',
                                  borderColor: isOccupied ? LINE : BRASS,
                                }}
                              >
                                <div>
                                  <div className="font-bold flex items-center gap-1" style={{ color: INK }}>
                                    <BedDouble size={13} style={{ color: isOccupied ? STAMP_RED : STAMP_GREEN }} />
                                    {bd.bedNumber}
                                  </div>
                                  {isOccupied ? (
                                    <div className="mt-0.5">
                                      <div className="font-semibold text-slate-900">{bd.studentName}</div>
                                      <div className="font-mono text-[10px]" style={{ color: BRASS_DIM }}>
                                        {bd.studentRollNo} · {bd.studentPhone || 'No phone'}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] font-medium text-emerald-700 italic">
                                      Vacant Bed
                                    </span>
                                  )}
                                </div>

                                {canManage && (
                                  <button
                                    onClick={() => {
                                      setAssigningBed({ bed: bd, room: r });
                                      setSelectedStudentId(bd.studentId || '');
                                    }}
                                    className="px-2 py-1 text-[10px] font-semibold rounded-sm border hover:bg-black/5"
                                    style={{ borderColor: BRASS, color: INK }}
                                  >
                                    {isOccupied ? 'Reassign' : 'Assign'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </Modal>
      )}

      {/* ── Add / Edit Block Modal ── */}
      {editingBlock && (
        <BlockModal
          block={editingBlock === 'new' ? null : editingBlock}
          onSave={handleSaveBlock}
          onClose={() => setEditingBlock(null)}
        />
      )}

      {/* ── Add Room Modal ── */}
      {addingRoomTo && (
        <AddRoomModal
          blockName={addingRoomTo.name}
          onSave={handleAddRoomSubmit}
          onClose={() => setAddingRoomTo(null)}
        />
      )}

      {/* ── Assign Bed Modal ── */}
      {assigningBed && (
        <Modal
          title={`Bed Assignment: ${assigningBed.room.roomNumber} (${assigningBed.bed.bedNumber})`}
          onClose={() => setAssigningBed(null)}
        >
          <div className="space-y-3">
            <p className="text-xs" style={{ color: INK }}>
              Select a resident from the registry to assign to this bed, or select "Vacant Bed" to unassign.
            </p>

            <Field label="Assign Resident">
              <select
                className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                <option value="">-- Leave Bed Vacant --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rollNo}) — {s.block} Room {s.room}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <BrassButton variant="outline" onClick={() => setAssigningBed(null)}>
                Cancel
              </BrassButton>
              <BrassButton onClick={handleAssignBedSubmit}>
                Save Assignment
              </BrassButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

function BlockModal({
  block,
  onSave,
  onClose,
}: {
  block: HostelBlock | null;
  onSave: (form: any) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(block?.name || '');
  const [managerName, setManagerName] = useState(block?.managerName || '');
  const [managerEmail, setManagerEmail] = useState(block?.managerEmail || '');
  const [gender, setGender] = useState<'Boys' | 'Girls' | 'Co-Ed'>(block?.gender || 'Boys');
  const [totalFloors, setTotalFloors] = useState(block?.totalFloors || 4);
  const [description, setDescription] = useState(block?.description || '');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onSave({
        id: block?.id,
        name: name.trim(),
        managerName: managerName.trim(),
        managerEmail: managerEmail.trim(),
        gender,
        totalFloors: Number(totalFloors),
        description: description.trim(),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={block ? `Edit Block: ${block.name}` : 'Add New Hostel Block'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="Block Name">
          <input
            type="text"
            required
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. E Block"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Manager / Warden Name">
            <input
              type="text"
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              placeholder="e.g. Warden Meera"
            />
          </Field>
          <Field label="Manager Email">
            <input
              type="email"
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={managerEmail}
              onChange={(e) => setManagerEmail(e.target.value)}
              placeholder="e.g. meera@hostel.com"
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Allocation Gender">
            <select
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={gender}
              onChange={(e) => setGender(e.target.value as any)}
            >
              <option value="Boys">Boys Block</option>
              <option value="Girls">Girls Block</option>
              <option value="Co-Ed">Co-Ed Block</option>
            </select>
          </Field>
          <Field label="Total Floors">
            <input
              type="number"
              min={1}
              max={15}
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={totalFloors}
              onChange={(e) => setTotalFloors(Number(e.target.value))}
            />
          </Field>
        </div>

        <Field label="Description & Notes">
          <textarea
            rows={2}
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Senior undergraduate boys block with attached mess facility."
          />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <BrassButton variant="outline" type="button" onClick={onClose}>
            Cancel
          </BrassButton>
          <BrassButton disabled={!name.trim() || busy} type="submit">
            Save Block
          </BrassButton>
        </div>
      </form>
    </Modal>
  );
}

function AddRoomModal({
  blockName,
  onSave,
  onClose,
}: {
  blockName: string;
  onSave: (roomNumber: string, floor: string, capacity: number) => Promise<void>;
  onClose: () => void;
}) {
  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState('1st Floor');
  const [capacity, setCapacity] = useState(2);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNumber.trim()) return;
    setBusy(true);
    try {
      await onSave(roomNumber.trim(), floor, Number(capacity));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Add Room to ${blockName}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="Room Number">
          <input
            type="text"
            required
            className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            placeholder="e.g. 108"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Floor Level">
            <select
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
            >
              <option value="Ground">Ground Floor</option>
              <option value="1st Floor">1st Floor</option>
              <option value="2nd Floor">2nd Floor</option>
              <option value="3rd Floor">3rd Floor</option>
            </select>
          </Field>
          <Field label="Bed Capacity">
            <input
              type="number"
              min={1}
              max={6}
              className="ledger-input w-full px-3 py-2 text-sm rounded-sm"
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
            />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <BrassButton variant="outline" type="button" onClick={onClose}>
            Cancel
          </BrassButton>
          <BrassButton disabled={!roomNumber.trim() || busy} type="submit">
            Add Room & Beds
          </BrassButton>
        </div>
      </form>
    </Modal>
  );
}
