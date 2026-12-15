/** Verlauf des Mentors im Gerät (Z20 T6), nicht im Spielstand: der Mentor schreibt nie in den Kern. */
import { lokalerSpeicher } from '../spiel/lokal.ts';
import { LEERER_VERLAUF, type MentorVerlauf } from './daempfung.ts';

export const mentorSpeicher = lokalerSpeicher<MentorVerlauf>('immo.mentor', LEERER_VERLAUF);
