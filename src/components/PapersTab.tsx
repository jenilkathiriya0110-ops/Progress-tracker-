import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Pause,
  Pencil,
  PictureInPicture2,
  Play,
  RotateCcw,
  Square,
  Timer as TimerIcon,
  Trash2,
} from 'lucide-react';
import { CORE_SUBJECTS } from '../data/schedule';
import {
  computeElapsedSec,
  createId,
  formatDuration,
  formatDurationShort,
  formatShortDate,
} from '../lib/dateUtils';
import type {
  ActiveTimerState,
  CoreSubject,
  PaperEntry,
  PaperFinishDraft,
  TimerMode,
} from '../types';
import { ScoreTrendChart } from './ScoreTrendChart';
import { ConfirmDialog } from './ConfirmDialog';

const DEFAULT_COUNTDOWN_SEC = 3 * 60 * 60; // 3 hours

interface PapersTabProps {
  todayKey: string;
  papers: PaperEntry[];
  activeTimer: ActiveTimerState | null;
  finishDraft: PaperFinishDraft | null;
  onUpdateTimer: (timer: ActiveTimerState | null) => void;
  onUpdateFinishDraft: (draft: PaperFinishDraft | null) => void;
  onSavePaper: (paper: PaperEntry) => void;
  onDeletePaper: (id: string) => void;
}

