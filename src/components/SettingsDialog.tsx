import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, LogOut, Monitor, Moon, Sparkles, Sun, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ThemePreference } from '../types';
import { isFirebaseConfigured } from '../lib/firebase';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  theme: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authError: string;
  geminiApiKey: string;
  onSaveGeminiApiKey: (key: string) => void;
}

export function SettingsDialog({
  open,
  onClose,
  theme,
  onChangeTheme,
  user,
  onSignIn,
  onSignOut,
  authError,
  geminiApiKey,
  onSaveGeminiApiKey,
}: SettingsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [keySavedMsg, setKeySavedMsg] = useState('');

  useEffect(() => {
    setKeyInput(geminiApiKey);
  }, [geminiApiKey, open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setKeySavedMsg('');
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => { pressedOutside = outside(e); };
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

  function handleSaveKey(e: React.FormEvent) {
    e.preventDefault();
    onSaveGeminiApiKey(keyInput);
    setKeySavedMsg(keyInput.trim() ? 'Saved locally on this device.' : 'Gemini API key cleared.');
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="settings-title"
      onClose={() => onClose()}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <h1 id="settings-title" className="dialog-title" style={{ margin: 0 }}>
          Settings & Sync
        </h1>
        <button type="button" className="icon-circle-btn" onClick={onClose} aria-label="Close settings">
          <X size={18} />
        </button>
      </div>

      {/* Appearance */}
      <div style={{ marginBottom: 16 }}>
        <div className="field-label" style={{ marginBottom: 8 }}>Appearance</div>
        <div className="segmented-control" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`segment-btn${theme === 'system' ? ' active' : ''}`}
            style={{ fontSize: '0.84rem', minBlockSize: 44 }}
            onClick={() => onChangeTheme('system')}
          >
            <Monitor size={15} /> System
          </button>
          <button
            type="button"
            className={`segment-btn${theme === 'light' ? ' active' : ''}`}
            style={{ fontSize: '0.84rem', minBlockSize: 44 }}
            onClick={() => onChangeTheme('light')}
          >
            <Sun size={15} /> Light
          </button>
          <button
            type="button"
            className={`segment-btn${theme === 'dark' ? ' active' : ''}`}
            style={{ fontSize: '0.84rem', minBlockSize: 44 }}
            onClick={() => onChangeTheme('dark')}
          >
            <Moon size={15} /> Dark
          </button>
        </div>
      </div>

      {/* Gemini AI Assistant Key */}
      <div className="glass-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
        <div className="field-label" style={{ paddingLeft: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={14} color="#8b7cf6" /> Gemini AI Assistant
        </div>
        <p className="backlog-date-chip" style={{ margin: 0, lineHeight: 1.4 }}>
          Stored only in this browser&apos;s local storage (never pushed to GitHub or Firestore). Get a free key at{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" style={{ color: 'inherit', fontWeight: 700 }}>
            Google AI Studio
          </a>.
        </p>
        <form onSubmit={handleSaveKey} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type={showKey ? 'text' : 'password'}
              className="glass-input"
              placeholder="Paste AIza... Gemini API key"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                setKeySavedMsg('');
              }}
              aria-label="Gemini API key"
              autoComplete="off"
            />
            <button
              type="button"
              className="icon-circle-btn"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              style={{ flexShrink: 0 }}
            >
              {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="pill-btn primary" style={{ flex: 1 }}>
              Save Key
            </button>
            {geminiApiKey && (
              <button
                type="button"
                className="pill-btn danger"
                onClick={() => {
                  setKeyInput('');
                  onSaveGeminiApiKey('');
                  setKeySavedMsg('Gemini API key cleared.');
                }}
              >
                Clear
              </button>
            )}
          </div>
          {keySavedMsg && (
            <span className="backlog-date-chip" style={{ color: '#10b981', fontWeight: 700 }}>
              {keySavedMsg}
            </span>
          )}
        </form>
      </div>

      {/* Account / Cloud Sync */}
      <div className="glass-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="field-label" style={{ paddingLeft: 0 }}>Cloud Sync (Firebase)</div>

        {!isFirebaseConfigured ? (
          <p className="dialog-text" style={{ margin: 0 }}>
            Running in <strong>local offline mode</strong> on this device. Your progress, timer, and drafts still survive refreshes. To sync across iPhone & iPad, add your Firebase Spark config to <code>.env.local</code> and redeploy.
          </p>
        ) : user ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {user.photoURL && (
                <img src={user.photoURL} alt="" className="avatar-img" style={{ width: 40, height: 40 }} />
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{user.displayName || 'Signed in'}</div>
                <div className="backlog-date-chip" style={{ overflowWrap: 'anywhere' }}>{user.email}</div>
              </div>
            </div>
            <button type="button" className="pill-btn danger" onClick={onSignOut}>
              <LogOut size={16} /> Sign out
            </button>
          </>
        ) : (
          <>
            <p className="dialog-text" style={{ margin: 0 }}>
              Sign in with Google to sync your tasks, mock papers, running timer, and mistakes across all your devices.
            </p>
            <button type="button" className="pill-btn primary" onClick={onSignIn}>
              Sign in with Google
            </button>
          </>
        )}

        {authError && (
          <p style={{ margin: 0, color: 'var(--danger-fg)', fontSize: '0.82rem', fontWeight: 600 }}>
            {authError}
          </p>
        )}
      </div>

      <p className="backlog-date-chip" style={{ marginTop: 14, textAlign: 'center' }}>
        On iPhone/iPad Safari: tap Share → Add to Home Screen for full-screen app mode.
      </p>
      <p className="backlog-date-chip" style={{ marginTop: 6, textAlign: 'center', fontWeight: 700, opacity: 0.85 }}>
        Version v1.9.0 · Cache cbse-tracker-v9
      </p>
    </dialog>
  );
}
