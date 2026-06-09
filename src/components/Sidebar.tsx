import { useRef, useState } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import { BookOpen, UploadCloud, Loader2, Trash2, Layers } from 'lucide-react';
import type { AnkiDeck } from '../utils/ankiParser';
import { getCardSrsStats } from '../utils/storage';

interface SidebarProps {
  decks: Record<number, AnkiDeck>;
  selectedDeckId: number | null;
  onSelectDeck: (deckId: number) => void;
  onUploadApkg: (file: File) => Promise<void>;
  onDeleteCustomDeck: (deckId: number) => void;
  customDeckIds: number[];
  isParsing: boolean;
}

export function Sidebar({
  decks,
  selectedDeckId,
  onSelectDeck,
  onUploadApkg,
  onDeleteCustomDeck,
  customDeckIds,
  isParsing
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.apkg')) {
        await onUploadApkg(file);
      } else {
        alert('Please upload a valid Anki package (.apkg) file.');
      }
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.apkg')) {
        await onUploadApkg(file);
      } else {
        alert('Please upload a valid Anki package (.apkg) file.');
      }
    }
  };

  // Helper to compute deck counts (due, new, learning)
  const getDeckCardCounts = (deck: AnkiDeck) => {
    let dueCount = 0;
    let newCount = 0;
    let learningCount = 0;
    const now = Date.now();

    deck.cards.forEach(card => {
      const stats = getCardSrsStats(card.id);
      
      if (!stats) {
        newCount++;
      } else if (stats.due <= now) {
        dueCount++;
      } else {
        learningCount++;
      }
    });

    return { dueCount, newCount, learningCount };
  };

  return (
    <div 
      className="glass-panel"
      style={{
        width: '320px',
        height: 'calc(100vh - 40px)',
        margin: '20px 0 20px 20px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        borderRight: '1px solid var(--panel-border)',
        flexShrink: 0
      }}
    >
      {/* Brand Header */}
      <div 
        style={{
          padding: '24px',
          borderBottom: '1px solid var(--panel-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}
      >
        <div 
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px var(--accent-glow)',
            color: '#ffffff'
          }}
        >
          <Layers size={22} />
        </div>
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.5px', margin: 0 }}>
            Anki<span style={{ color: 'var(--accent-primary)' }}>Flow</span>
          </h1>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            Spaced Repetition Viewer
          </span>
        </div>
      </div>

      {/* Decks Scroll Area */}
      <div 
        style={{
          flexGrow: 1,
          overflowY: 'auto',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ 
          fontSize: '0.75rem', 
          fontWeight: 700, 
          textTransform: 'uppercase', 
          letterSpacing: '1px', 
          color: 'var(--text-muted)',
          paddingLeft: '8px',
          marginBottom: '4px'
        }}>
          Study Decks
        </div>

        {Object.values(decks).length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            No decks loaded yet. Drag in an .apkg file to start!
          </div>
        ) : (
          Object.values(decks).map(deck => {
            const isSelected = selectedDeckId === deck.id;
            const isCustom = customDeckIds.includes(deck.id);
            const { dueCount, newCount, learningCount } = getDeckCardCounts(deck);

            return (
              <div
                key={deck.id}
                onClick={() => onSelectDeck(deck.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  backgroundColor: isSelected ? 'var(--accent-glow)' : 'transparent',
                  border: '1px solid',
                  borderColor: isSelected ? 'var(--accent-primary)' : 'transparent',
                  color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  transition: 'var(--transition-all)'
                }}
                onMouseOver={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)';
                    e.currentTarget.style.borderColor = 'var(--panel-border)';
                  }
                }}
                onMouseOut={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.borderColor = 'transparent';
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden', flexGrow: 1 }}>
                  <BookOpen size={18} style={{ color: isSelected ? 'var(--accent-primary)' : 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <span style={{ 
                      fontSize: '0.9rem', 
                      fontWeight: isSelected ? 600 : 500, 
                      whiteSpace: 'nowrap', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis' 
                    }}>
                      {deck.name}
                    </span>
                    
                    {/* Badge Counts */}
                    <div style={{ display: 'flex', gap: '8px', fontSize: '0.75rem', marginTop: '2px' }}>
                      {dueCount > 0 && <span style={{ color: 'var(--srs-good)', fontWeight: 600 }}>{dueCount} due</span>}
                      {newCount > 0 && <span style={{ color: 'var(--text-muted)' }}>{newCount} new</span>}
                      {learningCount > 0 && <span style={{ color: 'var(--srs-hard)' }}>{learningCount} lrn</span>}
                      {dueCount === 0 && newCount === 0 && learningCount === 0 && (
                        <span style={{ color: 'var(--srs-easy)', fontWeight: 600 }}>Completed</span>
                      )}
                    </div>
                  </div>
                </div>

                {isCustom && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Remove custom deck "${deck.name}"?`)) {
                        onDeleteCustomDeck(deck.id);
                      }
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: '4px',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'var(--transition-all)'
                    }}
                    onMouseOver={(e) => {
                      e.stopPropagation();
                      e.currentTarget.style.color = 'var(--srs-again)';
                      e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.color = 'var(--text-muted)';
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Import / Drag Zone Footer */}
      <div 
        style={{
          padding: '16px',
          borderTop: '1px solid var(--panel-border)',
          backgroundColor: 'rgba(0, 0, 0, 0.05)'
        }}
      >
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: '2px dashed',
            borderColor: isDragging ? 'var(--accent-primary)' : 'var(--panel-border)',
            borderRadius: '12px',
            padding: '20px 10px',
            textAlign: 'center',
            cursor: 'pointer',
            backgroundColor: isDragging ? 'var(--accent-glow)' : 'transparent',
            transition: 'var(--transition-all)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px'
          }}
          onMouseOver={(e) => {
            if (!isDragging) {
              e.currentTarget.style.borderColor = 'var(--accent-primary)';
              e.currentTarget.style.backgroundColor = 'rgba(139, 92, 246, 0.02)';
            }
          }}
          onMouseOut={(e) => {
            if (!isDragging) {
              e.currentTarget.style.borderColor = 'var(--panel-border)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".apkg" 
            style={{ display: 'none' }} 
          />
          
          {isParsing ? (
            <>
              <Loader2 className="animate-spin" size={24} style={{ color: 'var(--accent-primary)' }} />
              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Importing Decks...</span>
            </>
          ) : (
            <>
              <UploadCloud size={24} style={{ color: 'var(--text-muted)' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Import .apkg file</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Drag & drop or browse</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
