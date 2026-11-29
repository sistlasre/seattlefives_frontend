import type { Draft, Player } from '@/lib/types';
import { teamGenderCounts } from '@/lib/draft-gender';

export function DraftRestrictions({ draft, players, captainId }: { draft: Draft; players: Player[]; captainId: string }) {
  if (!draft.coed || !captainId) return null;
  const counts = teamGenderCounts(players, captainId);
  return <div role="status" className="rounded-lg border border-border bg-secondary/50 p-3 text-sm space-y-2 mb-4">
    {(['man', 'woman'] as const).map(gender => {
      const limit = draft.team_gender_limits?.[gender];
      return <p key={gender}>{gender === 'man' ? 'Male' : 'Female'}: {counts[gender]} / {limit ?? 'unlimited'}
        {limit !== undefined && counts[gender] >= limit && ' — limit reached; no more picks of this gender.'}
      </p>;
    })}
  </div>;
}
