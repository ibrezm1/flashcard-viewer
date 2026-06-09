import { X, Sun, Moon, Volume2, VolumeX, RotateCcw, ShieldAlert } from 'lucide-react';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  onResetProgress: () => void;
  currentDeckName?: string;
}

export function Settings({
  isOpen,
  onClose,
  theme,
  setTheme,
  soundEnabled,
  setSoundEnabled,
  onResetProgress,
  currentDeckName
}: SettingsProps) {
  if (!isOpen) return null;

  return (
    <div 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)'
      }}
      onClick={onClose}
    >
      <div 
        className="glass-panel animate-scale-in"
        style={{
          width: '100%',
          maxWidth: '450px',
          padding: '28px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
          backgroundColor: theme === 'dark' ? 'rgba(17, 24, 39, 0.9)' : 'rgba(255, 255, 255, 0.95)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Study Settings</h2>
          <button 
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
              padding: '6px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.05)',
              transition: 'var(--transition-all)'
            }}
            onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.1)'}
            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.05)'}
          >
            <X size={20} />
          </button>
        </div>

        {/* Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Theme Option */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Color Theme</span>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setTheme('dark')}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '12px',
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: theme === 'dark' ? 'var(--accent-primary)' : 'var(--panel-border)',
                  backgroundColor: theme === 'dark' ? 'var(--accent-glow)' : 'transparent',
                  color: theme === 'dark' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'var(--transition-all)'
                }}
              >
                <Moon size={18} />
                <span>Deep Dark</span>
              </button>
              <button
                onClick={() => setTheme('light')}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '12px',
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: theme === 'light' ? 'var(--accent-primary)' : 'var(--panel-border)',
                  backgroundColor: theme === 'light' ? 'var(--accent-glow)' : 'transparent',
                  color: theme === 'light' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'var(--transition-all)'
                }}
              >
                <Sun size={18} />
                <span>Light Glass</span>
              </button>
            </div>
          </div>

          {/* Sound Toggle Option */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>Sound Effects</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Play audio feedback on flips and SRS ratings</span>
            </div>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                border: '1px solid var(--panel-border)',
                backgroundColor: soundEnabled ? 'var(--accent-glow)' : 'transparent',
                borderColor: soundEnabled ? 'var(--accent-primary)' : 'var(--panel-border)',
                color: soundEnabled ? 'var(--accent-primary)' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'var(--transition-all)'
              }}
            >
              {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
          </div>

          {/* Reset Stats Option */}
          {currentDeckName && (
            <div 
              style={{ 
                marginTop: '12px',
                paddingTop: '20px',
                borderTop: '1px solid var(--panel-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px' 
              }}
            >
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <ShieldAlert size={18} style={{ color: 'var(--srs-again)', marginTop: '2px', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>Danger Zone</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Resetting deletes all spacing scheduling logs for <strong>{currentDeckName}</strong>. This cannot be undone.
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  if (confirm(`Are you absolutely sure you want to reset all spacing progress for "${currentDeckName}"?`)) {
                    onResetProgress();
                    onClose();
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '12px',
                  borderRadius: '12px',
                  border: '1px solid var(--srs-again)',
                  backgroundColor: 'transparent',
                  color: 'var(--srs-again)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'var(--transition-all)'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <RotateCcw size={16} />
                <span>Reset Study Progress</span>
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
