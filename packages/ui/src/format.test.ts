import { describe, expect, it } from 'vitest';
import {
  formatEuro,
  formatJahreMonate,
  formatMonat,
  formatMonatLang,
  formatMonatTeile,
  formatProzentAusBp,
  formatZahl,
  gruppiereDeEingabe,
  normalisiereDeEingabe,
  parseDeZahl,
} from './format.ts';

const NBSP = ' ';

describe('Formatter de-DE (K-01)', () => {
  it('formatiert Euro aus Cent mit geschütztem Leerzeichen', () => {
    expect(formatEuro(123456)).toBe(`1.234,56${NBSP}€`);
    expect(formatEuro(-5000)).toBe(`\u221250,00${NBSP}€`);
    // keine negative Null („Werbungskosten −0 €“)
    expect(formatEuro(-0)).toBe(`0,00${NBSP}€`);
    expect(formatEuro(-30, { ganz: true })).toBe(`0${NBSP}€`);
    expect(formatEuro(30000000, { ganz: true })).toBe(`300.000${NBSP}€`);
  });

  it('formatiert Zahlen und Prozent', () => {
    expect(formatZahl(1234.5, 1)).toBe('1.234,5');
    expect(formatProzentAusBp(400)).toBe(`4,00${NBSP}%`);
  });

  it('formatiert Monate', () => {
    expect(formatMonat(2026, 11)).toBe('Nov. 2026');
    expect(formatMonatLang(2026, 11)).toBe('November 2026');
    expect(formatMonatLang(2027, 3)).toBe('März 2027');
    expect(formatMonatTeile(2026, 11)).toEqual({ monat: 'Nov.', jahr: '2026' });
    expect(formatMonatTeile(2027, 3)).toEqual({ monat: 'März', jahr: '2027' });
  });
});

describe('Eingaben de-DE', () => {
  it('liest deutsche Zahlen', () => {
    expect(parseDeZahl('300.000')).toBe(300000);
    expect(parseDeZahl('4,5')).toBe(4.5);
    expect(parseDeZahl('1.234,56 €')).toBe(1234.56);
    expect(parseDeZahl('2 %')).toBe(2);
    expect(parseDeZahl('0')).toBe(0);
  });

  it('liest einen Punkt mit ein oder zwei Endziffern als Dezimalzeichen (B-12)', () => {
    expect(parseDeZahl('4.5')).toBe(4.5);
    expect(parseDeZahl('1.75 %')).toBe(1.75);
    expect(parseDeZahl('1.234.5')).toBe(1234.5);
    expect(parseDeZahl('1234.56')).toBe(1234.56);
    // drei Endziffern bleiben eine Tausendergruppe
    expect(parseDeZahl('4.500')).toBe(4500);
    expect(parseDeZahl('1.234.567')).toBe(1234567);
    // mitten im Tippen: ein Trennzeichen am Ende ist noch kein Fehler
    expect(parseDeZahl('300.')).toBe(300);
    expect(parseDeZahl('4,')).toBe(4);
  });

  it('lehnt Unsinn ab', () => {
    expect(parseDeZahl('')).toBeNull();
    expect(parseDeZahl('abc')).toBeNull();
    expect(parseDeZahl('1.23,4')).toBeNull();
    expect(parseDeZahl('4.5.6')).toBeNull();
  });

  it('formatiert Laufzeiten', () => {
    expect(formatJahreMonate(417)).toBe(`34${NBSP}Jahre 9${NBSP}Monate`);
    expect(formatJahreMonate(12)).toBe(`1${NBSP}Jahr`);
    expect(formatJahreMonate(1)).toBe(`1${NBSP}Monat`);
  });
});

describe('gruppiereDeEingabe', () => {
  it('setzt Tausenderpunkte und erhält das Komma', () => {
    expect(gruppiereDeEingabe('1000')).toBe('1.000');
    expect(gruppiereDeEingabe('45000')).toBe('45.000');
    expect(gruppiereDeEingabe('1234567,5')).toBe('1.234.567,5');
    expect(gruppiereDeEingabe('1.000.000')).toBe('1.000.000');
    expect(gruppiereDeEingabe('4,')).toBe('4,');
    expect(gruppiereDeEingabe('-2500')).toBe('-2.500');
    expect(gruppiereDeEingabe('')).toBe('');
  });
  /** Tippt Zeichen für Zeichen ans Ende, wie ein Zahlenfeld es sieht. */
  const tippe = (text: string, start = '') => [...text].reduce((w, z) => gruppiereDeEingabe(w + z, w), start);

  it('getippter oder eingefügter Dezimalpunkt bleibt stehen (B-12)', () => {
    expect(tippe('4.5')).toBe('4.5');
    expect(tippe('1.75')).toBe('1.75');
    expect(gruppiereDeEingabe('4.5', '')).toBe('4.5');
    expect(gruppiereDeEingabe('4.5', '1.000')).toBe('4.5');
    expect(parseDeZahl(tippe('1234.5'))).toBe(1234.5);
    expect(tippe('-2.5')).toBe('-2.5');
  });
  it('selbst getippte Tausenderpunkte ergeben weiter ganze Zahlen', () => {
    expect(tippe('300.000')).toBe('300.000');
    expect(tippe('1.234.567')).toBe('1.234.567');
    expect(tippe('250000')).toBe('250.000');
    expect(tippe('1.234,56')).toBe('1.234,56');
  });
  it('Löschen in einer gruppierten Zahl macht aus dem Tausenderpunkt kein Dezimalzeichen', () => {
    expect(gruppiereDeEingabe('1.00', '1.000')).toBe('100');
    expect(gruppiereDeEingabe('12.34', '12.345')).toBe('1.234');
    expect(gruppiereDeEingabe('300.00', '300.000')).toBe('30.000');
    expect(gruppiereDeEingabe('4.', '4.5')).toBe('4.');
    expect(gruppiereDeEingabe('4.5', '4.55')).toBe('4.5');
  });
  it('nach dem Verlassen steht das Komma da', () => {
    expect(normalisiereDeEingabe('4.5')).toBe('4,5');
    expect(normalisiereDeEingabe('1.234.5')).toBe('1.234,5');
    expect(normalisiereDeEingabe('300.')).toBe('300');
    expect(normalisiereDeEingabe('4,')).toBe('4');
    for (const unveraendert of ['', '300.000', '4,5', 'abc', '1.23,4'])
      expect(normalisiereDeEingabe(unveraendert)).toBe(unveraendert);
  });
  it('lässt Ungültiges unverändert', () => {
    expect(gruppiereDeEingabe('abc')).toBe('abc');
  });
});
