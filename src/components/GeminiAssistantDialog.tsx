import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { formatShortDate } from '../lib/dateUtils';
import { planScheduleChangesWithGemini, type ScheduleContextDay } from '../lib/gemini';
import type { GeminiPlanResponse, GeminiTaskAction, ScheduleTask } from '../types';

interface GeminiAssistantDialogProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onOpenSettings: () => void;
  todayKey: string;
  selectedDate: string;
  contextDays: ScheduleContextDay[];
  backlogTasks: Array<{ date: string; task: ScheduleTask }>;
  onApplyActions: (actions: GeminiTaskAction[]) => void;
}

const SUGGESTIONS = [
  'Add a 1 hr Maths revision today',
  "Move today's pending tasks to tomorrow",
  "I'm busy today, delete today's IP task",
  'Add Optics PYQs on Sunday',
];

export function GeminiAssistantDialog({
  open,
  onClose,
  apiKey,
  onOpenSettings,
  todayKey,
  selectedDate,
  contextDays,
  backlogTasks,
  onApplyActions,
}: GeminiAssistantDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState<GeminiPlanResponse | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  async function handleAsk(e?: React.FormEvent, overridePrompt?: string) {
    if (e) e.preventDefault();
    const text = (overridePrompt ?? prompt).trim();
    if (!text) return;
    setError('');
    setPlan(null);
    setLoading(true);
    try {
      const result = await planScheduleChangesWithGemini({
        apiKey,
        prompt: text,
        todayKey,
        selectedDate,
        contextDays,
        backlogTasks,
      });
      setPlan(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong calling Gemini.');
    } finally {
      setLoading(false);
    }
  }

  function handleConfirmApply() {
    if (!plan || plan.actions.length === 0) return;
    onApplyActions(plan.actions);
    setPlan(null);
    setPrompt('');
    onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="gemini-title"
      style={{ width: 'min(94vw, 500px)' }}
      onClose={() => onClose()}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h1 id="gemini-title" className="dialog-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={20} color="#8b7cf6" />
          Gemini Schedule Assistant
        </h1>
        <button type="button" className="icon-circle-btn" onClick={onClose} aria-label="Close AI assistant">
          <X size={18} />
        </button>
      </div>

      {!apiKey ? (
        <div className="glass-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="dialog-text" style={{ margin: 0 }}>
            Add your free <strong>Gemini API key</strong> in Settings to let AI add, delete, or move tasks whenever something comes up. Your key stays privately in this browser only.
          </p>
          <button
            type="button"
            className="pill-btn primary"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
          >
            Open Settings to Add Key
          </button>
        </div>
      ) : (
        <div className="form-stack">
          <p className="backlog-date-chip" style={{ margin: 0 }}>
            Viewing {formatShortDate(selectedDate)} · Today is {formatShortDate(todayKey)}. Changes are previewed before applying.
          </p>

          <form className="form-stack" onSubmit={handleAsk}>
            <textarea
              className="glass-textarea"
              placeholder="e.g. I have a doctor appointment today, move my Maths and Physics tasks to tomorrow..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              aria-label="Describe the schedule change"
              rows={3}
            />

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="pill-btn"
                  style={{ fontSize: '0.74rem', minBlockSize: 34, padding: '0 10px', fontWeight: 600 }}
                  onClick={() => {
                    setPrompt(s);
                    void handleAsk(undefined, s);
                  }}
                  disabled={loading}
                >
                  {s}
                </button>
              ))}
            </div>

            <button type="submit" className="pill-btn primary" disabled={loading || !prompt.trim()}>
              {loading ? (
                <>
                  <Loader2 size={16} className="spin" /> Thinking...
                </>
              ) : (
                <>
                  <Sparkles size={16} /> Preview Changes
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="entry-detail-box wrong" role="alert" style={{ fontWeight: 600 }}>
              {error}
            </div>
          )}

          {plan && (
            <div className="glass-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600, lineHeight: 1.4 }}>
                {plan.reply}
              </p>

              {plan.actions.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {plan.actions.map((action, idx) => (
                    <div
                      key={`${action.type}-${idx}`}
                      className={`entry-detail-box ${action.type === 'delete' ? 'wrong' : 'correct'}`}
                      style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}
                    >
                      {action.type === 'add' && <Plus size={16} style={{ marginTop: 2, flexShrink: 0 }} />}
                      {action.type === 'delete' && <Trash2 size={16} style={{ marginTop: 2, flexShrink: 0 }} />}
                      {action.type === 'move' && <ArrowRight size={16} style={{ marginTop: 2, flexShrink: 0 }} />}
                      <div style={{ minWidth: 0 }}>
                        {action.type === 'add' && (
                          <>
                            <strong>Add ({formatShortDate(action.date)}):</strong>{' '}
                            <span className={`subject-chip ${action.subject}`}>{action.subject}</span>{' '}
                            {action.title}
                          </>
                        )}
                        {action.type === 'delete' && (
                          <>
                            <strong>Delete ({formatShortDate(action.date)}):</strong> {action.title}
                          </>
                        )}
                        {action.type === 'move' && (
                          <>
                            <strong>Move ({formatShortDate(action.fromDate)} → {formatShortDate(action.toDate)}):</strong>{' '}
                            <span className={`subject-chip ${action.subject}`}>{action.subject}</span>{' '}
                            {action.title}
                          </>
                        )}
                      </div>
                    </div>
                  ))}

                  <div className="dialog-actions" style={{ marginTop: 4 }}>
                    <button type="button" className="pill-btn" onClick={() => setPlan(null)}>
                      Discard
                    </button>
                    <button type="button" className="pill-btn lime" onClick={handleConfirmApply}>
                      <Check size={16} /> Apply {plan.actions.length} Change{plan.actions.length > 1 ? 's' : ''}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
