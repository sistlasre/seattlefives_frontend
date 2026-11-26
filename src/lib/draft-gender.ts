import type { Draft, Player } from './types';

export function playerGender(player: Player): 'man'|'woman'|'non-binary'|'undisclosed' {
  const raw = Object.entries(player.attributes).find(([key]) => key.trim().toLowerCase() === 'gender')?.[1];
  const value = String(raw ?? '').trim().toLowerCase();
  if (['male', 'man', 'm', 'men'].includes(value)) return 'man';
  if (['female', 'woman', 'f', 'women'].includes(value)) return 'woman';
  if (['non-binary', 'nonbinary', 'non binary'].includes(value)) return 'non-binary';
  return 'undisclosed';
}

export function teamGenderCounts(players: Player[], captainId: string) {
  const team = players.filter(p => p.is_drafted && p.drafted_by === captainId);
  return { man: team.filter(p => playerGender(p) === 'man').length, woman: team.filter(p => playerGender(p) === 'woman').length };
}

export function pickRestriction(draft: Draft, players: Player[], captainId: string, player: Player): string | null {
  if (!draft.coed || !captainId) return null;
  const gender = playerGender(player);
  if (gender !== 'man' && gender !== 'woman') return null;
  const limit = draft.team_gender_limits?.[gender];
  return limit !== undefined && teamGenderCounts(players, captainId)[gender] >= limit
    ? `${gender === 'man' ? 'Male' : 'Female'} limit reached (${limit} per team).` : null;
}
