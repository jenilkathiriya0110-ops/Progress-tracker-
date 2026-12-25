import { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { CORE_SUBJECTS } from '../data/schedule';
import { createId, formatShortDate } from '../lib/dateUtils';
import type { CoreSubject, MistakeDraft, MistakeEntry } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface MistakesTabProps {
  todayKey: string;
  mistakes: MistakeEntry[];
  draft: MistakeDraft | null;
  onUpdateDraft: (draft: MistakeDraft | null) => void;
  onSaveMistake: (entry: MistakeEntry) => void;
  onDeleteMistake: (id: string) => void;
}

export function MistakesTab({
  todayKey,
  mistakes,
  draft,
  onUpdateDraft,
  onSaveMistake,
  onDeleteMistake,
}: MistakesTabProps) {
  const [selectedSubject, setSelectedSubject] = useState<CoreSubject>(draft?.subject ?? 'Physics');
  const [searchQuery, setSearchQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState('ALL');
  const [onlyUnrevised, setOnlyUnrevised] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MistakeEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MistakeEntry | null>(null);

  const currentDraft: MistakeDraft = draft ?? {
    subject: selectedSubject,
    chapter: '',
    topic: '',
    wrong: '',
    correct: '',
    date: todayKey,
    updatedAt: Date.now(),
  };

  function updateDraft(patch: Partial<MistakeDraft>) {
    onUpdateDraft({
      ...currentDraft,
      subject: patch.subject ?? selectedSubject,
      ...patch,
      updatedAt: Date.now(),
    });
  }

  function handleSubjectSwitch(subj: CoreSubject) {
    setSelectedSubject(subj);
    setChapterFilter('ALL');
    if (draft) {
      updateDraft({ subject: subj });
    }
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!currentDraft.topic.trim()) return;
    const now = Date.now();
    onSaveMistake({
      id: createId('mistake'),
      subject: selectedSubject,
      chapter: currentDraft.chapter.trim() || 'General',
      topic: currentDraft.topic.trim(),
      wrong: currentDraft.wrong.trim(),
      correct: currentDraft.correct.trim(),
      date: currentDraft.date || todayKey,
      revised: false,
      createdAt: now,
      updatedAt: now,
    });
    onUpdateDraft(null);
  }

  function handleToggleRevised(entry: MistakeEntry) {
    onSaveMistake({
      ...entry,
      revised: !entry.revised,
      updatedAt: Date.now(),
    });
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEntry || !editingEntry.topic.trim()) return;
    onSaveMistake({
      ...editingEntry,
      chapter: editingEntry.chapter.trim() || 'General',
      topic: editingEntry.topic.trim(),
      wrong: editingEntry.wrong.trim(),
      correct: editingEntry.correct.trim(),
      updatedAt: Date.now(),
    });
    setEditingEntry(null);
  }

  const subjectMistakes = useMemo(
    () =>
      mistakes
        .filter((m) => m.subject === selectedSubject)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [mistakes, selectedSubject]
  );

  const chapters = useMemo(() => {
    const set = new Set(subjectMistakes.map((m) => m.chapter).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [subjectMistakes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjectMistakes.filter((m) => {
      if (chapterFilter !== 'ALL' && m.chapter !== chapterFilter) return false;
      if (onlyUnrevised && m.revised) return false;
      if (!q) return true;
      return (
        m.chapter.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        m.wrong.toLowerCase().includes(q) ||
        m.correct.toLowerCase().includes(q)
      );
    });
  }, [subjectMistakes, chapterFilter, onlyUnrevised, searchQuery]);

  const unrevisedCount = subjectMistakes.filter((m) => !m.revised).length;

  return (
    <div>
      {/* Large Segmented Control for one-tap subject switching */}
      <div className="segmented-control" role="tablist" aria-label="Mistake notebook subject">
        {CORE_SUBJECTS.map((subj) => (
          <button
            key={subj}
            type="button"
            role="tab"
            aria-selected={selectedSubject === subj}
            className={`segment-btn${selectedSubject === subj ? ' active' : ''}`}
            onClick={() => handleSubjectSwitch(subj)}
          >
            {subj}
          </button>
        ))}
      </div>

      <div className="two-col-grid">
        {/* Left: Add Mistake Form (autosaved draft) */}
        <section className="glass-card" aria-label="Add mistake entry">
          <div className="section-header">
            <h2 className="section-title">
              <Plus size={19} /> Add {selectedSubject} Mistake
            </h2>
            <span className="backlog-date-chip">Draft autosaves</span>
          </div>

          <form className="form-stack" onSubmit={handleAdd}>
            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="m-chapter">Chapter</label>
                <input
                  id="m-chapter"
                  type="text"
                  className="glass-input"
                  placeholder="e.g. Ray Optics"
                  value={currentDraft.chapter}
                  onChange={(e) => updateDraft({ chapter: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="m-date">Date</label>
                <input
                  id="m-date"
                  type="date"
                  className="glass-input"
                  value={currentDraft.date}
                  onChange={(e) => updateDraft({ date: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="m-topic">Question or Topic</label>
              <input
                id="m-topic"
                type="text"
                className="glass-input"
                placeholder="e.g. Mirror formula sign convention"
                value={currentDraft.topic}
                onChange={(e) => updateDraft({ topic: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="m-wrong">What went wrong</label>
              <textarea
                id="m-wrong"
                className="glass-textarea"
                placeholder="Forgot negative sign for concave mirror focal length..."
                value={currentDraft.wrong}
                onChange={(e) => updateDraft({ wrong: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="m-correct">Correct method</label>
              <textarea
                id="m-correct"
                className="glass-textarea"
                placeholder="Always take u and f negative for concave mirror..."
                value={currentDraft.correct}
                onChange={(e) => updateDraft({ correct: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="pill-btn primary" style={{ flex: 1 }}>
                <Check size={16} /> Save Mistake
              </button>
              {draft && (
                <button type="button" className="pill-btn" onClick={() => onUpdateDraft(null)} aria-label="Clear draft">
                  <X size={16} /> Clear
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Right: Search, Filter & List */}
        <section className="glass-card" aria-label="Mistake notebook entries">
          <div className="section-header">
            <h2 className="section-title">
              {selectedSubject} Notebook
              <span className="count-chip">{filtered.length}</span>
            </h2>
            <span className="backlog-date-chip">{unrevisedCount} unrevised</span>
          </div>

          <div className="filter-row">
            <div className="search-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                className="glass-input search-input"
                placeholder="Search chapter, topic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search mistakes"
              />
            </div>

            <select
              className="glass-select"
              style={{ width: 'auto', minWidth: 140 }}
              aria-label="Filter by chapter"
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
            >
              <option value="ALL">All chapters</option>
              {chapters.map((ch) => (
                <option key={ch} value={ch}>{ch}</option>
              ))}
            </select>

            <button
              type="button"
              className={`pill-btn${onlyUnrevised ? ' primary' : ''}`}
              onClick={() => setOnlyUnrevised((v) => !v)}
            >
              Unrevised only
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">
              No matching {selectedSubject} mistakes yet.
            </div>
          ) : (
            <div className="task-list">
              {filtered.map((entry) => (
                <article key={entry.id} className={`entry-card${entry.revised ? ' revised' : ''}`}>
                  <div className="entry-top">
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                        <span className={`subject-chip ${entry.subject}`}>{entry.chapter}</span>
                        <span className="backlog-date-chip">{formatShortDate(entry.date)}</span>
                      </div>
                      <div className="entry-title">{entry.topic}</div>
                    </div>
                  </div>

                  {entry.wrong && (
                    <div className="entry-detail-box wrong">
                      <strong>Wrong:</strong> {entry.wrong}
                    </div>
                  )}

                  {entry.correct && (
                    <div className="entry-detail-box correct">
                      <strong>Correct:</strong> {entry.correct}
                    </div>
                  )}

                  <div className="entry-actions">
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 700, fontSize: '0.86rem' }}>
                      <input
                        type="checkbox"
                        className="checkbox-custom"
                        checked={entry.revised}
                        onChange={() => handleToggleRevised(entry)}
                      />
                      {entry.revised ? 'Revised' : 'Mark revised'}
                    </label>
                    <div className="action-group">
                      <button
                        type="button"
                        className="pill-btn"
                        style={{ padding: '0 12px' }}
                        onClick={() => setEditingEntry({ ...entry })}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="pill-btn danger"
                        style={{ padding: '0 12px' }}
                        onClick={() => setDeleteTarget(entry)}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit mistake modal */}
      {editingEntry && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(12,14,26,0.48)',
            backdropFilter: 'blur(6px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div className="glass-card" style={{ width: 'min(100%, 460px)', background: 'var(--glass-bg-strong)' }}>
            <h2 className="section-title" style={{ marginBottom: 12 }}>Edit Mistake</h2>
            <form className="form-stack" onSubmit={handleSaveEdit}>
              <div className="form-row">
                <div className="field">
                  <label className="field-label">Subject</label>
                  <select
                    className="glass-select"
                    value={editingEntry.subject}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, subject: e.target.value as CoreSubject })
                    }
                  >
                    {CORE_SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Date</label>
                  <input
                    type="date"
                    className="glass-input"
                    value={editingEntry.date}
                    onChange={(e) => setEditingEntry({ ...editingEntry, date: e.target.value })}
                  />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Chapter</label>
                <input
                  className="glass-input"
                  value={editingEntry.chapter}
                  onChange={(e) => setEditingEntry({ ...editingEntry, chapter: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">Question or Topic</label>
                <input
                  className="glass-input"
                  value={editingEntry.topic}
                  onChange={(e) => setEditingEntry({ ...editingEntry, topic: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label">What went wrong</label>
                <textarea
                  className="glass-textarea"
                  value={editingEntry.wrong}
                  onChange={(e) => setEditingEntry({ ...editingEntry, wrong: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">Correct method</label>
                <textarea
                  className="glass-textarea"
                  value={editingEntry.correct}
                  onChange={(e) => setEditingEntry({ ...editingEntry, correct: e.target.value })}
                />
              </div>
              <div className="dialog-actions">
                <button type="button" className="pill-btn" onClick={() => setEditingEntry(null)}>
                  Cancel
                </button>
                <button type="submit" className="pill-btn primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this mistake?"
        message={deleteTarget ? `Remove "${deleteTarget.topic}" from your mistake notebook? This cannot be undone.` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteMistake(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
