import { useEffect, useRef } from 'react';
import { LogOut, Monitor, Moon, Sun, X } from 'lucide-react';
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
}: SettingsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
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
      <div style={{ marginBottom: 18 }}>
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
    </dialog>
  );
}
