/**
 * Calculate estimated 1RM using Epley formula
 * 1RM = weight × (1 + reps/30)
 */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 100) / 100;
}

/**
 * Calculate total volume for a set (reps × weight)
 */
export function calculateSetVolume(reps: number | null, weight: number | null): number {
  if (!reps || !weight) return 0;
  return reps * weight;
}

/**
 * Calculate total volume for an array of sets
 */
export function calculateTotalVolume(
  sets: Array<{ reps: number | null; weight: number | null }>
): number {
  return sets.reduce((total, set) => total + calculateSetVolume(set.reps, set.weight), 0);
}

/**
 * Calculate weekly moving average for an array of values
 */
export function calculateMovingAverage(
  data: Array<{ date: string; value: number }>,
  windowDays: number = 7
): Array<{ date: string; value: number }> {
  return data.map((point, index) => {
    const windowStart = new Date(point.date);
    windowStart.setDate(windowStart.getDate() - windowDays);

    const windowValues = data
      .filter((d, i) => {
        const d_date = new Date(d.date);
        return i <= index && d_date >= windowStart;
      })
      .map((d) => d.value);

    const avg =
      windowValues.length > 0
        ? windowValues.reduce((a, b) => a + b, 0) / windowValues.length
        : point.value;

    return { date: point.date, value: Math.round(avg * 100) / 100 };
  });
}

/**
 * Convert lbs to kg
 */
export function lbsToKg(lbs: number): number {
  return Math.round(lbs * 0.453592 * 100) / 100;
}

/**
 * Convert kg to lbs
 */
export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 100) / 100;
}

/**
 * Format weight with unit
 */
export function formatWeight(weight: number, unit: 'kg' | 'lbs' = 'kg'): string {
  return `${weight}${unit}`;
}

/**
 * Calculate streak from workout dates
 */
export function calculateStreak(dates: string[]): number {
  if (dates.length === 0) return 0;

  const sorted = [...dates].sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const mostRecent = new Date(sorted[0]);
  mostRecent.setHours(0, 0, 0, 0);

  // If last workout was more than 2 days ago, streak is 0
  const daysSinceLastWorkout = Math.floor(
    (today.getTime() - mostRecent.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (daysSinceLastWorkout > 2) return 0;

  let streak = 1;
  const uniqueDates = Array.from(new Set(sorted));

  for (let i = 1; i < uniqueDates.length; i++) {
    const current = new Date(uniqueDates[i - 1]);
    const previous = new Date(uniqueDates[i]);
    const diffDays = Math.floor(
      (current.getTime() - previous.getTime()) / (1000 * 60 * 60 * 24)
    );

    // Allow 1-2 day gaps (rest days)
    if (diffDays <= 2) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}
