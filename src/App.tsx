import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import {
  BookOpenCheck,
  CalendarCheck2,
  Settings,
  Timer,
} from 'lucide-react';
import { SCHEDULE, SCHEDULE_END, SCHEDULE_START } from './data/schedule';
import { auth, db, googleProvider, isFirebaseConfigured } from './lib/firebase';
import { addDays, createId, formatClock, formatHeaderDate, toLocalDateKey } from './lib/dateUtils';
import {
  emptyStudyData,
  loadGeminiApiKey,
  loadLocalStudyData,
  saveGeminiApiKey,
  saveLocalStudyData,
} from './lib/storage';
import type {
  ActiveTimerState,
  GeminiTaskAction,
  MistakeDraft,
  MistakeEntry,
  PaperEntry,
  PaperFinishDraft,
  ScheduleTask,
  SyncStatus,
  TabId,
  ThemePreference,
  UserStudyData,
} from './types';
import { TodayTab, getMergedTasksForDate } from './components/TodayTab';
import { PapersTab } from './components/PapersTab';
import { MistakesTab } from './components/MistakesTab';
import { SettingsDialog } from './components/SettingsDialog';
import { GeminiAssistantDialog } from './components/GeminiAssistantDialog';

function readStoredTheme(): ThemePreference {
  try {
    const val = localStorage.getItem('color-scheme');
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore
  }
  return 'system';
}

function applyThemeMeta(theme: ThemePreference) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', theme === 'system' ? 'light dark' : theme);
  }
  try {
    if (theme === 'system') localStorage.removeItem('color-scheme');
    else localStorage.setItem('color-scheme', theme);
  } catch {
    // ignore
  }
}

