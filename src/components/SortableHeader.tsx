import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import type { SortLevel } from '@/hooks/use-multi-sort';

interface SortableHeaderProps {
  label: string;
  sortKey: string;
  sorts: SortLevel[];
  onToggle: (key: string) => void;
}

export function SortableHeader({ label, sortKey, sorts, onToggle }: SortableHeaderProps) {
  const sortIndex = sorts.findIndex(s => s.key === sortKey);
  const sort = sortIndex !== -1 ? sorts[sortIndex] : null;

  return (
    <button
      onClick={() => onToggle(sortKey)}
      className="flex items-center gap-1 hover:text-foreground transition-colors text-left w-full"
    >
      <span>{label}</span>
      {sort ? (
        <span className="flex items-center gap-0.5">
          {sort.direction === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-primary" />
          ) : (
            <ArrowDown className="w-3 h-3 text-primary" />
          )}
          {sorts.length > 1 && (
            <span className="text-[10px] text-primary font-bold">{sortIndex + 1}</span>
          )}
        </span>
      ) : (
        <ArrowUpDown className="w-3 h-3 opacity-30" />
      )}
    </button>
  );
}
