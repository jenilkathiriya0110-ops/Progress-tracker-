import { EXAMS, SCHEDULE_END, SCHEDULE_START } from '../data/schedule';
import type { GeminiPlanResponse, GeminiTaskAction, ScheduleTask, TaskSubject } from '../types';

export interface ScheduleContextDay {
  date: string;
  tasks: Array<{
    id: string;
    subject: TaskSubject;
    label: string;
    title: string;
    completed: boolean;
  }>;
}

const VALID_SUBJECTS: TaskSubject[] = [
  'Physics',
  'Chemistry',
  'Maths',
  'IP',
  'English',
  'General',
  'Exam',
];

function sanitizeSubject(raw: unknown): TaskSubject {
  if (typeof raw === 'string' && VALID_SUBJECTS.includes(raw as TaskSubject)) {
    return raw as TaskSubject;
  }
  return 'General';
}

function isDateKey(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export async function planScheduleChangesWithGemini(params: {
  apiKey: string;
  prompt: string;
  todayKey: string;
  selectedDate: string;
  contextDays: ScheduleContextDay[];
  backlogTasks: Array<{ date: string; task: ScheduleTask }>;
}): Promise<GeminiPlanResponse> {
  const { apiKey, prompt, todayKey, selectedDate, contextDays, backlogTasks } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Add your Gemini API key in Settings first.');
  }

  const systemInstruction = `You are a helpful CBSE Class 12 Board Exam schedule assistant.
The student's exam schedule runs from ${SCHEDULE_START} to ${SCHEDULE_END}.
Official board exams: ${EXAMS.map((e) => `${e.name} (${e.date})`).join(', ')}.
Today's date is ${todayKey}. Currently viewed date is ${selectedDate}.

Your job is to convert the student's natural-language request into exact, minimal task changes:
- "add": add a new task on a specific YYYY-MM-DD date.
- "delete": remove an existing task by its EXACT taskId from the provided schedule context.
- "move": move an existing task (EXACT taskId) from fromDate to toDate (YYYY-MM-DD) with its subject, label, and title.

Rules:
- NEVER invent a taskId for delete or move; only use IDs present in the context below.
- Never delete an official board exam task (subject "Exam") unless explicitly told to.
- Use concise, clear CBSE Class 12 task titles.
- Respond strictly as JSON matching the schema with "reply" and "actions".
- If the request is ambiguous or just a question, return actions: [] and explain briefly in "reply".`;

  const userPayload = {
    request: prompt.trim(),
    todayDate: todayKey,
    viewingDate: selectedDate,
    scheduleWindow: contextDays,
    backlogCount: backlogTasks.length,
    backlogSample: backlogTasks.slice(0, 12).map(({ date, task }) => ({
      date,
      id: task.id,
      subject: task.subject,
      label: task.label,
      title: task.title,
    })),
  };

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      reply: { type: 'STRING' },
      actions: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            type: { type: 'STRING', enum: ['add', 'delete', 'move'] },
            taskId: { type: 'STRING' },
            date: { type: 'STRING' },
            fromDate: { type: 'STRING' },
            toDate: { type: 'STRING' },
            subject: { type: 'STRING', enum: VALID_SUBJECTS },
            label: { type: 'STRING' },
            title: { type: 'STRING' },
          },
          required: ['type'],
        },
      },
    },
    required: ['reply', 'actions'],
  };

  const MODEL_CANDIDATES = [
    'gemini-flash-latest',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite',
  ];

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: JSON.stringify(userPayload) }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema,
    },
  });

  const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

  let res: Response | null = null;
  let lastErrText = '';
  for (const model of MODEL_CANDIDATES) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      trimmedKey
    )}`;
    try {
      const attempt = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      });
      if (attempt.ok) {
        res = attempt;
        break;
      }
      lastErrText = await attempt.text().catch(() => '');
      res = attempt;
      if (!RETRYABLE_STATUSES.has(attempt.status)) {
        break;
      }
    } catch (err) {
      lastErrText = err instanceof Error ? err.message : 'Network error';
    }
  }

  if (!res || !res.ok) {
    const status = res?.status ?? 0;
    if (status === 400 || status === 401 || status === 403) {
      throw new Error('Gemini API key was rejected. Check your key in Settings.');
    }
    if (status === 429) {
      throw new Error('Gemini API rate limit hit. Wait a minute and try again.');
    }
    if (status === 503 || status === 504 || status === 500 || status === 502) {
      throw new Error('Gemini is temporarily busy across all fallback models. Please try again in a few seconds.');
    }
    throw new Error(`Gemini request failed (${status}). ${lastErrText.slice(0, 120)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response. Try rephrasing your request.');
  }

  let parsed: { reply?: unknown; actions?: unknown };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Could not parse Gemini response. Please try again.');
  }

  const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];
  const actions: GeminiTaskAction[] = [];

  for (const item of rawActions) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    if (a.type === 'add' && isDateKey(a.date) && typeof a.title === 'string' && a.title.trim()) {
      const subject = sanitizeSubject(a.subject);
      actions.push({
        type: 'add',
        date: a.date,
        subject,
        label: typeof a.label === 'string' && a.label.trim() ? a.label.trim() : subject,
        title: a.title.trim(),
      });
    } else if (
      a.type === 'delete' &&
      typeof a.taskId === 'string' &&
      a.taskId.trim() &&
      isDateKey(a.date)
    ) {
      actions.push({
        type: 'delete',
        taskId: a.taskId.trim(),
        date: a.date,
        title: typeof a.title === 'string' ? a.title.trim() : a.taskId.trim(),
      });
    } else if (
      a.type === 'move' &&
      typeof a.taskId === 'string' &&
      a.taskId.trim() &&
      isDateKey(a.fromDate) &&
      isDateKey(a.toDate) &&
      typeof a.title === 'string' &&
      a.title.trim()
    ) {
      const subject = sanitizeSubject(a.subject);
      actions.push({
        type: 'move',
        taskId: a.taskId.trim(),
        fromDate: a.fromDate,
        toDate: a.toDate,
        subject,
        label: typeof a.label === 'string' && a.label.trim() ? a.label.trim() : subject,
        title: a.title.trim(),
      });
    }
  }

  return {
    reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : 'Here are the suggested changes.',
    actions,
  };
}
