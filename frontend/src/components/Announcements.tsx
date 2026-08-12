import React, { useState, useEffect } from 'react';
import { api, Announcement, exportToCSV } from '../api/client';
import { exportToPDF } from '../utils/exportPDF';
import { Card, SectionTitle, BrassButton, Empty, BRASS_DIM, INK, LINE, fmtDate } from './UI';
import { Bell, Plus, Trash2, Download, FileText, Megaphone, AlertTriangle, Wrench, Calendar, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AnnouncementsModule: React.FC = () => {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<'General' | 'Maintenance' | 'Event' | 'Urgent'>('General');
  const [targetBlock, setTargetBlock] = useState('All');

  const canPost = ['super_admin', 'admin'].includes(user?.role || '');

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      const data = await api.getAnnouncements();
      setAnnouncements(data);
    } catch (err) {
      console.error('Failed to load announcements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setBusy(true);
    try {
      await api.createAnnouncement({ title, content, category, targetBlock });
      setTitle('');
      setContent('');
      setCategory('General');
      setTargetBlock('All');
      setEditing(false);
      loadAnnouncements();
    } catch (err) {
      alert('Failed to post announcement');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this notice?')) return;
    try {
      await api.deleteAnnouncement(id);
      loadAnnouncements();
    } catch (err) {
      alert('Failed to delete announcement');
    }
  };

  const handleExport = () => {
    exportToCSV('Hostel_Announcements', filtered, [
      { key: 'title', label: 'Title' },
      { key: 'category', label: 'Category' },
      { key: 'targetBlock', label: 'Target Block' },
      { key: 'authorName', label: 'Posted By' },
      { key: 'createdAt', label: 'Posted Date' },
      { key: 'content', label: 'Content' },
    ]);
  };

  const handleExportPDF = () => {
    exportToPDF(
      'Noticeboard Announcements',
      `Notice Broadcast Report · ${filtered.length} Announcement(s)`,
      filtered.map(a => ({
        posted: fmtDate(a.createdAt),
        title: a.title,
        category: a.category,
        target: a.targetBlock,
        author: a.authorName,
        content: a.content,
      })),
      [
        { key: 'posted', label: 'Posted At', width: '16%' },
        { key: 'title', label: 'Title', width: '22%' },
        { key: 'category', label: 'Category', width: '12%' },
        { key: 'target', label: 'Target Block', width: '12%' },
        { key: 'author', label: 'Author', width: '13%' },
        { key: 'content', label: 'Message Content', width: '25%' },
      ]
    );
  };

  const filtered = announcements.filter((a) => {
    const matchesSearch =
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.content.toLowerCase().includes(search.toLowerCase()) ||
      a.authorName.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'all' || a.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const getBadgeStyle = (cat: string) => {
    switch (cat) {
      case 'Urgent':
        return { bg: '#4A1515', color: '#FFB8B8', icon: AlertTriangle };
      case 'Maintenance':
        return { bg: '#3D2F1B', color: '#FAD6A5', icon: Wrench };
      case 'Event':
        return { bg: '#1E3A2F', color: '#A8E6CF', icon: Calendar };
      default:
        return { bg: '#1E2A38', color: '#BDE0FE', icon: Info };
    }
  };

  return (
    <div>
      <SectionTitle
        eyebrow={`${announcements.length} NOTICES BROADCASTED`}
        title="Hostel Announcements & Noticeboard"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <BrassButton variant="outline" lightText onClick={handleExport}>
              <Download size={14} /> CSV
            </BrassButton>
            <BrassButton variant="outline" lightText onClick={handleExportPDF}>
              <FileText size={14} /> PDF
            </BrassButton>
            {canPost && (
              <BrassButton onClick={() => setEditing(true)}>
                <Plus size={15} /> Post New Notice
              </BrassButton>
            )}
          </div>
        }
      />

      {editing && (
        <Card className="p-4 mb-6 border-l-4 border-amber-600">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2" style={{ color: INK }}>
            <Megaphone size={16} /> Broadcast New Announcement
          </h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                Notice Title *
              </label>
              <input
                type="text"
                required
                className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                placeholder="e.g. Water Maintenance / Curfew Hours Reminder..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                  Category
                </label>
                <select
                  className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                >
                  <option value="General">General Notice</option>
                  <option value="Maintenance">Maintenance & Utilities</option>
                  <option value="Event">Hostel Event / Activity</option>
                  <option value="Urgent">Urgent / Alert</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                  Target Audience / Block
                </label>
                <select
                  className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                  value={targetBlock}
                  onChange={(e) => setTargetBlock(e.target.value)}
                >
                  <option value="All">All Hostel Blocks (Global)</option>
                  <option value="A Block">A Block Only</option>
                  <option value="B Block">B Block Only</option>
                  <option value="C Block">C Block Only</option>
                  <option value="D Block">D Block Only</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase mb-1" style={{ color: BRASS_DIM }}>
                Notice Content *
              </label>
              <textarea
                required
                rows={3}
                className="ledger-input w-full px-3 py-1.5 text-sm rounded-sm"
                placeholder="Provide detailed information regarding this announcement..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <BrassButton variant="outline" type="button" onClick={() => setEditing(false)}>
                Cancel
              </BrassButton>
              <BrassButton type="submit" disabled={busy}>
                Broadcast Notice
              </BrassButton>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-4 mb-4">
        <div className="flex gap-2 items-center flex-wrap">
          <input
            className="ledger-input flex-1 px-3 py-2 text-sm rounded-sm min-w-[200px]"
            placeholder="Search notices by title, content, author..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="ledger-input px-3 py-2 text-sm rounded-sm"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            <option value="General">General</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Event">Event</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm" style={{ color: BRASS_DIM }}>
          Loading announcements...
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-4">
          <Empty icon={Bell} text="No announcements match your filter." />
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((a) => {
            const badge = getBadgeStyle(a.category);
            const Icon = badge.icon;
            return (
              <Card key={a.id} className="p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span
                        className="px-2 py-0.5 text-xs font-semibold rounded-full inline-flex items-center gap-1"
                        style={{ background: badge.bg, color: badge.color }}
                      >
                        <Icon size={12} /> {a.category}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded-sm bg-slate-200 text-slate-800">
                        Target: {a.targetBlock}
                      </span>
                    </div>
                    <h3 className="font-bold text-base" style={{ color: INK }}>
                      {a.title}
                    </h3>
                  </div>

                  {canPost && (
                    <button
                      onClick={() => handleDelete(a.id)}
                      className="p-1.5 rounded-sm hover:bg-red-100 text-red-700 transition-colors"
                      title="Delete Announcement"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <p className="text-sm whitespace-pre-line mb-3" style={{ color: INK }}>
                  {a.content}
                </p>

                <div className="flex items-center justify-between text-xs pt-2 border-t font-mono" style={{ borderColor: LINE, color: BRASS_DIM }}>
                  <span>Posted by: <strong>{a.authorName}</strong></span>
                  <span>{fmtDate(a.createdAt)}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
