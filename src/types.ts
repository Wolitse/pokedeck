export interface Attack {
  name: string;
  cost?: string[];
  damage?: number | string;
  effect?: string;
}

export interface Ability {
  name: string;
  type?: string;
  effect?: string;
}

export interface Print {
  id: string;
  set: string;
  setName: string;
  number: string;
  rarity?: string;
  image: string | null;
  date?: string;
  illustrator?: string;
}

export interface Card {
  id: string;
  name: string;
  category: 'Pokemon' | 'Trainer' | 'Energy';
  hp?: number;
  types?: string[];
  stage?: string;
  evolveFrom?: string;
  abilities?: Ability[];
  attacks?: Attack[];
  weaknesses?: { type: string; value?: string }[];
  resistances?: { type: string; value?: string }[];
  retreat?: number;
  effect?: string;
  trainerType?: string;
  energyType?: string;
  basicEnergy: boolean;
  aceSpec: boolean;
  regulationMark?: string;
  prints: Print[];
}

export interface CardUsage {
  rate: number;
  avg: number;
  top: string[];
}

export interface Meta {
  updated: string;
  tournaments: number;
  decks: number;
  days: number;
  archetypes: { name: string; share: number }[];
  cards: Record<string, CardUsage>;
}

export interface FormatConfig {
  name: string;
  legalRegulationMarks: string[];
  banned: string[];
}

export interface DeckEntry {
  id: string; // card id (main print id of the unique card)
  count: number;
}

export interface Deck {
  id: string;
  name: string;
  cards: DeckEntry[];
  notes?: string;
  updated_at: string;
  deleted?: boolean;
}
