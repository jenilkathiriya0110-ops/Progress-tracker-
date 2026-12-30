export type TabId = 'today' | 'papers' | 'mistakes';

export type CoreSubject = 'Physics' | 'Maths' | 'Chemistry';

export type TaskSubject = 'Physics' | 'Chemistry' | 'Maths' | 'IP' | 'English' | 'General' | 'Exam';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ExamInfo {
  id: string;
  name: string;
  shortName: string;
  code: string;
  date: string; // YYYY-MM-DD
  time: string;
  accent: string;
}

export interface ScheduleTask {
  id: string;
  subject: TaskSubject;
  label: string; // e.g., "Physics (042)", "Primary Task", "Evening / Error-Fix"
  title: string;
  isExam?: boolean;
}

export interface ScheduleDay {
  date: string; // YYYY-MM-DD
  phase: 1 | 2 | 3 | 4;
  phaseTitle: string;
  note?: string;
  tasks: ScheduleTask[];
}

export interface PaperEntry {
  id: string;
  subject: CoreSubject;
  title: string;
  date: string; // YYYY-MM-DD
  timeTakenSec: number;
  score: number;
  maxMarks: number;
  notes: string;
  mode: 'countdown' | 'stopwatch';
  createdAt: number;
  updatedAt: number;
}

export type TimerMode = 'countdown' | 'stopwatch';

export interface ActiveTimerState {
  title: string;
  subject: CoreSubject;
  mode: TimerMode;
  targetDurationSec: number; // default 10800 (3 hours)
  status: 'idle' | 'running' | 'paused' | 'finished';
  // Timestamp-accurate calculation:
  // accumulatedSec holds elapsed time from previous running segments.
  // When status === 'running', segmentStartedAtMs is Date.now() when current segment started.
  accumulatedSec: number;
  segmentStartedAtMs: number | null;
  startedDate: string | null; // YYYY-MM-DD
  updatedAt: number;
}

export interface PaperFinishDraft {
  score: string;
  maxMarks: string;
  notes: string;
  date: string;
  updatedAt: number;
}

export interface MistakeEntry {
  id: string;
  subject: CoreSubject;
  chapter: string;
  topic: string; // Question or topic
  wrong: string; // What went wrong
  correct: string; // Correct method
  date: string; // YYYY-MM-DD
  revised: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface MistakeDraft {
  subject: CoreSubject;
  chapter: string;
  topic: string;
  wrong: string;
  correct: string;
  date: string;
  updatedAt: number;
}

export type SyncStatus =
  | 'local'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'error';

export interface GeminiAddAction {
  type: 'add';
  date: string; // YYYY-MM-DD
  subject: TaskSubject;
  label: string;
  title: string;
}

export interface GeminiDeleteAction {
  type: 'delete';
  taskId: string;
  date: string; // YYYY-MM-DD
  title: string;
}

export interface GeminiMoveAction {
  type: 'move';
  taskId: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  subject: TaskSubject;
  label: string;
  title: string;
}

export type GeminiTaskAction = GeminiAddAction | GeminiDeleteAction | GeminiMoveAction;

export interface GeminiPlanResponse {
  reply: string;
  actions: GeminiTaskAction[];
}

export interface UserStudyData {
  completedTasks: Record<string, boolean>; // taskId -> true
  customTasks: Record<string, ScheduleTask[]>; // dateKey -> added tasks
  deletedTasks: Record<string, boolean>; // taskId -> true
  papers: PaperEntry[];
  mistakes: MistakeEntry[];
  activeTimer: ActiveTimerState | null;
  paperFinishDraft: PaperFinishDraft | null;
  mistakeDraft: MistakeDraft | null;
  updatedAt: number;
}
