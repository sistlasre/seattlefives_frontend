/**
 * Given the current round and number of captains, returns the draft_position
 * of the captain who should pick (1-indexed).
 * Round 0: follows captain order (1→N)
 * Snake draft: odd rounds go 1→N, even rounds go N→1.
 */
export function getSnakePickPosition(
  round: number,
  pickInRound: number,
  totalCaptains: number
): number {
  // Round 0 follows normal captain order, not snake
  if (round === 0) {
    return pickInRound;
  }
  
  const isOddRound = round % 2 === 1;
  if (isOddRound) {
    return pickInRound;
  } else {
    return totalCaptains - pickInRound + 1;
  }
}

/**
 * Get the overall pick number from round and pick-in-round.
 */
export function getOverallPickNumber(
  round: number,
  pickInRound: number,
  totalCaptains: number
): number {
  return (round - 1) * totalCaptains + pickInRound;
}

/**
 * Parse a CSV string into an array of objects.
 * First row is treated as headers.
 */
export function parseCSV(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return { headers: [], rows: [] };

  const headers = parseCSVLine(lines[0]);
  const rows = lines.slice(1).filter(line => line.trim()).map(line => {
    const values = parseCSVLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = values[i] || '';
    });
    return obj;
  });

  return { headers, rows };
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Count how many snake-order turns a captain (by position) has up to
 * and including (round, pick).
 */
export function getExpectedPicksForCaptain(
  captainPosition: number,
  round: number,
  pick: number,
  totalCaptains: number,
  includeRoundZero: boolean = false
): number {
  let count = 0;
  const startRound = includeRoundZero ? 0 : 1;
  
  for (let r = startRound; r <= round; r++) {
    const maxPick = r === round ? pick : totalCaptains;
    for (let p = 1; p <= maxPick; p++) {
      if (getSnakePickPosition(r, p, totalCaptains) === captainPosition) {
        count++;
      }
    }
  }
  return count;
}

/**
 * Advance the draft position, skipping captains who already have enough picks
 * (due to manual out-of-order assignments).
 * Returns { round, pick, completed } for the next valid position.
 */
export function advanceDraftPosition(
  currentRound: number,
  currentPick: number,
  totalCaptains: number,
  totalRounds: number,
  captains: { id: string; draft_position: number }[],
  players: { drafted_by: string | null; is_drafted: boolean }[],
  includeRoundZero: boolean = false
): { round: number; pick: number; completed: boolean } {
  let nextPick = currentPick + 1;
  let nextRound = currentRound;

  // Count drafted players per captain
  const draftedCount: Record<string, number> = {};
  for (const c of captains) draftedCount[c.id] = 0;
  for (const p of players) {
    if (p.is_drafted && p.drafted_by) {
      draftedCount[p.drafted_by] = (draftedCount[p.drafted_by] || 0) + 1;
    }
  }

  let safety = 0;
  while (safety < totalCaptains * totalRounds + 10) {
    safety++;
    if (nextPick > totalCaptains) {
      nextPick = 1;
      nextRound += 1;
    }
    if (nextRound > totalRounds) {
      return { round: nextRound, pick: nextPick, completed: true };
    }

    const pos = getSnakePickPosition(nextRound, nextPick, totalCaptains);
    const captain = captains.find(c => c.draft_position === pos);
    if (!captain) { nextPick++; continue; }

    const expected = getExpectedPicksForCaptain(pos, nextRound, nextPick, totalCaptains, includeRoundZero);
    const actual = draftedCount[captain.id] || 0;

    if (actual < expected) {
      // This captain still needs this pick
      return { round: nextRound, pick: nextPick, completed: false };
    }
    // Captain already has enough picks, skip
    nextPick++;
  }

  return { round: nextRound, pick: nextPick, completed: true };
}

export const CAPTAIN_COLORS = [
  '#3B82F6', // blue
  '#EF4444', // red
  '#10B981', // green
  '#F59E0B', // amber
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
  '#14B8A6', // teal
  '#6366F1', // indigo
];
