import { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Trophy, RotateCcw, Home, Loader2 } from 'lucide-react';

import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Flashcard } from './components/Flashcard';
import { Settings } from './components/Settings';

import { parseAnkiApkg } from './utils/ankiParser';
import type { AnkiDeck, AnkiCard } from './utils/ankiParser';
import { playSfx } from './utils/sound';
import {
  getStoredTheme,
  setStoredTheme,
  getStoredSoundEnabled,
  setStoredSoundEnabled,
  getCardSrsStats,
  saveCardSrsStats,
  resetCardsProgress,
  saveCustomDeck,
  loadCustomDecks,
  deleteCustomDeck
} from './utils/storage';

// Default decks stored in public/decks/
const DEFAULT_DECKS = [
  { file: 'awsomecards-cloud-practitioner-latest.apkg', name: 'AWS Cloud Practitioner' },
  { file: 'awsomecards-machine-learning-latest.apkg', name: 'AWS Machine Learning' },
  { file: 'awsomecards-solutions-architect-associate-latest.apkg', name: 'AWS Solutions Architect' }
];

export default App;

function App() {
  // --- States ---
  const [decks, setDecks] = useState<Record<number, AnkiDeck>>({});
  const [customDeckIds, setCustomDeckIds] = useState<number[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);

  const [activeView, setActiveView] = useState<'dashboard' | 'study' | 'complete'>('dashboard');
  const [studyMode, setStudyMode] = useState<'srs' | 'browse'>('srs');
  const [studyQueue, setStudyQueue] = useState<AnkiCard[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(0);

  const [theme, setThemeState] = useState<'dark' | 'light'>(getStoredTheme());
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(getStoredSoundEnabled());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Stats tracked during a single SRS session
  const [cardsStudiedCount, setCardsStudiedCount] = useState(0);

  // --- Theme Wrapper ---
  const setTheme = (newTheme: 'dark' | 'light') => {
    setThemeState(newTheme);
    setStoredTheme(newTheme);
  };

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    setStoredSoundEnabled(enabled);
  };

  useEffect(() => {
    // Apply body theme class
    const body = document.body;
    if (theme === 'light') {
      body.classList.remove('theme-dark');
      body.classList.add('theme-light');
    } else {
      body.classList.remove('theme-light');
      body.classList.add('theme-dark');
    }
  }, [theme]);

  // --- Load Custom and Default Decks ---
  const loadAllDecks = useCallback(async () => {
    try {
      setIsInitialLoading(true);
      const loadedDecks: Record<number, AnkiDeck> = {};
      let combinedMediaUrls: Record<string, string> = {};

      // 1. Load custom decks from IndexedDB first
      const storedCustom = await loadCustomDecks();
      const customIds: number[] = [];
      
      storedCustom.forEach(({ deck, mediaUrls: deckMedia }) => {
        loadedDecks[deck.id] = deck;
        customIds.push(deck.id);
        combinedMediaUrls = { ...combinedMediaUrls, ...deckMedia };
      });
      setCustomDeckIds(customIds);

      // 2. Fetch and parse default decks sequentially
      const baseUrl = import.meta.env.BASE_URL || '/';
      for (const d of DEFAULT_DECKS) {
        try {
          const res = await fetch(`${baseUrl}decks/${d.file}`);
          if (!res.ok) throw new Error(`Status ${res.status}`);
          
          const buffer = await res.arrayBuffer();
          const parsed = await parseAnkiApkg(buffer);
          
          // Add parsed decks
          Object.entries(parsed.decks).forEach(([idStr, deckVal]) => {
            const id = parseInt(idStr, 10);
            
            // Rename to cleaner readable name if it matches default prefix
            let deckName = deckVal.name;
            if (deckName.toLowerCase().startsWith('default') && deckVal.cards.length > 0) {
              deckName = d.name;
            } else if (deckName.toLowerCase().startsWith('awsomecards')) {
              deckName = d.name;
            }
            
            loadedDecks[id] = {
              ...deckVal,
              name: deckName
            };
            combinedMediaUrls = { ...combinedMediaUrls, ...parsed.mediaUrls };
          });
        } catch (fetchErr) {
          console.error(`Could not pre-load default deck: ${d.file}`, fetchErr);
        }
      }

      setDecks(loadedDecks);
      setMediaUrls(combinedMediaUrls);

      // Select first deck by default
      const deckKeys = Object.keys(loadedDecks);
      if (deckKeys.length > 0) {
        setSelectedDeckId(parseInt(deckKeys[0], 10));
      }
    } catch (err) {
      console.error('Error during initial decks parsing:', err);
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllDecks();
  }, [loadAllDecks]);

  // --- Upload Custom .apkg ---
  const handleUploadApkg = async (file: File) => {
    try {
      setIsParsing(true);
      const buffer = await file.arrayBuffer();
      const parsed = await parseAnkiApkg(buffer);

      let newSelectedId: number | null = null;
      const updatedDecks = { ...decks };
      let updatedMedia = { ...mediaUrls, ...parsed.mediaUrls };
      const newCustomIds = [...customDeckIds];

      for (const [idStr, deck] of Object.entries(parsed.decks)) {
        const id = parseInt(idStr, 10);
        
        // Use file name if deck is named "Default"
        const finalName = deck.name === 'Default' ? file.name.replace('.apkg', '') : deck.name;
        const finalDeck = { ...deck, name: finalName };

        // Save to IndexedDB
        await saveCustomDeck(finalDeck, parsed.mediaUrls);
        
        updatedDecks[id] = finalDeck;
        newCustomIds.push(id);
        newSelectedId = id;
      }

      setDecks(updatedDecks);
      setCustomDeckIds(newCustomIds);
      setMediaUrls(updatedMedia);
      
      if (newSelectedId !== null) {
        setSelectedDeckId(newSelectedId);
        setActiveView('dashboard');
      }
    } catch (err: any) {
      console.error(err);
      alert(`Failed to import deck: ${err.message || err}`);
    } finally {
      setIsParsing(false);
    }
  };

  // --- Delete Custom Deck ---
  const handleDeleteCustomDeck = async (deckId: number) => {
    try {
      await deleteCustomDeck(deckId);
      
      const updatedDecks = { ...decks };
      delete updatedDecks[deckId];
      setDecks(updatedDecks);

      setCustomDeckIds(prev => prev.filter(id => id !== deckId));

      if (selectedDeckId === deckId) {
        const remaining = Object.keys(updatedDecks);
        setSelectedDeckId(remaining.length > 0 ? parseInt(remaining[0], 10) : null);
        setActiveView('dashboard');
      }
    } catch (err) {
      console.error('Failed to delete custom deck:', err);
    }
  };

  // --- Start Study Session ---
  const handleStartStudy = (mode: 'srs' | 'browse', startCardId?: number) => {
    if (selectedDeckId === null) return;
    const activeDeck = decks[selectedDeckId];
    if (!activeDeck) return;

    setStudyMode(mode);
    setCardsStudiedCount(0);

    if (mode === 'browse') {
      // Load all cards sequentially
      setStudyQueue(activeDeck.cards);
      
      // If a specific card was selected in dashboard catalog, jump to it
      if (startCardId) {
        const idx = activeDeck.cards.findIndex(c => c.id === startCardId);
        setCurrentCardIndex(idx >= 0 ? idx : 0);
      } else {
        setCurrentCardIndex(0);
      }
      setActiveView('study');
    } else {
      // SRS Study Mode
      // Filter cards that are due now or new
      const now = Date.now();
      const dueQueue = activeDeck.cards.filter(card => {
        const stats = getCardSrsStats(card.id);
        return !stats || stats.due <= now;
      });

      if (dueQueue.length === 0) {
        // If nothing is due, ask if they want to preview all or early review
        const startEarly = confirm('All cards in this deck are currently reviewed and scheduled! Would you like to study all cards in review/browse mode instead?');
        if (startEarly) {
          setStudyMode('browse');
          setStudyQueue(activeDeck.cards);
          setCurrentCardIndex(0);
          setActiveView('study');
        }
        return;
      }

      // Shuffle the queue for a better learning experience
      const shuffled = [...dueQueue].sort(() => Math.random() - 0.5);
      setStudyQueue(shuffled);
      setCurrentCardIndex(0);
      setActiveView('study');
    }
  };

  // --- Submit SRS Rating ---
  const handleAnswerCard = (rating: number, nextStats: any) => {
    if (selectedDeckId === null || studyQueue.length === 0) return;
    const currentCard = studyQueue[currentCardIndex];
    if (!currentCard) return;

    // 1. Save stats to storage
    saveCardSrsStats(currentCard.id, nextStats);
    setCardsStudiedCount(prev => prev + 1);

    // 2. Adjust queue based on rating
    if (rating === 0) {
      // Again/Fail: Insert the card back into the queue a few steps ahead so they see it again soon
      const updatedQueue = [...studyQueue];
      
      // Remove it from its current position
      updatedQueue.splice(currentCardIndex, 1);
      
      // Calculate insert index (e.g. 3 cards later, or at the end if queue is small)
      const insertIdx = Math.min(updatedQueue.length, currentCardIndex + 3);
      updatedQueue.splice(insertIdx, 0, currentCard);
      
      setStudyQueue(updatedQueue);
      // Notice: we do NOT increment currentCardIndex because we spliced it out, 
      // so the next card in line occupies currentCardIndex!
    } else {
      // Successful rating (Hard/Good/Easy): Remove card from study queue
      const updatedQueue = studyQueue.filter((_, idx) => idx !== currentCardIndex);
      setStudyQueue(updatedQueue);

      // If queue is now empty, deck study session is completed!
      if (updatedQueue.length === 0) {
        setActiveView('complete');
        if (soundEnabled) {
          playSfx('complete');
        }
        // Fire confetti celebration
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 }
        });
        return;
      }
      
      // Wrap index if it goes out of bounds
      if (currentCardIndex >= updatedQueue.length) {
        setCurrentCardIndex(0);
      }
    }
  };

  // --- Sequential Navigation (Browse Mode) ---
  const handlePrevCard = () => {
    if (studyQueue.length === 0) return;
    setCurrentCardIndex(prev => (prev === 0 ? studyQueue.length - 1 : prev - 1));
    if (soundEnabled) playSfx('flip');
  };

  const handleNextCard = () => {
    if (studyQueue.length === 0) return;
    setCurrentCardIndex(prev => (prev === studyQueue.length - 1 ? 0 : prev + 1));
    if (soundEnabled) playSfx('flip');
  };

  // --- Reset Deck Spacing Progress ---
  const handleResetProgress = () => {
    if (selectedDeckId === null) return;
    const activeDeck = decks[selectedDeckId];
    if (!activeDeck) return;

    const ids = activeDeck.cards.map(c => c.id);
    resetCardsProgress(ids);
    
    // Refresh deck counts in list
    setDecks({ ...decks });
  };

  // Get active deck
  const activeDeck = selectedDeckId !== null ? decks[selectedDeckId] : null;
  const currentCard = studyQueue[currentCardIndex];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', width: '100vw', overflow: 'hidden' }}>
      
      {/* Sidebar Panel */}
      <Sidebar
        decks={decks}
        selectedDeckId={selectedDeckId}
        onSelectDeck={(id) => {
          setSelectedDeckId(id);
          setActiveView('dashboard');
        }}
        onUploadApkg={handleUploadApkg}
        onDeleteCustomDeck={handleDeleteCustomDeck}
        customDeckIds={customDeckIds}
        isParsing={isParsing}
      />

      {/* Main Study Arena */}
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        
        {isInitialLoading ? (
          <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
            <Loader2 className="animate-spin" size={48} style={{ color: 'var(--accent-primary)' }} />
            <h3 style={{ fontWeight: 600 }}>Loading Study Decks...</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Decompressing Anki packages and databases</span>
          </div>
        ) : activeDeck ? (
          <>
            {/* View 1: Deck Dashboard Overview */}
            {activeView === 'dashboard' && (
              <Dashboard
                deck={activeDeck}
                onStartStudy={handleStartStudy}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {/* View 2: Active Flashcard Play Area */}
            {activeView === 'study' && currentCard && (
              <Flashcard
                card={currentCard}
                mediaUrls={mediaUrls}
                soundEnabled={soundEnabled}
                setSoundEnabled={setSoundEnabled}
                onAnswer={handleAnswerCard}
                onPrev={handlePrevCard}
                onNext={handleNextCard}
                onExit={() => setActiveView('dashboard')}
                currentIndex={currentCardIndex}
                totalCount={studyQueue.length}
                studyMode={studyMode}
              />
            )}

            {/* View 3: Study Complete Screen */}
            {activeView === 'complete' && (
              <div 
                className="animate-fade-in"
                style={{
                  flexGrow: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '30px'
                }}
              >
                <div 
                  className="glass-panel"
                  style={{
                    width: '100%',
                    maxWidth: '500px',
                    padding: '40px',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '24px',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.4)'
                  }}
                >
                  <div 
                    style={{
                      width: '80px',
                      height: '80px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 8px 20px rgba(245, 158, 11, 0.3)',
                      color: '#ffffff'
                    }}
                  >
                    <Trophy size={42} />
                  </div>

                  <div>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0 }}>Deck Completed!</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginTop: '8px' }}>
                      Sensational! You finished studying all active cards for today.
                    </p>
                  </div>

                  {/* Summary Stats */}
                  <div 
                    style={{
                      display: 'flex',
                      width: '100%',
                      justifyContent: 'center',
                      gap: '24px',
                      padding: '16px',
                      borderRadius: '12px',
                      backgroundColor: 'rgba(0, 0, 0, 0.15)',
                      border: '1px solid var(--panel-border)'
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Cards Studied</span>
                      <span style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                        {cardsStudiedCount}
                      </span>
                    </div>
                    <div 
                      style={{ 
                        width: '1px', 
                        backgroundColor: 'var(--panel-border)' 
                      }} 
                    />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Deck Size</span>
                      <span style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {activeDeck.cards.length}
                      </span>
                    </div>
                  </div>

                  {/* Complete Actions */}
                  <div style={{ display: 'flex', width: '100%', gap: '16px' }}>
                    <button
                      onClick={() => setActiveView('dashboard')}
                      style={{
                        flex: 1,
                        padding: '12px 18px',
                        borderRadius: '12px',
                        border: '1px solid var(--panel-border)',
                        background: 'var(--panel-bg)',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        transition: 'var(--transition-all)'
                      }}
                      onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--accent-primary)'}
                      onMouseOut={(e) => e.currentTarget.style.borderColor = 'var(--panel-border)'}
                    >
                      <Home size={18} />
                      <span>Dashboard</span>
                    </button>
                    
                    <button
                      onClick={() => handleStartStudy('srs')}
                      style={{
                        flex: 1.5,
                        padding: '12px 18px',
                        borderRadius: '12px',
                        border: 'none',
                        background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
                        color: '#ffffff',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        boxShadow: '0 4px 12px var(--accent-glow)',
                        transition: 'var(--transition-all)'
                      }}
                      onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                      onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                      <RotateCcw size={18} />
                      <span>Study Again</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            <Sparkles size={48} style={{ color: 'var(--accent-primary)' }} />
            <h3 style={{ fontWeight: 600 }}>No Decks Available</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Use the sidebar to drag and drop your Anki .apkg file</span>
          </div>
        )}
      </div>

      {/* Global Settings Modal */}
      <Settings
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        setTheme={setTheme}
        soundEnabled={soundEnabled}
        setSoundEnabled={setSoundEnabled}
        onResetProgress={handleResetProgress}
        currentDeckName={activeDeck?.name}
      />
    </div>
  );
}
