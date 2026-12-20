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
  mark?: string;
}

export interface Card {
  id: string;
  name: string;
  category: 'Pokemon' | 'Trainer' | 'Energy';
  hp?: number;
  types?: string[];
  stage?: string;
  evolveFrom?: string;
  /** English name and pre-evolution, kept when the cards are shown in French (rules work on English names). */
  nameEn?: string;
  evolveFromEn?: string;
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
  /** Upcoming cards only: a card with this name already exists in Standard. */
  alreadyKnown?: boolean;
  /** Set on cards from a not-yet-released expansion (they can be put in decks to prepare). */
  upcoming?: UpcomingInfo;
}

export interface UpcomingInfo {
  en: string;
  jpName: string;
  date: string;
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

export interface Rotation {
  mark: string;
  date: string;
  label: string;
  official: boolean;
}

export interface FormatConfig {
  name: string;
  legalRegulationMarks: string[];
  banned: string[];
  rotations: Rotation[];
}

export interface UpcomingSet {
  jp: string;
  jpName: string;
  en: string;
  date: string;
  cards: Card[];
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