export function PapersTab({
  todayKey,
  papers,
  activeTimer,
  finishDraft,
  onUpdateTimer,
  onUpdateFinishDraft,
  onSavePaper,
  onDeletePaper,
}: PapersTabProps) {
  const [selectedSubject, setSelectedSubject] = useState<CoreSubject>(
    activeTimer?.subject ?? 'Physics'
  );
  const [newTitle, setNewTitle] = useState(activeTimer?.title ?? '');
  const [newMode, setNewMode] = useState<TimerMode>(activeTimer?.mode ?? 'countdown');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingPaper, setEditingPaper] = useState<PaperEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PaperEntry | null>(null);
  const [formError, setFormError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const fullscreenRef = useRef<HTMLButtonElement>(null);
  const [isPipActive, setIsPipActive] = useState(false);
  const [pipError, setPipError] = useState('');
  const pipCanvasRef = useRef<HTMLCanvasElement>(null);
  const pipVideoRef = useRef<HTMLVideoElement>(null);
  const pipStreamRef = useRef<MediaStream | null>(null);

  // Keep ticking UI every second while timer is running
  useEffect(() => {
    if (activeTimer?.status !== 'running') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [activeTimer?.status]);

  // Keep screen awake & handle Escape / browser fullscreen exit while in fullscreen focus clock
  useEffect(() => {
    if (!isFullscreen) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    let enteredNativeFullscreen = false;
    const onFsChange = () => {
      if (enteredNativeFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };

    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);

    // Best-effort native fullscreen (works on desktop & iPad; iOS Safari falls back gracefully to fixed 100dvh overlay)
    const el = fullscreenRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      el.requestFullscreen()
        .then(() => {
          enteredNativeFullscreen = true;
        })
        .catch(() => {});
    }

    // Best-effort Screen Wake Lock so iPhone/iPad stays awake during the exam paper
    let wakeLock: { release: () => Promise<void> } | null = null;
    const requestWakeLock = () => {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (nav.wakeLock) {
        nav.wakeLock
          .request('screen')
          .then((lock) => {
            wakeLock = lock;
          })
          .catch(() => {});
      }
    };
    requestWakeLock();
    const onVis = () => {
      if (document.visibilityState === 'visible') requestWakeLock();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('visibilitychange', onVis);
      if (wakeLock) wakeLock.release().catch(() => {});
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [isFullscreen]);

  // Sync draft form values when logging finished paper
  const draft: PaperFinishDraft = finishDraft ?? {
    score: '',
    maxMarks: selectedSubject === 'Maths' ? '80' : '70',
    notes: '',
    date: activeTimer?.startedDate ?? todayKey,
    updatedAt: Date.now(),
  };

  const elapsedSec = computeElapsedSec(activeTimer, nowMs);
  const isCountdown = (activeTimer?.mode ?? newMode) === 'countdown';
  const targetSec = activeTimer?.targetDurationSec ?? DEFAULT_COUNTDOWN_SEC;
  const remainingSec = Math.max(0, targetSec - elapsedSec);
  const displaySec = activeTimer
    ? isCountdown
      ? remainingSec
      : elapsedSec
    : newMode === 'countdown'
      ? DEFAULT_COUNTDOWN_SEC
      : 0;

  const isRunning = activeTimer?.status === 'running';
  const isPaused = activeTimer?.status === 'paused';
  const isFinished = activeTimer?.status === 'finished';

  const currentPaperTitle = activeTimer
    ? activeTimer.title
    : newTitle.trim() || `${selectedSubject} Sample Paper`;

  function drawPipFrame(sec: number, title: string, countdown: boolean) {
    const canvas = pipCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const isUrgent = countdown && sec <= 300;
    const isWarning = countdown && !isUrgent && sec <= 900;

    // Background matching the fullscreen clock theme
    ctx.fillStyle = isUrgent ? '#0a0405' : isWarning ? '#090704' : '#05060a';
    ctx.fillRect(0, 0, w, h);

    // Subtle radial glow
    const grad = ctx.createRadialGradient(w / 2, h * 0.48, 20, w / 2, h * 0.48, w * 0.48);
    if (isUrgent) {
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.28)');
    } else if (isWarning) {
      grad.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
    } else {
      grad.addColorStop(0, 'rgba(200, 236, 116, 0.16)');
    }
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Paper title (single clean truncated line)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif';
    const maxTitleChars = 34;
    const safeTitle = title.length > maxTitleChars ? `${title.slice(0, maxTitleChars - 1)}…` : title;
    ctx.fillText(safeTitle, w / 2, h * 0.26, w - 56);

    // Massive countdown / stopwatch numbers
    ctx.fillStyle = isUrgent ? '#fecaca' : isWarning ? '#fde68a' : '#f8fafc';
    ctx.font = '800 124px -apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif';
    ctx.fillText(formatDuration(sec), w / 2, h * 0.61, w - 40);
  }

  // Keep PiP canvas updated whenever time, title, or active status changes (using setInterval so background tabs keep ticking)
  useEffect(() => {
    if (!isPipActive) return;
    const redraw = () => {
      const now = Date.now();
      const elapsed = computeElapsedSec(activeTimer, now);
      const countdown = (activeTimer?.mode ?? newMode) === 'countdown';
      const target = activeTimer?.targetDurationSec ?? DEFAULT_COUNTDOWN_SEC;
      const sec = activeTimer ? (countdown ? Math.max(0, target - elapsed) : elapsed) : countdown ? DEFAULT_COUNTDOWN_SEC : 0;
      const title = activeTimer ? activeTimer.title : newTitle.trim() || `${selectedSubject} Sample Paper`;
      drawPipFrame(sec, title, countdown);
    };
    redraw();
    const id = window.setInterval(redraw, 500);
    return () => window.clearInterval(id);
  }, [isPipActive, activeTimer, newMode, newTitle, selectedSubject]);

  // Listen for PiP exit events from OS / browser chrome
  useEffect(() => {
    const video = pipVideoRef.current as (HTMLVideoElement & {
      webkitPresentationMode?: string;
    }) | null;
    if (!video) return;

    const onLeave = () => {
      setIsPipActive(false);
    };
    const onWebkitMode = () => {
      setIsPipActive(video.webkitPresentationMode === 'picture-in-picture');
    };

    video.addEventListener('leavepictureinpicture', onLeave);
    video.addEventListener('webkitpresentationmodechanged', onWebkitMode);
    return () => {
      video.removeEventListener('leavepictureinpicture', onLeave);
      video.removeEventListener('webkitpresentationmodechanged', onWebkitMode);
    };
  }, []);

  // Pre-warm the offscreen canvas stream & video metadata so tapping Float can invoke PiP
  // synchronously inside the user-gesture handler without losing user activation on iOS Safari.
  useEffect(() => {
    const canvas = pipCanvasRef.current;
    const video = pipVideoRef.current;
    if (!canvas || !video || typeof canvas.captureStream !== 'function') return;
    try {
      drawPipFrame(displaySec, currentPaperTitle, isCountdown);
      if (!pipStreamRef.current) {
        pipStreamRef.current = canvas.captureStream(2);
      }
      if (video.srcObject !== pipStreamRef.current) {
        video.srcObject = pipStreamRef.current;
      }
    } catch {
      // Ignore if browser blocks captureStream
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop PiP stream cleanly on unmount
  useEffect(() => {
    return () => {
      if (pipStreamRef.current) {
        pipStreamRef.current.getTracks().forEach((t) => t.stop());
        pipStreamRef.current = null;
      }
    };
  }, []);

  function handleTogglePip() {
    setPipError('');
    const video = pipVideoRef.current as (HTMLVideoElement & {
      webkitSupportsPresentationMode?: (mode: string) => boolean;
      webkitSetPresentationMode?: (mode: string) => void;
      webkitPresentationMode?: string;
    }) | null;
    const canvas = pipCanvasRef.current;
    if (!video || !canvas) return;

    // Exit PiP if already active
    if (isPipActive) {
      try {
        if (document.pictureInPictureElement) {
          void document.exitPictureInPicture().catch(() => {});
        } else if (
          video.webkitPresentationMode === 'picture-in-picture' &&
          typeof video.webkitSetPresentationMode === 'function'
        ) {
          video.webkitSetPresentationMode('inline');
        }
      } catch {
        // ignore
      }
      setIsPipActive(false);
      return;
    }

    const canStandardPip =
      Boolean(document.pictureInPictureEnabled) &&
      typeof video.requestPictureInPicture === 'function';
    const canWebkitPip =
      typeof video.webkitSupportsPresentationMode === 'function' &&
      video.webkitSupportsPresentationMode('picture-in-picture') &&
      typeof video.webkitSetPresentationMode === 'function';

    if (!canStandardPip && !canWebkitPip) {
      setPipError('Floating timer (Picture-in-Picture) is not supported in this browser. Try Safari on iPhone/iPad or Chrome/Edge.');
      return;
    }

    if (typeof canvas.captureStream !== 'function') {
      setPipError('Floating timer stream is not supported in this browser.');
      return;
    }

    try {
      // Paint an initial frame & ensure stream is attached synchronously
      drawPipFrame(displaySec, currentPaperTitle, isCountdown);
      if (!pipStreamRef.current) {
        pipStreamRef.current = canvas.captureStream(2);
      }
      if (video.srcObject !== pipStreamRef.current) {
        video.srcObject = pipStreamRef.current;
      }

      // IMPORTANT: Do NOT `await video.play()` before requesting PiP!
      // Awaiting breaks the synchronous user-activation token on iOS Safari & Chrome.
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }

      if (canWebkitPip) {
        // On iOS/iPadOS Safari, webkitSetPresentationMode must run synchronously inside the click handler
        video.webkitSetPresentationMode!('picture-in-picture');
        setIsPipActive(true);
      } else if (canStandardPip) {
        video
          .requestPictureInPicture()
          .then(() => setIsPipActive(true))
          .catch((err) => {
            setPipError(
              err instanceof Error
                ? `Could not open floating timer: ${err.message}`
                : 'Could not open floating timer. Tap Float again.'
            );
            setIsPipActive(false);
          });
      }
    } catch (err) {
      setPipError(
        err instanceof Error
          ? `Could not open floating timer: ${err.message}`
          : 'Could not open floating timer. Try again after tapping Start Paper.'
      );
      setIsPipActive(false);
    }
  }

  function handleStart() {
    setFormError('');
    const title = (newTitle || `${selectedSubject} Sample Paper`).trim();
    const now = Date.now();
    onUpdateTimer({
      title,
      subject: selectedSubject,
      mode: newMode,
      targetDurationSec: DEFAULT_COUNTDOWN_SEC,
      status: 'running',
      accumulatedSec: 0,
      segmentStartedAtMs: now,
      startedDate: todayKey,
      updatedAt: now,
    });
    onUpdateFinishDraft(null);
  }

  function handlePause() {
    if (!activeTimer || activeTimer.status !== 'running') return;
    const now = Date.now();
    onUpdateTimer({
      ...activeTimer,
      status: 'paused',
      accumulatedSec: computeElapsedSec(activeTimer, now),
      segmentStartedAtMs: null,
      updatedAt: now,
    });
  }

  function handleResume() {
    if (!activeTimer || activeTimer.status !== 'paused') return;
    const now = Date.now();
    onUpdateTimer({
      ...activeTimer,
      status: 'running',
      segmentStartedAtMs: now,
      updatedAt: now,
    });
  }

  function handleFinish() {
    if (!activeTimer) return;
    const now = Date.now();
    const total = Math.round(computeElapsedSec(activeTimer, now));
    onUpdateTimer({
      ...activeTimer,
      status: 'finished',
      accumulatedSec: total,
      segmentStartedAtMs: null,
      updatedAt: now,
    });
    onUpdateFinishDraft({
      score: finishDraft?.score ?? '',
      maxMarks: finishDraft?.maxMarks ?? (activeTimer.subject === 'Maths' ? '80' : '70'),
      notes: finishDraft?.notes ?? '',
      date: activeTimer.startedDate ?? todayKey,
      updatedAt: now,
    });
  }

  function handleResetTimer() {
    onUpdateTimer(null);
    onUpdateFinishDraft(null);
    setFormError('');
  }

  function updateDraftField(patch: Partial<PaperFinishDraft>) {
    onUpdateFinishDraft({
      ...draft,
      ...patch,
      updatedAt: Date.now(),
    });
  }

  function handleLogFinishedPaper(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTimer) return;
    const score = Number(draft.score);
    const maxMarks = Number(draft.maxMarks);
    if (!Number.isFinite(score) || score < 0) {
      setFormError('Please enter a valid score (0 or higher).');
      return;
    }
    if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
      setFormError('Please enter valid maximum marks (greater than 0).');
      return;
    }
    setFormError('');
    const now = Date.now();
    onSavePaper({
      id: createId('paper'),
      subject: activeTimer.subject,
      title: activeTimer.title,
      date: draft.date || todayKey,
      timeTakenSec: Math.round(activeTimer.accumulatedSec),
      score,
      maxMarks,
      notes: draft.notes.trim(),
      mode: activeTimer.mode,
      createdAt: now,
      updatedAt: now,
    });
    setSelectedSubject(activeTimer.subject);
    setNewTitle('');
    onUpdateTimer(null);
    onUpdateFinishDraft(null);
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPaper) return;
    if (!editingPaper.title.trim()) return;
    onSavePaper({
      ...editingPaper,
      title: editingPaper.title.trim(),
      notes: editingPaper.notes.trim(),
      updatedAt: Date.now(),
    });
    setEditingPaper(null);
  }

  const filteredPapers = papers
    .filter((p) => p.subject === selectedSubject)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  return (
    <div>
      {/* Subject Selector */}
      <div className="segmented-control" role="tablist" aria-label="Paper subject selector">
        {CORE_SUBJECTS.map((subj) => (
          <button
            key={subj}
            type="button"
            role="tab"
            aria-selected={selectedSubject === subj}
            className={`segment-btn${selectedSubject === subj ? ' active' : ''}`}
            onClick={() => setSelectedSubject(subj)}
          >
            {subj}
          </button>
        ))}
      </div>

      <div className="two-col-grid">
        {/* Left: Timer & New Paper Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="hero-progress-card" aria-label="Mock paper timer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="phase-badge">
                <TimerIcon size={13} />
                {activeTimer ? `${activeTimer.subject} · ${activeTimer.title}` : 'New Mock Paper'}
              </span>
              {!activeTimer ? (
                <div className="mode-toggle" role="group" aria-label="Timer mode">
                  <button
                    type="button"
                    className={`mode-toggle-btn${newMode === 'countdown' ? ' active' : ''}`}
                    onClick={() => setNewMode('countdown')}
                  >
                    3 hr
                  </button>
                  <button
                    type="button"
                    className={`mode-toggle-btn${newMode === 'stopwatch' ? ' active' : ''}`}
                    onClick={() => setNewMode('stopwatch')}
                  >
                    Stopwatch
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="icon-circle-btn"
                  style={{
                    width: 44,
                    height: 44,
                    background: 'rgba(255,255,255,0.12)',
                    borderColor: 'rgba(255,255,255,0.2)',
                    color: '#fff',
                  }}
                  aria-label="Full screen clock"
                  title="Full screen clock"
                  onClick={() => setIsFullscreen(true)}
                >
                  <Maximize2 size={18} />
                </button>
              )}
            </div>

            <div className="timer-display" aria-live="off">
              {formatDuration(displaySec)}
            </div>
            <div className="timer-meta">
              {isRunning && (isCountdown ? 'Countdown running · timestamp-synced' : 'Stopwatch running · timestamp-synced')}
              {isPaused && 'Paused · progress autosaved'}
              {isFinished && `Finished in ${formatDurationShort(activeTimer?.accumulatedSec ?? 0)}`}
              {!activeTimer && (newMode === 'countdown' ? 'Default 3:00:00 board exam timer' : 'Counts up from 00:00:00')}
            </div>

            {!activeTimer && (
              <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
                <input
                  type="text"
                  className="glass-input"
                  style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
                  placeholder={`Paper title (e.g. ${selectedSubject} Sample Paper #1)`}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  aria-label="Paper title"
                />
              </div>
            )}

            <div className="timer-actions">
              {!activeTimer && (
                <>
                  <button type="button" className="pill-btn lime" onClick={handleStart}>
                    <Play size={16} /> Start Paper
                  </button>
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#fff' }}
                    onClick={() => setIsFullscreen(true)}
                  >
                    <Maximize2 size={15} /> Full Screen
                  </button>
                  <button
                    type="button"
                    className={`pill-btn${isPipActive ? ' lime' : ''}`}
                    style={
                      isPipActive
                        ? undefined
                        : { background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#fff' }
                    }
                    onClick={handleTogglePip}
                    aria-pressed={isPipActive}
                  >
                    <PictureInPicture2 size={15} /> {isPipActive ? 'Stop Float' : 'Float'}
                  </button>
                </>
              )}
              {isRunning && (
                <>
                  <button type="button" className="pill-btn lime" onClick={handlePause}>
                    <Pause size={16} /> Pause
                  </button>
                  <button type="button" className="pill-btn" style={{ color: '#141418' }} onClick={handleFinish}>
                    <Square size={15} /> Finish
                  </button>
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#fff' }}
                    onClick={() => setIsFullscreen(true)}
                  >
                    <Maximize2 size={15} /> Full Screen
                  </button>
                  <button
                    type="button"
                    className={`pill-btn${isPipActive ? ' lime' : ''}`}
                    style={
                      isPipActive
                        ? undefined
                        : { background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#fff' }
                    }
                    onClick={handleTogglePip}
                    aria-pressed={isPipActive}
                  >
                    <PictureInPicture2 size={15} /> {isPipActive ? 'Stop Float' : 'Float'}
                  </button>
                </>
              )}
              {isPaused && (
                <>
                  <button type="button" className="pill-btn lime" onClick={handleResume}>
                    <Play size={16} /> Resume
                  </button>
                  <button type="button" className="pill-btn" style={{ color: '#141418' }} onClick={handleFinish}>
                    <Square size={15} /> Finish
                  </button>
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#fff' }}
                    onClick={() => setIsFullscreen(true)}
                  >
                    <Maximize2 size={15} /> Full Screen
                  </button>
                  <button
                    type="button"
                    className={`pill-btn${isPipActive ? ' lime' : ''}`}
                    style={
                      isPipActive
                        ? undefined
                        : { background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#fff' }
                    }
                    onClick={handleTogglePip}
                    aria-pressed={isPipActive}
                  >
                    <PictureInPicture2 size={15} /> {isPipActive ? 'Stop Float' : 'Float'}
                  </button>
                  <button type="button" className="pill-btn danger" onClick={handleResetTimer}>
                    <RotateCcw size={15} /> Reset
                  </button>
                </>
              )}
              {isFinished && (
                <button type="button" className="pill-btn" style={{ color: '#141418' }} onClick={handleResetTimer}>
                  <RotateCcw size={15} /> Discard / New
                </button>
              )}
            </div>

            {pipError && (
              <p
                role="alert"
                style={{
                  margin: '12px 0 0',
                  textAlign: 'center',
                  fontSize: '0.8rem',
                  color: '#fca5a5',
                  fontWeight: 600,
                }}
              >
                {pipError}
              </p>
            )}
          </section>

          {/* Finish Log Form (autosaved draft) */}
          {isFinished && activeTimer && (
            <section className="glass-card" aria-label="Log finished paper">
              <h2 className="section-title" style={{ marginBottom: 12 }}>
                Log Paper Result
              </h2>
              <form className="form-stack" onSubmit={handleLogFinishedPaper}>
                <div className="form-row">
                  <div className="field">
                    <label className="field-label" htmlFor="finish-date">Date</label>
                    <input
                      id="finish-date"
                      type="date"
                      className="glass-input"
                      value={draft.date}
                      onChange={(e) => updateDraftField({ date: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="finish-time">Time Taken</label>
                    <input
                      id="finish-time"
                      type="text"
                      className="glass-input"
                      value={formatDurationShort(activeTimer.accumulatedSec)}
                      readOnly
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="field">
                    <label className="field-label" htmlFor="finish-score">Score</label>
                    <input
                      id="finish-score"
                      type="number"
                      step="0.5"
                      min="0"
                      max="1000"
                      className="glass-input"
                      placeholder="e.g. 64"
                      value={draft.score}
                      onChange={(e) => updateDraftField({ score: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="finish-max">Max Marks</label>
                    <input
                      id="finish-max"
                      type="number"
                      min="1"
                      max="1000"
                      className="glass-input"
                      placeholder="70 or 80"
                      value={draft.maxMarks}
                      onChange={(e) => updateDraftField({ maxMarks: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="finish-notes">Notes (mistakes, time management)</label>
                  <textarea
                    id="finish-notes"
                    className="glass-textarea"
                    placeholder="What went well, where you lost marks..."
                    value={draft.notes}
                    onChange={(e) => updateDraftField({ notes: e.target.value })}
                  />
                </div>
                {formError && (
                  <p style={{ margin: 0, color: 'var(--danger-fg)', fontSize: '0.84rem', fontWeight: 600 }}>
                    {formError}
                  </p>
                )}
                <button type="submit" className="pill-btn primary">
                  <Check size={16} /> Save Paper Log
                </button>
              </form>
            </section>
          )}

          {/* Trend chart */}
          <section className="glass-card" aria-label="Score trend chart">
            <h2 className="section-title" style={{ marginBottom: 10 }}>
              {selectedSubject} Score Trend
            </h2>
            <ScoreTrendChart papers={filteredPapers} subject={selectedSubject} />
          </section>
        </div>

        {/* Right: History List */}
        <section className="glass-card" aria-label="Paper history">
          <div className="section-header">
            <h2 className="section-title">
              {selectedSubject} History
              <span className="count-chip">{filteredPapers.length}</span>
            </h2>
          </div>

          {filteredPapers.length === 0 ? (
            <div className="empty-state">
              No {selectedSubject} papers logged yet. Start a timer to log your first mock paper!
            </div>
          ) : (
            <div className="task-list">
              {filteredPapers.map((p) => {
                const pct = p.maxMarks > 0 ? Math.round((p.score / p.maxMarks) * 100) : 0;
                return (
                  <article key={p.id} className="entry-card">
                    <div className="entry-top">
                      <div>
                        <div className="entry-title">{p.title}</div>
                        <div className="backlog-date-chip" style={{ marginTop: 3 }}>
                          {formatShortDate(p.date)} · {formatDurationShort(p.timeTakenSec)} · {p.mode === 'countdown' ? '3h Countdown' : 'Stopwatch'}
                        </div>
                      </div>
                      <span className="entry-score-badge">
                        {p.score}/{p.maxMarks} ({pct}%)
                      </span>
                    </div>

                    {p.notes && (
                      <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {p.notes}
                      </p>
                    )}

                    <div className="entry-actions">
                      <span className={`subject-chip ${p.subject}`}>{p.subject}</span>
                      <div className="action-group">
                        <button
                          type="button"
                          className="pill-btn"
                          style={{ padding: '0 12px' }}
                          onClick={() => setEditingPaper({ ...p })}
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className="pill-btn danger"
                          style={{ padding: '0 12px' }}
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Edit paper modal */}
      {editingPaper && (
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
          <div className="glass-card" style={{ width: 'min(100%, 440px)', background: 'var(--glass-bg-strong)' }}>
            <h2 className="section-title" style={{ marginBottom: 12 }}>Edit Paper</h2>
            <form className="form-stack" onSubmit={handleSaveEdit}>
              <div className="field">
                <label className="field-label">Title</label>
                <input
                  className="glass-input"
                  value={editingPaper.title}
                  onChange={(e) => setEditingPaper({ ...editingPaper, title: e.target.value })}
                  required
                />
              </div>
              <div className="form-row">
                <div className="field">
                  <label className="field-label">Subject</label>
                  <select
                    className="glass-select"
                    value={editingPaper.subject}
                    onChange={(e) =>
                      setEditingPaper({ ...editingPaper, subject: e.target.value as CoreSubject })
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
                    value={editingPaper.date}
                    onChange={(e) => setEditingPaper({ ...editingPaper, date: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="field">
                  <label className="field-label">Score</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    className="glass-input"
                    value={editingPaper.score}
                    onChange={(e) =>
                      setEditingPaper({ ...editingPaper, score: Number(e.target.value) })
                    }
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Max Marks</label>
                  <input
                    type="number"
                    min="1"
                    className="glass-input"
                    value={editingPaper.maxMarks}
                    onChange={(e) =>
                      setEditingPaper({ ...editingPaper, maxMarks: Number(e.target.value) })
                    }
                    required
                  />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Notes</label>
                <textarea
                  className="glass-textarea"
                  value={editingPaper.notes}
                  onChange={(e) => setEditingPaper({ ...editingPaper, notes: e.target.value })}
                />
              </div>
              <div className="dialog-actions">
                <button type="button" className="pill-btn" onClick={() => setEditingPaper(null)}>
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
        title="Delete this paper?"
        message={deleteTarget ? `Remove "${deleteTarget.title}" from your paper history? This cannot be undone.` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeletePaper(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />

      {isFullscreen && (
        <button
          ref={fullscreenRef}
          type="button"
          className={`fullscreen-clock-overlay${
            isCountdown && displaySec <= 300
              ? ' urgent'
              : isCountdown && displaySec <= 900
                ? ' warning'
                : ''
          }`}
          onClick={() => setIsFullscreen(false)}
          aria-label="Exit fullscreen clock"
        >
          <div className="fullscreen-clock-title">
            {activeTimer ? activeTimer.title : (newTitle.trim() || `${selectedSubject} Sample Paper`)}
          </div>
          <div className="fullscreen-clock-numbers">
            {formatDuration(displaySec)}
          </div>
        </button>
      )}

      {/* Offscreen canvas + muted video backing OS-level Picture-in-Picture floating timer */}
      <canvas
        ref={pipCanvasRef}
        width={640}
        height={320}
        aria-hidden="true"
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0.001, pointerEvents: 'none', bottom: 0, right: 0 }}
      />
      <video
        ref={pipVideoRef}
        muted
        playsInline
        aria-hidden="true"
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0.001, pointerEvents: 'none', bottom: 0, right: 0 }}
      />
    </div>
  );
}
