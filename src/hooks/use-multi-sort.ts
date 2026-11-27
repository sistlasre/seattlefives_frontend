import { useState, useMemo } from 'react';

export type SortDirection = 'asc' | 'desc';
export type SortLevel = { key: string; direction: SortDirection };

export function useMultiSort<T extends Record<string, any>>(
  items: T[],
  defaultSorts: SortLevel[] = [],
  tieBreaker?: (a: T, b: T) => number
) {
  const [sorts, setSorts] = useState<SortLevel[]>(defaultSorts);

  const toggleSort = (key: string) => {
    setSorts(prev => {
      const existing = prev.findIndex(s => s.key === key);
      if (existing === -1) {
        // Add as new sort level
        return [...prev, { key, direction: 'desc' as SortDirection }];
      }
      const current = prev[existing];
      if (current.direction === 'desc') {
        // Flip to desc
        return prev.map((s, i) => i === existing ? { ...s, direction: 'asc' as SortDirection } : s);
      }
      // Remove this sort level
      return prev.filter((_, i) => i !== existing);
    });
  };

  const clearSorts = () => setSorts([]);

  const sorted = useMemo(() => {
    return [...items].sort((a, b) => {
      for (const { key, direction } of sorts) {
        const aVal = a[key] ?? a.attributes?.[key] ?? '';
        const bVal = b[key] ?? b.attributes?.[key] ?? '';
        const aNum = Number(aVal);
        const bNum = Number(bVal);
        let cmp: number;
        if (!isNaN(aNum) && !isNaN(bNum) && aVal !== '' && bVal !== '') {
          cmp = aNum - bNum;
        } else {
          cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true, sensitivity: 'base' });
        }
        if (cmp !== 0) return direction === 'asc' ? cmp : -cmp;
      }
      const priority = tieBreaker?.(a, b) ?? 0;
      if (priority) return priority;
      return String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { sensitivity: 'base' });
    });
  }, [items, sorts, tieBreaker]);

  return { sorted, sorts, toggleSort, clearSorts };
}
