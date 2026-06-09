import { useState, useEffect, useRef, useMemo } from 'react';
import { ArrowLeft, ArrowRight, RotateCw, Volume2, VolumeX, Home } from 'lucide-react';
import { renderTemplate, replaceMediaUrls } from '../utils/ankiParser';
import type { AnkiCard } from '../utils/ankiParser';
import { getSrsOptions } from '../utils/srs';
import type { SrsOption } from '../utils/srs';
import { getCardSrsStats } from '../utils/storage';
import { playSfx } from '../utils/sound';

interface FlashcardProps {
  card: AnkiCard;
  mediaUrls: Record<string, string>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  onAnswer: (rating: number, nextStats: any) => void;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
  currentIndex: number;
  totalCount: number;
  studyMode: 'srs' | 'browse';
}

/**
 * Isolated Shadow DOM component for scoping the deck's specific CSS and HTML templates
 */
function ShadowContent({ css, html }: { css: string; html: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    
    // Clear old shadow nodes
    containerRef.current.innerHTML = '';
    
    // Create shadow root
    const shadow = containerRef.current.attachShadow({ mode: 'open' });
    
    // Add deck styling
    const styleEl = document.createElement('style');
    styleEl.textContent = css;
    shadow.appendChild(styleEl);
    
    // Add card HTML
    const contentEl = document.createElement('div');
    contentEl.className = 'card-content-wrapper';
    contentEl.innerHTML = html;
    shadow.appendChild(contentEl);
  }, [css, html]);

  return <div ref={containerRef} style={{ width: '100%', flexGrow: 1, display: 'flex', flexDirection: 'column' }} />;
}

