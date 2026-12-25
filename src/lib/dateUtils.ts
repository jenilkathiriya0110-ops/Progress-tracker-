import type { ActiveTimerState } from '../types';

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseLocalDate(dateKey);
  dt.setDate(dt.getDate() + delta);
  return toLocalDateKey(dt);
}

export function daysBetween(fromKey: string, toKey: string): number {
  const a = parseLocalDate(fromKey);
  const b = parseLocalDate(toKey);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export function formatReadableDate(dateKey: string, opts?: Intl.DateTimeFormatOptions): string {
  const dt = parseLocalDate(dateKey);
  return dt.toLocaleDateString(
    undefined,
    opts ?? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
  );
}

export function formatShortDate(dateKey: string): string {
  const dt = parseLocalDate(dateKey);
  return dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatHeaderDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDuration(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatDurationShort(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function computeElapsedSec(timer: ActiveTimerState | null, nowMs: number = Date.now()): number {
  if (!timer) return 0;
  if (timer.status === 'running' && timer.segmentStartedAtMs != null) {
    const runningSec = Math.max(0, (nowMs - timer.segmentStartedAtMs) / 1000);
    return timer.accumulatedSec + runningSec;
  }
  return timer.accumulatedSec;
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
