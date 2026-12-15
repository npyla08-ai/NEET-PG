import { useMemo } from 'react';
import type { Unit } from '../lib/catalog';
import { UnitCard } from './UnitCard';
type Props = { units: Unit[]; bookmarks: string[]; open: (id: string) => void; toggle: (id: string) => void; empty: string; };
export function UnitList({ units, bookmarks, open, toggle, empty }: Props) {
  const savedIds = useMemo(() => new Set(bookmarks), [bookmarks]);
  return units.length ? <div className="unit-list">{units.map(unit => <UnitCard key={unit.id} unit={unit} saved={savedIds.has(unit.id)} open={open} toggle={toggle} />)}</div>
    : <div className="empty-state">{empty}</div>;
}