export function Flashcard({
  card,
  mediaUrls,
  soundEnabled,
  setSoundEnabled,
  onAnswer,
  onPrev,
  onNext,
  onExit,
  currentIndex,
  totalCount,
  studyMode
}: FlashcardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  // Recompute SRS choices when card stats change
  const srsOptions = useMemo(() => {
    const stats = getCardSrsStats(card.id) || {
      factor: card.factor > 0 ? card.factor / 1000 : 2.5,
      ivl: card.ivl > 0 ? card.ivl : 0,
      reps: card.reps > 0 ? card.reps : 0,
      due: Date.now()
    };
    return getSrsOptions(stats);
  }, [card]);

  // Generate Front & Back HTML
  const frontHtml = useMemo(() => {
    const raw = renderTemplate(card.questionTemplate, card.fields);
    return replaceMediaUrls(raw, mediaUrls);
  }, [card, mediaUrls]);

  const backHtml = useMemo(() => {
    const raw = renderTemplate(card.answerTemplate, card.fields, frontHtml);
    return replaceMediaUrls(raw, mediaUrls);
  }, [card, mediaUrls, frontHtml]);

  // Reset card state when loading a new card
  useEffect(() => {
    setIsFlipped(false);
  }, [card.id]);

  // Audio trigger helper
  const handleFlip = () => {
    setIsFlipped(prev => {
      const next = !prev;
      if (soundEnabled) playSfx('flip');
      return next;
    });
  };

  const handleRating = (option: SrsOption) => {
    if (soundEnabled) {
      if (option.rating === 0) {
        playSfx('again');
      } else {
        playSfx('success');
      }
    }
    onAnswer(option.rating, option.nextStats);
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape -> Exit
      if (e.key === 'Escape') {
        onExit();
        return;
      }
      
      // Space / Enter -> Flip card
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleFlip();
        return;
      }

      // Arrow Left -> Previous
      if (e.key === 'ArrowLeft') {
        onPrev();
        return;
      }

      // Arrow Right -> Next
      if (e.key === 'ArrowRight') {
        onNext();
        return;
      }

      // SRS scoring (1, 2, 3, 4) if flipped and in SRS mode
      if (isFlipped && studyMode === 'srs') {
        if (e.key === '1') handleRating(srsOptions[0]);
        if (e.key === '2') handleRating(srsOptions[1]);
        if (e.key === '3') handleRating(srsOptions[2]);
        if (e.key === '4') handleRating(srsOptions[3]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, studyMode, srsOptions, soundEnabled]);

  return (
    <div 
      className="animate-fade-in"
      style={{
        flexGrow: 1,
        padding: '30px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '100vh',
        gap: '20px',
        overflowY: 'auto'
      }}
    >
      {/* Top Navbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: '800px', alignItems: 'center' }}>
        <button
          onClick={onExit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '10px',
            border: '1px solid var(--panel-border)',
            background: 'var(--panel-bg)',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            fontWeight: 600,
            transition: 'var(--transition-all)'
          }}
          onMouseOver={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <Home size={16} />
          <span>Dashboard</span>
        </button>

        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)' }}>
          {studyMode === 'srs' ? 'Spaced Repetition' : 'Browsing Deck'} • Card {currentIndex + 1} of {totalCount}
        </div>

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          style={{
            padding: '8px',
            borderRadius: '10px',
            border: '1px solid var(--panel-border)',
            background: 'var(--panel-bg)',
            color: soundEnabled ? 'var(--accent-primary)' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'var(--transition-all)'
          }}
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>

      {/* 3D Card Interactive Perspective */}
      <div 
        className="card-perspective"
        onClick={handleFlip}
      >
        <div className={`card-inner ${isFlipped ? 'is-flipped' : ''}`}>
          
          {/* FRONT FACE */}
          <div className="card-face card-face-front">
            <div style={{ alignSelf: 'flex-start', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '10px' }}>
              Front Side (Question)
            </div>
            <ShadowContent css={card.css} html={frontHtml} />
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 500, marginTop: 'auto' }}>
              <RotateCw size={14} className="animate-pulse" />
              <span>Click card or press Space to Flip</span>
            </div>
          </div>

          {/* BACK FACE */}
          <div className="card-face card-face-back">
            <div style={{ alignSelf: 'flex-start', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '10px' }}>
              Back Side (Answer)
            </div>
            <ShadowContent css={card.css} html={backHtml} />
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 500, marginTop: 'auto' }}>
              <RotateCw size={14} />
              <span>Click card to see Front again</span>
            </div>
          </div>

        </div>
      </div>

      {/* Control Buttons (Rating & Navigation) */}
      <div style={{ width: '100%', maxWidth: '800px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        {/* Navigation Buttons Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
          <button
            onClick={onPrev}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px 18px',
              borderRadius: '12px',
              border: '1px solid var(--panel-border)',
              background: 'var(--panel-bg)',
              color: 'var(--text-primary)',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'var(--transition-all)'
            }}
            onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--accent-primary)'}
            onMouseOut={(e) => e.currentTarget.style.borderColor = 'var(--panel-border)'}
          >
            <ArrowLeft size={18} />
            <span>Previous Card</span>
          </button>

          {!isFlipped && (
            <button
              onClick={handleFlip}
              style={{
                flex: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px 18px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
                color: '#ffffff',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 4px 12px var(--accent-glow)',
                transition: 'var(--transition-all)'
              }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <RotateCw size={18} />
              <span>Reveal Answer</span>
            </button>
          )}

          <button
            onClick={onNext}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px 18px',
              borderRadius: '12px',
              border: '1px solid var(--panel-border)',
              background: 'var(--panel-bg)',
              color: 'var(--text-primary)',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'var(--transition-all)'
            }}
            onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--accent-primary)'}
            onMouseOut={(e) => e.currentTarget.style.borderColor = 'var(--panel-border)'}
          >
            <span>Next Card</span>
            <ArrowRight size={18} />
          </button>
        </div>

        {/* SRS Rating Actions (Visible only when Flipped & in SRS Mode) */}
        {isFlipped && studyMode === 'srs' && (
          <div 
            className="glass-panel animate-scale-in"
            style={{
              display: 'flex',
              padding: '14px',
              gap: '12px',
              borderRadius: '16px',
              backgroundColor: 'rgba(0, 0, 0, 0.2)'
            }}
            onClick={(e) => e.stopPropagation()} // Prevent reflipping the card
          >
            {srsOptions.map((opt) => {
              // Map buttons colors
              const colorsMap = [
                { color: 'var(--srs-again)', label: 'Again', desc: 'Repeat', shortcut: '1' },
                { color: 'var(--srs-hard)', label: 'Hard', desc: 'Soon', shortcut: '2' },
                { color: 'var(--srs-good)', label: 'Good', desc: 'Later', shortcut: '3' },
                { color: 'var(--srs-easy)', label: 'Easy', desc: 'Save', shortcut: '4' }
              ];
              const c = colorsMap[opt.rating];

              return (
                <button
                  key={opt.rating}
                  onClick={() => handleRating(opt)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '10px 6px',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    transition: 'var(--transition-all)'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = c.color;
                    e.currentTarget.style.color = '#ffffff';
                    e.currentTarget.style.borderColor = c.color;
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                  }}
                >
                  <span style={{ fontSize: '0.7rem', opacity: 0.6 }}>[{c.shortcut}]</span>
                  <span style={{ fontSize: '1rem', fontWeight: 700 }}>{c.label}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, opacity: 0.9 }}>{opt.intervalLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
