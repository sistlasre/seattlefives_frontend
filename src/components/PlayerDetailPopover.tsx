import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ReactNode } from "react";

type Player = {
  id: string;
  name: string;
  attributes: Record<string, any>;
  is_drafted: boolean;
  drafted_by: string | null;
  draft_round: number | null;
  draft_pick_number: number | null;
};

interface PlayerDetailPopoverProps {
  player: Player;
  allColumns: string[];
  hiddenColumns: string[];
  showAllAttributes?: boolean; // for captain's own players
  captainName?: string;
  captainColor?: string;
  children: ReactNode;
}

export function PlayerDetailPopover({
  player,
  allColumns,
  hiddenColumns,
  showAllAttributes = false,
  captainName,
  captainColor,
  children,
}: PlayerDetailPopoverProps) {
  const visibleCols = showAllAttributes
    ? allColumns
    : allColumns.filter(col => !hiddenColumns.includes(col));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="text-left hover:underline cursor-pointer">
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 space-y-2" side="top">
        <p className="font-bold text-sm">{player.name}</p>
        {captainName && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: captainColor }} />
            {captainName} • R{player.draft_round}
          </div>
        )}
        <div className="space-y-1 pt-1 border-t border-border">
          {visibleCols.map(col => (
            <div key={col} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{col}</span>
              <span className="font-medium">{(player.attributes as Record<string, any>)[col] || '—'}</span>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
