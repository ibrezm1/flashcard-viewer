import { useState, useMemo } from 'react';
import { Play, Eye, Search, Settings, Tag, Filter, BookOpen } from 'lucide-react';
import type { AnkiDeck, AnkiCard } from '../utils/ankiParser';
import { getCardSrsStats } from '../utils/storage';

interface DashboardProps {
  deck: AnkiDeck;
  onStartStudy: (mode: 'srs' | 'browse', startCardId?: number) => void;
  onOpenSettings: () => void;
}

export function Dashboard({ deck, onStartStudy, onOpenSettings }: DashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');

  // 1. Calculate SRS metrics
  const stats = useMemo(() => {
    let due = 0;
    let learning = 0;
    let newCards = 0;
    const now = Date.now();

    deck.cards.forEach(card => {
      const cardStats = getCardSrsStats(card.id);
      if (!cardStats) {
        newCards++;
      } else if (cardStats.due <= now) {
        due++;
      } else {
        learning++;
      }
    });

    return {
      due,
      learning,
      newCards,
      total: deck.cards.length
    };
  }, [deck]);

  // 2. Filter cards based on search query and tag selection
  const filteredCards = useMemo(() => {
    return deck.cards.filter(card => {
      // Filter by tag
      if (selectedTag !== 'all' && !card.tags.includes(selectedTag)) {
        return false;
      }
      
      // Filter by search text
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        // Extract plain text from fields for searching
        const fieldsText = Object.values(card.fields)
          .map(v => v.replace(/<[^>]*>/g, '').toLowerCase()) // strip HTML
          .join(' ');
        const tagsText = card.tags.join(' ').toLowerCase();
        
        return fieldsText.includes(query) || tagsText.includes(query);
      }
      
      return true;
    });
  }, [deck, searchQuery, selectedTag]);

  // Helper to determine status of a card
  const getCardStatus = (card: AnkiCard) => {
    const cardStats = getCardSrsStats(card.id);
    const now = Date.now();
    if (!cardStats) return { label: 'New', color: 'var(--accent-secondary)' };
    if (cardStats.due <= now) return { label: 'Due', color: 'var(--srs-easy)' };
    return { label: 'Learning', color: 'var(--srs-hard)' };
  };

  return (
    <div 
      className="animate-fade-in"
      style={{
        flexGrow: 1,
        padding: '30px',
        display: 'flex',
        flexDirection: 'column',
        gap: '28px',
        height: '100vh',
        overflowY: 'auto'
      }}
    >
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <span style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', fontWeight: 700 }}>
            Active Deck
          </span>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>{deck.name}</h2>
        </div>
        <button
          onClick={onOpenSettings}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 16px',
            borderRadius: '12px',
            border: '1px solid var(--panel-border)',
            background: 'var(--panel-bg)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            fontWeight: 600,
            backdropFilter: 'blur(10px)',
            transition: 'var(--transition-all)'
          }}
          onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--accent-primary)'}
          onMouseOut={(e) => e.currentTarget.style.borderColor = 'var(--panel-border)'}
        >
          <Settings size={18} />
          <span>Settings</span>
        </button>
      </div>

      {/* Stats Cards Row */}
      <div 
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '20px'
        }}
      >
        {/* Total Cards */}
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: '-10px', right: '-10px', opacity: 0.05, transform: 'scale(2)', color: 'var(--text-primary)' }}>
            <BookOpen size={48} />
          </div>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Total Decks Size</span>
          <span style={{ fontSize: '2rem', fontWeight: 800 }}>{stats.total}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cards loaded in database</span>
        </div>

        {/* Due Cards */}
        <div 
          className="glass-panel" 
          style={{ 
            padding: '20px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '8px',
            borderLeft: '4px solid var(--srs-easy)'
          }}
        >
          <span style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--srs-easy)' }}>Due for Review</span>
          <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--srs-easy)' }}>{stats.due}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cards scheduled for study</span>
        </div>

        {/* Learning Cards */}
        <div 
          className="glass-panel" 
          style={{ 
            padding: '20px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '8px',
            borderLeft: '4px solid var(--srs-hard)'
          }}
        >
          <span style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--srs-hard)' }}>In Learning State</span>
          <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--srs-hard)' }}>{stats.learning}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cards with active intervals</span>
        </div>

        {/* New Cards */}
        <div 
          className="glass-panel" 
          style={{ 
            padding: '20px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '8px',
            borderLeft: '4px solid var(--accent-secondary)'
          }}
        >
          <span style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent-secondary)' }}>New Cards</span>
          <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-secondary)' }}>{stats.newCards}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cards not yet reviewed</span>
        </div>
      </div>

      {/* Main Buttons Actions */}
      <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
        <button
          onClick={() => onStartStudy('srs')}
          disabled={stats.due === 0 && stats.newCards === 0 && stats.learning === 0}
          style={{
            flex: '1 1 250px',
            padding: '20px',
            borderRadius: '16px',
            border: 'none',
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
            color: '#ffffff',
            fontSize: '1.1rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            boxShadow: '0 8px 24px var(--accent-glow)',
            opacity: (stats.due === 0 && stats.newCards === 0 && stats.learning === 0) ? 0.6 : 1,
            transition: 'var(--transition-all)'
          }}
          onMouseOver={(e) => {
            if (stats.due > 0 || stats.newCards > 0 || stats.learning > 0) {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 12px 30px var(--accent-glow)';
            }
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 8px 24px var(--accent-glow)';
          }}
        >
          <Play size={22} fill="#ffffff" />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontWeight: 700 }}>Study Now (Spaced Repetition)</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 400, opacity: 0.9 }}>
              {stats.due > 0 ? `Resume with ${stats.due} due cards` : 'Start studying new cards'}
            </div>
          </div>
        </button>

        <button
          onClick={() => onStartStudy('browse')}
          style={{
            flex: '1 1 250px',
            padding: '20px',
            borderRadius: '16px',
            border: '1px solid var(--panel-border)',
            background: 'var(--panel-bg)',
            color: 'var(--text-primary)',
            fontSize: '1.1rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            backdropFilter: 'blur(10px)',
            transition: 'var(--transition-all)'
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.borderColor = 'var(--accent-primary)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.borderColor = 'var(--panel-border)';
          }}
        >
          <Eye size={22} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontWeight: 700 }}>Browse Cards</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 400, color: 'var(--text-secondary)' }}>
              Browse sequentially or search deck cards
            </div>
          </div>
        </button>
      </div>

      {/* Cards Browser Section */}
      <div 
        className="glass-panel"
        style={{
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          flexGrow: 1,
          minHeight: '400px'
        }}
      >
        {/* Search Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={18} />
            <span>Card Catalog</span>
            <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)', backgroundColor: 'rgba(0,0,0,0.15)', padding: '2px 8px', borderRadius: '12px', marginLeft: '6px' }}>
              {filteredCards.length} of {deck.cards.length}
            </span>
          </h3>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', flexGrow: 1, justifyContent: 'flex-end' }}>
            {/* Tag Filter */}
            {deck.tags.length > 0 && (
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Tag size={16} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  style={{
                    padding: '8px 12px 8px 36px',
                    borderRadius: '8px',
                    border: '1px solid var(--panel-border)',
                    background: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    outline: 'none',
                    maxWidth: '180px'
                  }}
                >
                  <option value="all">All Tags</option>
                  {deck.tags.map(tag => (
                    <option key={tag} value={tag}>{tag}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Text Search */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flexGrow: 1, maxWidth: '280px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search question or answers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px 8px 36px',
                  borderRadius: '8px',
                  border: '1px solid var(--panel-border)',
                  background: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  outline: 'none',
                  transition: 'var(--transition-all)'
                }}
              />
            </div>
          </div>
        </div>

        {/* Cards Table List */}
        <div style={{ overflowX: 'auto', flexGrow: 1 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--panel-border)', color: 'var(--text-muted)', fontWeight: 600 }}>
                <th style={{ padding: '12px 10px', width: '50px' }}>#</th>
                <th style={{ padding: '12px 10px' }}>Question Prompt</th>
                <th style={{ padding: '12px 10px', width: '180px' }}>Category Tags</th>
                <th style={{ padding: '12px 10px', width: '100px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredCards.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    No cards match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredCards.slice(0, 100).map((card, index) => {
                  const status = getCardStatus(card);
                  const qText = card.fields['Question'] 
                    ? card.fields['Question'].replace(/<[^>]*>/g, '').substring(0, 80) // strip html & slice
                    : 'No Question Field';

                  return (
                    <tr 
                      key={card.id}
                      onClick={() => onStartStudy('browse', card.id)}
                      style={{ 
                        borderBottom: '1px solid rgba(255, 255, 255, 0.03)', 
                        cursor: 'pointer',
                        transition: 'var(--transition-all)'
                      }}
                      onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.02)'}
                      onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <td style={{ padding: '12px 10px', color: 'var(--text-muted)' }}>{index + 1}</td>
                      <td style={{ padding: '12px 10px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '300px' }}>
                        {qText}...
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {card.tags.slice(0, 2).map(t => (
                            <span 
                              key={t}
                              style={{ 
                                fontSize: '0.7rem', 
                                backgroundColor: 'var(--accent-glow)', 
                                border: '1px solid var(--panel-border)',
                                color: 'var(--text-secondary)',
                                padding: '1px 6px',
                                borderRadius: '4px' 
                              }}
                            >
                              {t}
                            </span>
                          ))}
                          {card.tags.length > 2 && (
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>+{card.tags.length - 2}</span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <span style={{ 
                          fontSize: '0.75rem', 
                          fontWeight: 600, 
                          color: status.color,
                          backgroundColor: 'rgba(0,0,0,0.1)',
                          padding: '2px 8px',
                          borderRadius: '12px'
                        }}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          {filteredCards.length > 100 && (
            <div style={{ textAlign: 'center', padding: '12px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              Showing first 100 matching cards. Use search to find specific items.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
