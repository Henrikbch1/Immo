import {
  Building2,
  GraduationCap,
  Inbox,
  Landmark,
  LayoutDashboard,
  type LucideIcon,
  Search,
} from 'lucide-react';

export interface Bereich {
  id: string;
  pfad: 'cockpit' | 'post' | 'markt' | 'bestand' | 'finanzen' | 'akademie';
  titel: string;
  kurz: string;
  icon: LucideIcon;
  beschreibung: string;
  /** Auf kompakten Breiten nicht in der Tab-Leiste, sondern im Menü (03 §1.2). */
  nurMenueMobil?: boolean;
}

/** Navigationsziele in fester Reihenfolge (03 §1.2). */
export const BEREICHE: readonly Bereich[] = [
  {
    id: 'cockpit',
    pfad: 'cockpit',
    titel: 'Cockpit',
    kurz: 'Cockpit',
    icon: LayoutDashboard,
    beschreibung: 'Überblick über Konto, Bestand, Fristen und den aktuellen Monat.',
  },
  {
    id: 'post',
    pfad: 'post',
    titel: 'Posteingang',
    kurz: 'Post',
    icon: Inbox,
    beschreibung: 'Nachrichten, Ereignisse und Entscheidungen, die auf dich warten.',
  },
  {
    id: 'markt',
    pfad: 'markt',
    titel: 'Markt',
    kurz: 'Markt',
    icon: Search,
    beschreibung: 'Angebote finden, Exposés prüfen und Objekte durchrechnen.',
  },
  {
    id: 'bestand',
    pfad: 'bestand',
    titel: 'Bestand',
    kurz: 'Bestand',
    icon: Building2,
    beschreibung: 'Deine Objekte, Einheiten, Mieter und Instandhaltung.',
  },
  {
    id: 'finanzen',
    pfad: 'finanzen',
    titel: 'Finanzen',
    kurz: 'Finanzen',
    icon: Landmark,
    beschreibung: 'Liquidität, Kredite, Bank und Steuern.',
  },
  {
    id: 'akademie',
    pfad: 'akademie',
    titel: 'Akademie',
    kurz: 'Akademie',
    icon: GraduationCap,
    beschreibung: 'Lernpfad, Lektionen, Übungen, Glossar und Challenges.',
    nurMenueMobil: true,
  },
];

/** Spiel-ID in den Routen. Es gibt einen Autosave-Slot, also genau ein laufendes Spiel. */
export const SPIEL_ID = 'aktuell';