export function App() {
  const [now, setNow] = useState(() => new Date());
  const todayKey = toLocalDateKey(now);
  const clampedInitialDate =
    todayKey < SCHEDULE_START
      ? SCHEDULE_START
      : todayKey > SCHEDULE_END
        ? SCHEDULE_END
        : todayKey;

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(clampedInitialDate);
  const [theme, setTheme] = useState<ThemePreference>(() => readStoredTheme());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => loadGeminiApiKey());

  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? (navigator.onLine ? 'saved' : 'offline') : 'local'
  );

  const [data, setData] = useState<UserStudyData>(() => loadLocalStudyData());
  const saveTimerRef = useRef<number | null>(null);

  // Live clock ticking every second
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Online / offline listeners
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setSyncStatus(isFirebaseConfigured && user ? 'saved' : 'local');
    };
    const onOffline = () => {
      setIsOnline(false);
      setSyncStatus(isFirebaseConfigured && user ? 'offline' : 'local');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [user]);

  // Theme sync across tabs
  useEffect(() => {
    applyThemeMeta(theme);
  }, [theme]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') setTheme(readStoredTheme());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Persist local cache whenever data changes
  useEffect(() => {
    saveLocalStudyData(data);
  }, [data]);

  // Firebase Auth listener
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthError('');
      if (!nextUser) {
        setSyncStatus('local');
      }
    });
  }, []);

  // Firestore real-time listeners when signed in
  useEffect(() => {
    if (!db || !user) return;
    const uid = user.uid;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const remote = snap.data() as Partial<UserStudyData>;
        setData((prev) => ({
          ...prev,
          completedTasks:
            remote.completedTasks && typeof remote.completedTasks === 'object'
              ? remote.completedTasks
              : prev.completedTasks,
          customTasks:
            remote.customTasks && typeof remote.customTasks === 'object'
              ? remote.customTasks
              : prev.customTasks,
          deletedTasks:
            remote.deletedTasks && typeof remote.deletedTasks === 'object'
              ? remote.deletedTasks
              : prev.deletedTasks,
          activeTimer: remote.activeTimer !== undefined ? remote.activeTimer : prev.activeTimer,
          paperFinishDraft:
            remote.paperFinishDraft !== undefined ? remote.paperFinishDraft : prev.paperFinishDraft,
          mistakeDraft:
            remote.mistakeDraft !== undefined ? remote.mistakeDraft : prev.mistakeDraft,
          updatedAt: typeof remote.updatedAt === 'number' ? remote.updatedAt : prev.updatedAt,
        }));
        setSyncStatus(snap.metadata.fromCache && !navigator.onLine ? 'offline' : 'saved');
      },
      () => {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    );

    const unsubPapers = onSnapshot(
      collection(db, 'users', uid, 'papers'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PaperEntry);
        setData((prev) => ({ ...prev, papers: list }));
        if (!snap.metadata.hasPendingWrites) {
          setSyncStatus(navigator.onLine ? 'saved' : 'offline');
        }
      },
      () => {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    );

    const unsubMistakes = onSnapshot(
      collection(db, 'users', uid, 'mistakes'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MistakeEntry);
        setData((prev) => ({ ...prev, mistakes: list }));
        if (!snap.metadata.hasPendingWrites) {
          setSyncStatus(navigator.onLine ? 'saved' : 'offline');
        }
      },
      () => {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    );

    return () => {
      unsubUser();
      unsubPapers();
      unsubMistakes();
    };
  }, [user]);

  const dataRef = useRef<UserStudyData>(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const pendingFieldsRef = useRef<Partial<UserStudyData>>({});

  // Helper to push partial user doc fields to Firestore with offline status handling.
  // Uses mergeFields (not merge: true) so deleted keys inside completedTasks / customTasks / deletedTasks
  // are removed in Firestore instead of being deep-merged back in.
  const persistUserFields = useCallback(
    (payload: Partial<UserStudyData>, immediate = false) => {
      if (!db || !user) {
        setSyncStatus('local');
        return;
      }
      const firestore = db;
      const uid = user.uid;
      pendingFieldsRef.current = { ...pendingFieldsRef.current, ...payload };

      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      setSyncStatus(navigator.onLine ? 'saving' : 'offline');

      const flush = async () => {
        const toWrite = pendingFieldsRef.current;
        pendingFieldsRef.current = {};
        if (Object.keys(toWrite).length === 0) return;
        const updatedAt = Date.now();
        try {
          await setDoc(
            doc(firestore, 'users', uid),
            { ...toWrite, updatedAt },
            { mergeFields: [...Object.keys(toWrite), 'updatedAt'] }
          );
          setSyncStatus(navigator.onLine ? 'saved' : 'offline');
        } catch {
          setSyncStatus(navigator.onLine ? 'error' : 'offline');
        }
      };

      if (immediate) {
        void flush();
      } else {
        saveTimerRef.current = window.setTimeout(() => {
          void flush();
        }, 220);
      }
    },
    [user]
  );

  // Handlers
  const handleToggleTask = useCallback(
    (taskId: string) => {
      const nextCompleted = { ...dataRef.current.completedTasks };
      if (nextCompleted[taskId]) delete nextCompleted[taskId];
      else nextCompleted[taskId] = true;
      const updatedAt = Date.now();
      dataRef.current = { ...dataRef.current, completedTasks: nextCompleted, updatedAt };
      setData((prev) => ({ ...prev, completedTasks: nextCompleted, updatedAt }));
      persistUserFields({ completedTasks: nextCompleted }, true);
    },
    [persistUserFields]
  );

  const handleDeleteTask = useCallback(
    (taskId: string, dateKey: string) => {
      const prev = dataRef.current;
      const nextCompleted = { ...prev.completedTasks };
      delete nextCompleted[taskId];

      const nextCustom = { ...prev.customTasks };
      const nextDeleted = { ...prev.deletedTasks };

      if (taskId.startsWith('custom_')) {
        const dayList = (nextCustom[dateKey] ?? []).filter((t) => t.id !== taskId);
        if (dayList.length > 0) nextCustom[dateKey] = dayList;
        else delete nextCustom[dateKey];
      } else {
        nextDeleted[taskId] = true;
      }

      const updatedAt = Date.now();
      const nextData = {
        ...prev,
        completedTasks: nextCompleted,
        customTasks: nextCustom,
        deletedTasks: nextDeleted,
        updatedAt,
      };
      dataRef.current = nextData;
      setData(nextData);
      persistUserFields(
        {
          completedTasks: nextCompleted,
          customTasks: nextCustom,
          deletedTasks: nextDeleted,
        },
        true
      );
    },
    [persistUserFields]
  );

  const handleApplyGeminiActions = useCallback(
    (actions: GeminiTaskAction[]) => {
      const prev = dataRef.current;
      const nextCompleted = { ...prev.completedTasks };
      const nextCustom: Record<string, ScheduleTask[]> = {};
      for (const [k, v] of Object.entries(prev.customTasks)) {
        nextCustom[k] = [...v];
      }
      const nextDeleted = { ...prev.deletedTasks };

      const removeTask = (taskId: string, dateKey: string) => {
        delete nextCompleted[taskId];
        if (taskId.startsWith('custom_')) {
          const filtered = (nextCustom[dateKey] ?? []).filter((t) => t.id !== taskId);
          if (filtered.length > 0) nextCustom[dateKey] = filtered;
          else delete nextCustom[dateKey];
        } else {
          nextDeleted[taskId] = true;
        }
      };

      const addTask = (dateKey: string, task: Omit<ScheduleTask, 'id'>) => {
        const newTask: ScheduleTask = {
          id: createId('custom'),
          subject: task.subject,
          label: task.label,
          title: task.title,
        };
        nextCustom[dateKey] = [...(nextCustom[dateKey] ?? []), newTask];
      };

      for (const action of actions) {
        if (action.type === 'add') {
          addTask(action.date, {
            subject: action.subject,
            label: action.label,
            title: action.title,
          });
        } else if (action.type === 'delete') {
          removeTask(action.taskId, action.date);
        } else if (action.type === 'move') {
          removeTask(action.taskId, action.fromDate);
          addTask(action.toDate, {
            subject: action.subject,
            label: action.label,
            title: action.title,
          });
        }
      }

      const updatedAt = Date.now();
      const nextData = {
        ...prev,
        completedTasks: nextCompleted,
        customTasks: nextCustom,
        deletedTasks: nextDeleted,
        updatedAt,
      };
      dataRef.current = nextData;
      setData(nextData);
      persistUserFields(
        {
          completedTasks: nextCompleted,
          customTasks: nextCustom,
          deletedTasks: nextDeleted,
        },
        true
      );
    },
    [persistUserFields]
  );

  const handleSaveGeminiKey = useCallback((key: string) => {
    const trimmed = key.trim();
    saveGeminiApiKey(trimmed);
    setGeminiApiKey(trimmed);
  }, []);

  const handleUpdateTimer = useCallback(
    (timer: ActiveTimerState | null) => {
      setData((prev) => ({ ...prev, activeTimer: timer, updatedAt: Date.now() }));
      persistUserFields({ activeTimer: timer });
    },
    [persistUserFields]
  );

  const handleUpdateFinishDraft = useCallback(
    (draft: PaperFinishDraft | null) => {
      setData((prev) => ({ ...prev, paperFinishDraft: draft, updatedAt: Date.now() }));
      persistUserFields({ paperFinishDraft: draft });
    },
    [persistUserFields]
  );

  const handleSavePaper = useCallback(
    async (paper: PaperEntry) => {
      setData((prev) => {
        const exists = prev.papers.some((p) => p.id === paper.id);
        const papers = exists
          ? prev.papers.map((p) => (p.id === paper.id ? paper : p))
          : [paper, ...prev.papers];
        return { ...prev, papers, updatedAt: Date.now() };
      });
      if (!db || !user) return;
      setSyncStatus(navigator.onLine ? 'saving' : 'offline');
      try {
        await setDoc(doc(db, 'users', user.uid, 'papers', paper.id), paper);
        setSyncStatus(navigator.onLine ? 'saved' : 'offline');
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    },
    [user]
  );

  const handleDeletePaper = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        papers: prev.papers.filter((p) => p.id !== id),
        updatedAt: Date.now(),
      }));
      if (!db || !user) return;
      setSyncStatus(navigator.onLine ? 'saving' : 'offline');
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'papers', id));
        setSyncStatus(navigator.onLine ? 'saved' : 'offline');
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    },
    [user]
  );

  const handleUpdateMistakeDraft = useCallback(
    (draft: MistakeDraft | null) => {
      setData((prev) => ({ ...prev, mistakeDraft: draft, updatedAt: Date.now() }));
      persistUserFields({ mistakeDraft: draft });
    },
    [persistUserFields]
  );

  const handleSaveMistake = useCallback(
    async (entry: MistakeEntry) => {
      setData((prev) => {
        const exists = prev.mistakes.some((m) => m.id === entry.id);
        const mistakes = exists
          ? prev.mistakes.map((m) => (m.id === entry.id ? entry : m))
          : [entry, ...prev.mistakes];
        return { ...prev, mistakes, updatedAt: Date.now() };
      });
      if (!db || !user) return;
      setSyncStatus(navigator.onLine ? 'saving' : 'offline');
      try {
        await setDoc(doc(db, 'users', user.uid, 'mistakes', entry.id), entry);
        setSyncStatus(navigator.onLine ? 'saved' : 'offline');
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    },
    [user]
  );

  const handleDeleteMistake = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        mistakes: prev.mistakes.filter((m) => m.id !== id),
        updatedAt: Date.now(),
      }));
      if (!db || !user) return;
      setSyncStatus(navigator.onLine ? 'saving' : 'offline');
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'mistakes', id));
        setSyncStatus(navigator.onLine ? 'saved' : 'offline');
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    },
    [user]
  );

  // Build schedule window context for Gemini (today + selectedDate + next 5 days)
  const geminiContextDays = useMemo(() => {
    const dateSet = new Set<string>([todayKey, selectedDate]);
    for (let i = -1; i <= 5; i++) {
      dateSet.add(addDays(todayKey, i));
      dateSet.add(addDays(selectedDate, i));
    }
    return Array.from(dateSet)
      .sort()
      .map((date) => ({
        date,
        tasks: getMergedTasksForDate(date, data.customTasks, data.deletedTasks).map((t) => ({
          id: t.id,
          subject: t.subject,
          label: t.label,
          title: t.title,
          completed: Boolean(data.completedTasks[t.id]),
        })),
      }));
  }, [todayKey, selectedDate, data.customTasks, data.deletedTasks, data.completedTasks]);

  const geminiBacklogTasks = useMemo(() => {
    const pastDates = Array.from(
      new Set([
        ...SCHEDULE.filter((d) => d.date < todayKey).map((d) => d.date),
        ...Object.keys(data.customTasks).filter((d) => d < todayKey),
      ])
    ).sort();
    const list: Array<{ date: string; task: ScheduleTask }> = [];
    for (const date of pastDates) {
      for (const task of getMergedTasksForDate(date, data.customTasks, data.deletedTasks)) {
        if (!data.completedTasks[task.id] && !task.isExam) {
          list.push({ date, task });
        }
      }
    }
    return list;
  }, [todayKey, data.customTasks, data.deletedTasks, data.completedTasks]);

  async function handleSignIn() {
    if (!auth || !googleProvider) return;
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  }

  async function handleSignOut() {
    if (!auth) return;
    await signOut(auth);
    setData(loadLocalStudyData() ?? emptyStudyData());
  }

  const syncLabel =
    !isOnline && isFirebaseConfigured && user
      ? 'Offline, will sync'
      : syncStatus === 'saving'
        ? 'Saving…'
        : syncStatus === 'saved'
          ? 'Saved'
          : syncStatus === 'offline'
            ? 'Offline, will sync'
            : syncStatus === 'error'
              ? 'Sync error'
              : 'Saved locally';

  const effectiveDot = !isOnline && isFirebaseConfigured && user ? 'offline' : syncStatus;

  return (
    <div className="app-shell">
      <div className="aurora-bg" aria-hidden="true" />

      {/* Top live clock + date + sync status bar */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="clock-block">
            <span className="live-clock">{formatClock(now)}</span>
            <span className="live-date">{formatHeaderDate(now)}</span>
          </div>

          <div className="top-actions">
            <button
              type="button"
              className="sync-pill"
              onClick={() => setSettingsOpen(true)}
              aria-label={`Sync status: ${syncLabel}. Open settings.`}
            >
              <span className={`sync-dot ${effectiveDot}`} aria-hidden="true" />
              <span>{syncLabel}</span>
            </button>

            <button
              type="button"
              className="icon-circle-btn"
              aria-label="Open settings and account"
              onClick={() => setSettingsOpen(true)}
            >
              {user?.photoURL ? (
                <img src={user.photoURL} alt="" className="avatar-img" />
              ) : (
                <Settings size={19} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main screen content */}
      <main className="main-content">
        {activeTab === 'today' && (
          <TodayTab
            todayKey={todayKey}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            completedTasks={data.completedTasks}
            customTasks={data.customTasks}
            deletedTasks={data.deletedTasks}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onOpenAiAssistant={() => setAiOpen(true)}
          />
        )}

        {activeTab === 'papers' && (
          <PapersTab
            todayKey={todayKey}
            papers={data.papers}
            activeTimer={data.activeTimer}
            finishDraft={data.paperFinishDraft}
            onUpdateTimer={handleUpdateTimer}
            onUpdateFinishDraft={handleUpdateFinishDraft}
            onSavePaper={handleSavePaper}
            onDeletePaper={handleDeletePaper}
          />
        )}

        {activeTab === 'mistakes' && (
          <MistakesTab
            todayKey={todayKey}
            mistakes={data.mistakes}
            draft={data.mistakeDraft}
            onUpdateDraft={handleUpdateMistakeDraft}
            onSaveMistake={handleSaveMistake}
            onDeleteMistake={handleDeleteMistake}
          />
        )}
      </main>

      {/* Floating glass bottom tab bar */}
      <nav className="floating-tabbar-wrap" aria-label="Main navigation">
        <div className="floating-tabbar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'today'}
            className={`tab-btn${activeTab === 'today' ? ' active' : ''}`}
            onClick={() => setActiveTab('today')}
          >
            <CalendarCheck2 size={20} />
            <span>Today</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'papers'}
            className={`tab-btn${activeTab === 'papers' ? ' active' : ''}`}
            onClick={() => setActiveTab('papers')}
          >
            <Timer size={20} />
            <span>Papers</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'mistakes'}
            className={`tab-btn${activeTab === 'mistakes' ? ' active' : ''}`}
            onClick={() => setActiveTab('mistakes')}
          >
            <BookOpenCheck size={20} />
            <span>Mistakes</span>
          </button>
        </div>
      </nav>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onChangeTheme={setTheme}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authError={authError}
        geminiApiKey={geminiApiKey}
        onSaveGeminiApiKey={handleSaveGeminiKey}
      />

      <GeminiAssistantDialog
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        apiKey={geminiApiKey}
        onOpenSettings={() => setSettingsOpen(true)}
        todayKey={todayKey}
        selectedDate={selectedDate}
        contextDays={geminiContextDays}
        backlogTasks={geminiBacklogTasks}
        onApplyActions={handleApplyGeminiActions}
      />
    </div>
  );
}

export default App;
