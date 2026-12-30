import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ListChecks,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { EXAMS, SCHEDULE, SCHEDULE_BY_DATE, SCHEDULE_END, SCHEDULE_START } from '../data/schedule';
import { addDays, daysBetween, formatReadableDate, formatShortDate } from '../lib/dateUtils';
import type { ScheduleTask } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface TodayTabProps {
  todayKey: string;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  completedTasks: Record<string, boolean>;
  customTasks: Record<string, ScheduleTask[]>;
  deletedTasks: Record<string, boolean>;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string, dateKey: string) => void;
  onOpenAiAssistant: () => void;
}

export function getMergedTasksForDate(
  dateKey: string,
  customTasks: Record<string, ScheduleTask[]>,
  deletedTasks: Record<string, boolean>
): ScheduleTask[] {
  const base = SCHEDULE_BY_DATE[dateKey]?.tasks ?? [];
  const added = customTasks[dateKey] ?? [];
  return [...base, ...added].filter((t) => !deletedTasks[t.id]);
}

export function TodayTab({
  todayKey,
  selectedDate,
  onSelectDate,
  completedTasks,
  customTasks,
  deletedTasks,
  onToggleTask,
  onDeleteTask,
  onOpenAiAssistant,
}: TodayTabProps) {
  const [deleteTarget, setDeleteTarget] = useState<{ task: ScheduleTask; date: string } | null>(null);

  const dayData = SCHEDULE_BY_DATE[selectedDate];
  const tasks = getMergedTasksForDate(selectedDate, customTasks, deletedTasks);
  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => completedTasks[t.id]).length;
  const pendingCount = totalCount - doneCount;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  // Progress ring math
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  // Backlog: unfinished, non-deleted tasks from all dates strictly before todayKey
  const allPastDates = Array.from(
    new Set([
      ...SCHEDULE.filter((d) => d.date < todayKey).map((d) => d.date),
      ...Object.keys(customTasks).filter((d) => d < todayKey),
    ])
  ).sort();

  const backlogItems: Array<{ date: string; task: ScheduleTask }> = [];
  for (const date of allPastDates) {
    const dayTasks = getMergedTasksForDate(date, customTasks, deletedTasks);
    for (const task of dayTasks) {
      if (!completedTasks[task.id] && !task.isExam) {
        backlogItems.push({ date, task });
      }
    }
  }

  const isSelectedToday = selectedDate === todayKey;

  return (
    <div>
      {/* Exam countdown bubbles (horizontally scrollable) */}
      <section className="exam-strip-wrap" aria-label="Days left to each board exam">
        <div className="exam-strip">
          {EXAMS.map((exam) => {
            const left = daysBetween(todayKey, exam.date);
            const isPast = left < 0;
            const isToday = left === 0;
            return (
              <div key={exam.id} className="exam-bubble">
                <div
                  className={`exam-days-circle${isPast ? ' past' : ''}`}
                  style={{ background: isPast ? undefined : exam.accent }}
                >
                  <span>{isPast ? '✓' : isToday ? '0' : left}</span>
                </div>
                <div className="exam-bubble-text">
                  <span className="exam-bubble-name">{exam.shortName}</span>
                  <span className="exam-bubble-meta">
                    {formatShortDate(exam.date)} · {isPast ? 'Done' : isToday ? 'Today!' : `${left}d left`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Date Navigation + Gemini AI Adjust button */}
      <div className="date-nav">
        <div className="date-nav-pill">
          <button
            type="button"
            className="icon-circle-btn"
            style={{ width: 44, height: 44, boxShadow: 'none', border: 'none', background: 'transparent' }}
            aria-label="Previous day"
            onClick={() => onSelectDate(addDays(selectedDate, -1))}
          >
            <ChevronLeft size={20} />
          </button>
          <input
            type="date"
            className="date-input-glass"
            aria-label="Pick a schedule date"
            value={selectedDate}
            min={SCHEDULE_START}
            max={SCHEDULE_END}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
          />
          <button
            type="button"
            className="icon-circle-btn"
            style={{ width: 44, height: 44, boxShadow: 'none', border: 'none', background: 'transparent' }}
            aria-label="Next day"
            onClick={() => onSelectDate(addDays(selectedDate, 1))}
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <button
          type="button"
          className={`pill-btn${isSelectedToday ? ' primary' : ''}`}
          onClick={() => onSelectDate(todayKey)}
        >
          <Calendar size={16} />
          Today
        </button>

        <button
          type="button"
          className="pill-btn lime"
          onClick={onOpenAiAssistant}
          aria-label="Open Gemini AI schedule assistant"
        >
          <Sparkles size={16} />
          AI Adjust
        </button>
      </div>

      {/* Main two-column layout on iPad */}
      <div className="two-col-grid">
        {/* Left column: Hero Progress Card + Selected Day Checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="hero-progress-card" aria-label="Daily progress summary">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span className="phase-badge">
                <Sparkles size={13} />
                {dayData ? dayData.phaseTitle : 'Custom Day'}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.72)', fontWeight: 600 }}>
                {formatReadableDate(selectedDate, { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
            </div>

            <div className="progress-grid">
              <div className="ring-wrap">
                <svg viewBox="0 0 112 112" aria-hidden="true">
                  <circle className="ring-track" cx="56" cy="56" r={radius} />
                  <circle
                    className="ring-fill"
                    cx="56"
                    cy="56"
                    r={radius}
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="ring-label">
                  <span className="ring-pct">{pct}%</span>
                  <span className="ring-sub">done</span>
                </div>
              </div>

              <div className="progress-stats">
                <div className="stat-row">
                  <span className="stat-icon"><ListChecks size={15} /></span>
                  <div>
                    <div className="stat-value">{totalCount}</div>
                    <div className="stat-label">Total Tasks</div>
                  </div>
                </div>
                <div className="stat-row">
                  <span className="stat-icon"><CheckCircle2 size={15} color="#c8ec74" /></span>
                  <div>
                    <div className="stat-value">{doneCount}</div>
                    <div className="stat-label">Completed</div>
                  </div>
                </div>
                <div className="stat-row">
                  <span className="stat-icon"><Circle size={15} /></span>
                  <div>
                    <div className="stat-value">{pendingCount}</div>
                    <div className="stat-label">Pending</div>
                  </div>
                </div>
              </div>
            </div>

            {dayData?.note && (
              <p style={{ margin: '14px 0 0', fontSize: '0.82rem', color: 'rgba(255,255,255,0.74)', lineHeight: 1.4 }}>
                {dayData.note}
              </p>
            )}
          </section>

          <section className="glass-card" aria-label="Tasks checklist">
            <div className="section-header">
              <h2 className="section-title">
                {isSelectedToday ? "Today's Tasks" : formatReadableDate(selectedDate, { weekday: 'short', day: 'numeric', month: 'short' })}
                <span className="count-chip">{doneCount}/{totalCount}</span>
              </h2>
            </div>

            {tasks.length === 0 ? (
              <div className="empty-state">
                No tasks for this date. Tap <strong>AI Adjust</strong> to add tasks if something comes up!
              </div>
            ) : (
              <div className="task-list">
                {tasks.map((task) => {
                  const checked = Boolean(completedTasks[task.id]);
                  return (
                    <div
                      key={task.id}
                      className={`task-item${checked ? ' completed' : ''}${task.isExam ? ' exam-day' : ''}`}
                      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <label className="task-label-row" style={{ flex: 1 }}>
                        <input
                          type="checkbox"
                          className="checkbox-custom"
                          checked={checked}
                          onChange={() => onToggleTask(task.id)}
                        />
                        <div className="task-body">
                          <div className="task-meta-row">
                            <span className={`subject-chip ${task.subject}`}>{task.label}</span>
                            {task.id.startsWith('custom_') && (
                              <span className="backlog-date-chip">AI / Custom</span>
                            )}
                          </div>
                          <span className="task-title">{task.title}</span>
                        </div>
                      </label>
                      {!task.isExam && (
                        <button
                          type="button"
                          className="icon-circle-btn"
                          style={{
                            width: 40,
                            height: 40,
                            minInlineSize: 40,
                            minBlockSize: 40,
                            boxShadow: 'none',
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--text-muted)',
                            flexShrink: 0,
                          }}
                          aria-label={`Delete task ${task.title}`}
                          onClick={() => setDeleteTarget({ task, date: selectedDate })}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Backlog of unfinished past tasks */}
        <section className="glass-card" aria-label="Backlog of unfinished tasks from past days">
          <div className="section-header">
            <h2 className="section-title">
              <AlertCircle size={19} color="#ef6f6c" />
              Backlog
              <span className="count-chip">{backlogItems.length}</span>
            </h2>
          </div>

          {backlogItems.length === 0 ? (
            <div className="empty-state">
              You are all caught up! No unfinished tasks from past days.
            </div>
          ) : (
            <div className="task-list">
              {backlogItems.map(({ date, task }) => (
                <div key={task.id} className="task-item" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <label className="task-label-row" style={{ flex: 1 }}>
                    <input
                      type="checkbox"
                      className="checkbox-custom"
                      checked={Boolean(completedTasks[task.id])}
                      onChange={() => onToggleTask(task.id)}
                    />
                    <div className="task-body">
                      <div className="task-meta-row">
                        <span className={`subject-chip ${task.subject}`}>{task.subject}</span>
                        <span className="backlog-date-chip">{formatShortDate(date)}</span>
                      </div>
                      <span className="task-title">{task.title}</span>
                    </div>
                  </label>
                  <button
                    type="button"
                    className="icon-circle-btn"
                    style={{
                      width: 40,
                      height: 40,
                      minInlineSize: 40,
                      minBlockSize: 40,
                      boxShadow: 'none',
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-muted)',
                      flexShrink: 0,
                    }}
                    aria-label={`Delete backlog task ${task.title}`}
                    onClick={() => setDeleteTarget({ task, date })}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this task?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.task.title}" from ${formatShortDate(deleteTarget.date)}?`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteTask(deleteTarget.task.id, deleteTarget.date);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
