import { useState } from 'react';
import { nextRotation, type Db } from '../data';
import type { Card } from '../types';
import { CardModal } from '../components/CardBits';
import { LangSwitch } from '../components/LangSwitch';
import { CardGrid, FilterBar, defaultFilters, useFilteredCards } from '../components/CardBrowser';

export function CardsPage({ db }: { db: Db }) {
  const [filters, setFilters] = useState(defaultFilters);
  const [open, setOpen] = useState<Card | null>(null);
  const cards = useFilteredCards(db, filters);
  return (
    <main className="page">
      <LangSwitch />
      <FilterBar value={filters} onChange={setFilters} rotationLabel={nextRotation(db)?.label} />
      <CardGrid db={db} cards={cards} onPick={setOpen} />
      {open && <CardModal db={db} card={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
