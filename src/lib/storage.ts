import type { UserStudyData } from '../types';

const STORAGE_KEY = 'cbse_study_tracker_data_v1';
const GEMINI_KEY_STORAGE = 'cbse_study_tracker_gemini_key_v1';

export function emptyStudyData(): UserStudyData {
  return {
    completedTasks: {},
    customTasks: {},
    deletedTasks: {},
    papers: [],
    mistakes: [],
    activeTimer: null,
    paperFinishDraft: null,
    mistakeDraft: null,
    updatedAt: Date.now(),
  };
}

export function loadLocalStudyData(): UserStudyData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStudyData();
    const parsed = JSON.parse(raw) as Partial<UserStudyData>;
    return {
      completedTasks: parsed.completedTasks && typeof parsed.completedTasks === 'object' ? parsed.completedTasks : {},
      customTasks: parsed.customTasks && typeof parsed.customTasks === 'object' ? parsed.customTasks : {},
      deletedTasks: parsed.deletedTasks && typeof parsed.deletedTasks === 'object' ? parsed.deletedTasks : {},
      papers: Array.isArray(parsed.papers) ? parsed.papers : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      activeTimer: parsed.activeTimer ?? null,
      paperFinishDraft: parsed.paperFinishDraft ?? null,
      mistakeDraft: parsed.mistakeDraft ?? null,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return emptyStudyData();
  }
}

export function saveLocalStudyData(data: UserStudyData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function loadGeminiApiKey(): string {
  try {
    const stored = localStorage.getItem(GEMINI_KEY_STORAGE)?.trim();
    if (stored) return stored;
  } catch {
    // ignore
  }
  return import.meta.env.VITE_GEMINI_API_KEY?.trim() || '';
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // ignore
  }
}
