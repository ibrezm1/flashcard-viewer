export interface SrsStats {
  factor: number; // Ease factor, e.g. 2.5 (stored as integer 2500 in db)
  ivl: number;    // Interval in days
  reps: number;   // Repetitions count
  due: number;    // Timestamp (epoch millisecond) when the card is next due
}

export interface SrsOption {
  rating: number;        // 0 = Again, 1 = Hard, 2 = Good, 3 = Easy
  label: string;         // E.g., "Again", "Hard", "Good", "Easy"
  intervalLabel: string;  // E.g., "<1m", "12h", "1d", "4d"
  nextStats: SrsStats;
}

// Default constants
export const DEFAULT_FACTOR = 2.5; // 2500 / 1000
export const MIN_FACTOR = 1.3;

/**
 * Format a day/hour/minute interval into a short human-readable string.
 */
export function formatInterval(days: number): string {
  if (days < 0.001) {
    return '<1m';
  }
  const hours = days * 24;
  if (hours < 1) {
    const mins = Math.round(hours * 60);
    return `${mins}m`;
  }
  if (days < 1) {
    const roundedHours = Math.round(hours);
    return `${roundedHours}h`;
  }
  const roundedDays = Math.round(days);
  return `${roundedDays}d`;
}

/**
 * Calculate the 4 SRS study options for a card based on its current stats.
 */
export function getSrsOptions(current: SrsStats): SrsOption[] {
  const now = Date.now();
  const factor = current.factor > 0 ? current.factor : DEFAULT_FACTOR;
  const reps = current.reps;
  const ivl = current.ivl;

  // Option 0: Again (Fail)
  // Interval is 1 minute (1 / 1440 days), reps reset, factor decreases by 0.2
  const againFactor = Math.max(MIN_FACTOR, factor - 0.2);
  const againIvl = 1 / 1440; // ~1 minute
  const againDue = now + 60 * 1000;

  // Option 1: Hard
  // Interval is multiplied by 1.2 (or 12h if new), reps incremented, factor decreases by 0.15
  const hardFactor = Math.max(MIN_FACTOR, factor - 0.15);
  const hardIvl = reps === 0 ? 0.5 : ivl * 1.2;
  const hardDue = now + hardIvl * 24 * 60 * 60 * 1000;

  // Option 2: Good
  // reps incremented. 
  // If reps=0 -> 1 day. If reps=1 -> 3 days (standard SM2 is 6, but 3 is cleaner for web test). Let's use 1 day and 4 days.
  // Otherwise, interval = interval * factor
  const goodFactor = factor;
  let goodIvl = 1;
  if (reps === 1) {
    goodIvl = 3;
  } else if (reps > 1) {
    goodIvl = ivl * factor;
  }
  const goodDue = now + goodIvl * 24 * 60 * 60 * 1000;

  // Option 3: Easy
  // reps incremented.
  // If reps=0 -> 4 days. If reps=1 -> 8 days.
  // Otherwise, interval = interval * factor * 1.3, factor increases by 0.15
  const easyFactor = factor + 0.15;
  let easyIvl = 4;
  if (reps === 1) {
    easyIvl = 8;
  } else if (reps > 1) {
    easyIvl = ivl * factor * 1.3;
  }
  const easyDue = now + easyIvl * 24 * 60 * 60 * 1000;

  return [
    {
      rating: 0,
      label: 'Again',
      intervalLabel: formatInterval(againIvl),
      nextStats: { factor: againFactor, ivl: againIvl, reps: 0, due: againDue }
    },
    {
      rating: 1,
      label: 'Hard',
      intervalLabel: formatInterval(hardIvl),
      nextStats: { factor: hardFactor, ivl: hardIvl, reps: reps + 1, due: hardDue }
    },
    {
      rating: 2,
      label: 'Good',
      intervalLabel: formatInterval(goodIvl),
      nextStats: { factor: goodFactor, ivl: goodIvl, reps: reps + 1, due: goodDue }
    },
    {
      rating: 3,
      label: 'Easy',
      intervalLabel: formatInterval(easyIvl),
      nextStats: { factor: easyFactor, ivl: easyIvl, reps: reps + 1, due: easyDue }
    }
  ];
}
