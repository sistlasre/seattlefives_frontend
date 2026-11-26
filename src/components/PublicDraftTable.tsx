import type { DraftSnapshot, Gender } from "@/lib/types";
import { genderLabels } from "@/lib/types";
import { playerGender } from "@/lib/draft-gender";
import { PlayerDetailPopover } from "@/components/PlayerDetailPopover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function PublicDraftTable({ snapshot }: { snapshot: DraftSnapshot }) {
  const { draft, captains, players } = snapshot;
  const coed = draft.coed ?? draft.attribute_columns.some(column => column.trim().toLowerCase() === "gender");
  const teams = [...captains].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .map(captain => ({
      captain,
      roster: players.filter(player => player.is_drafted && player.drafted_by === captain.id)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })),
    }));
  const genders: Gender[] = ["woman", "man", "non-binary", "undisclosed"];
  const groups = coed ? genders.filter(gender => gender === "woman" || gender === "man" ||
    teams.some(team => team.roster.some(player => playerGender(player) === gender))) : [null];

  return <div className="rounded-lg border border-border overflow-auto">
    <Table aria-label="Public team rosters">
      <TableHeader><TableRow>
        <TableHead scope="col" className="sticky left-0 z-20 bg-card">Captain</TableHead>
        {teams.map(({ captain, roster }) => <TableHead scope="col" key={captain.id} className="min-w-48 bg-card" style={{ borderTop: `4px solid ${captain.color}` }}>
          <span className="font-bold text-foreground">{captain.name}</span>
          <span className="block text-xs font-normal mt-1">{coed
            ? `Female: ${roster.filter(player => playerGender(player) === "woman").length} · Male: ${roster.filter(player => playerGender(player) === "man").length}`
            : `${roster.length} players`}</span>
        </TableHead>)}
      </TableRow></TableHeader>
      {groups.map(gender => {
        const label = gender ? genderLabels[gender] : "Players";
        const rosters = teams.map(team => gender ? team.roster.filter(player => playerGender(player) === gender) : team.roster);
        const rowCount = Math.max(1, ...rosters.map(roster => roster.length));
        return <TableBody key={gender ?? "players"} aria-label={`${label} players`}>
          {Array.from({ length: rowCount }, (_, index) => <TableRow key={index} className={index === 0 ? "border-t-4 border-border" : ""}>
            {index === 0 && <TableHead scope="rowgroup" rowSpan={rowCount} className="sticky left-0 z-10 bg-card font-bold text-foreground align-middle">{label}</TableHead>}
            {teams.map(({ captain }, column) => {
              const player = rosters[column][index];
              return <TableCell key={captain.id} className="align-top" style={{ backgroundColor: `${captain.color}18` }}>
                {player ? <PlayerDetailPopover player={player} allColumns={draft.attribute_columns} hiddenColumns={draft.hidden_columns} captainName={captain.name} captainColor={captain.color}>
                  <span className="text-sm font-medium">{player.name}</span>
                </PlayerDetailPopover> : <span className="text-muted-foreground">—</span>}
              </TableCell>;
            })}
          </TableRow>)}
        </TableBody>;
      })}
    </Table>
    {!teams.length && <p className="p-5 text-sm text-muted-foreground">No teams yet.</p>}
  </div>;
}
