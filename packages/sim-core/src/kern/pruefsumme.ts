/**
 * Determinismus-Prüfsumme (ADR 0004, 04 §3.2): SHA-256 über eine kanonische Serialisierung.
 * Reines TypeScript (kein `crypto`), damit Node und alle Browser bitgleich rechnen.
 */

const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
]);

interface Sha256Strom {
  /** Hängt Text als UTF-8 an. Ein Ersatzpaar (Emoji) darf nicht über zwei Aufrufe verteilt sein. */
  text: (s: string) => void;
  hex: () => string;
}

/**
 * SHA-256 fortlaufend: Der Text geht direkt in den 64-Byte-Block, ohne ihn als Ganzes zu kopieren. Ein großer Spielstand hat
 * über 20 Millionen Zeichen, und die Prüfsumme läuft bei jedem Speichern im Hauptthread.
 */
function sha256Strom(): Sha256Strom {
  const h = new Int32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const block = new Uint8Array(64);
  const w = new Int32Array(64);
  let n = 0;
  let laenge = 0;
  const byte = (b: number) => {
    block[n++] = b;
    if (n === 64) {
      verdichte(h, block, w);
      n = 0;
      laenge += 64;
    }
  };
  const haengeAn = (text: string) => {
    const zeichen = text.length;
    for (let i = 0; i < zeichen; i++) {
      let c = text.charCodeAt(i);
      if (c < 0x80) {
        byte(c);
        continue;
      }
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < zeichen) {
        const d = text.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) {
          c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
          i++;
        }
      }
      if (c < 0x800) byte(0xc0 | (c >> 6));
      else {
        if (c < 0x10000) byte(0xe0 | (c >> 12));
        else {
          byte(0xf0 | (c >> 18));
          byte(0x80 | ((c >> 12) & 63));
        }
        byte(0x80 | ((c >> 6) & 63));
      }
      byte(0x80 | (c & 63));
    }
  };
  const schliesseAb = () => {
    const bitLaenge = (laenge + n) * 8;
    byte(0x80);
    while (n !== 56) byte(0);
    const hoch = Math.floor(bitLaenge / 4294967296);
    const tief = bitLaenge >>> 0;
    for (let s = 24; s >= 0; s -= 8) byte((hoch >>> s) & 255);
    for (let s = 24; s >= 0; s -= 8) byte((tief >>> s) & 255);
    let hex = '';
    for (const x of h) hex += (x >>> 0).toString(16).padStart(8, '0');
    return hex;
  };
  return { text: haengeAn, hex: schliesseAb };
}

/** SHA-256 eines Strings (UTF-8) als Hex. */
export function sha256(text: string): string {
  const strom = sha256Strom();
  strom.text(text);
  return strom.hex();
}

/** Eine Runde SHA-256: verrechnet den Block mit dem Zwischenstand `h`. `w` ist nur Arbeitsspeicher. */
function verdichte(h: Int32Array, block: Uint8Array, w: Int32Array): void {
  for (let i = 0, j = 0; i < 16; i++, j += 4)
    w[i] =
      ((block[j] as number) << 24) |
      ((block[j + 1] as number) << 16) |
      ((block[j + 2] as number) << 8) |
      (block[j + 3] as number);
  for (let i = 16; i < 64; i++) {
    const x = w[i - 15] as number;
    const y = w[i - 2] as number;
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
    w[i] = ((w[i - 16] as number) + s0 + (w[i - 7] as number) + s1) | 0;
  }
  let a = h[0] as number;
  let b = h[1] as number;
  let c = h[2] as number;
  let d = h[3] as number;
  let e = h[4] as number;
  let f = h[5] as number;
  let g = h[6] as number;
  let hh = h[7] as number;
  for (let i = 0; i < 64; i++) {
    const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (hh + s1 + ((e & f) ^ (~e & g)) + (K[i] as number) + (w[i] as number)) | 0;
    const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    hh = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  h[0] = (h[0] as number) + a;
  h[1] = (h[1] as number) + b;
  h[2] = (h[2] as number) + c;
  h[3] = (h[3] as number) + d;
  h[4] = (h[4] as number) + e;
  h[5] = (h[5] as number) + f;
  h[6] = (h[6] as number) + g;
  h[7] = (h[7] as number) + hh;
}

/** Text ohne Zeichen, die JSON maskiert (oder maskieren könnte): Anführungszeichen, Backslash, alles außerhalb von ASCII. */
const SCHLICHT = /^[ !#-[\]-~]*$/;
const jsonText = (s: string) => (SCHLICHT.test(s) ? `"${s}"` : JSON.stringify(s));

/** Schlüssel in der Reihenfolge von `sort()`. Sind sie schon sortiert (häufig), entfällt das Sortieren. */
function sortierteSchluessel(o: Record<string, unknown>): string[] {
  const k = Object.keys(o);
  for (let i = 1; i < k.length; i++) if ((k[i - 1] as string) > (k[i] as string)) return k.sort();
  return k;
}

/** Ab dieser Länge gibt der Schreiber ein Stück weiter: lang genug für wenige Aufrufe, kurz genug für schnelle Texte. */
const STUECK = 4096;

/** Schreibt die kanonische Form stückweise nach `ziel`, damit für die Prüfsumme nie der ganze Text im Speicher steht. */
function schreibeKanonisch(wurzel: unknown, ziel: (stueck: string) => void): void {
  let puffer = '';
  const schreibe = (wert: unknown): void => {
    if (puffer.length > STUECK) {
      ziel(puffer);
      puffer = '';
    }
    if (wert === null) {
      puffer += 'null';
      return;
    }
    switch (typeof wert) {
      case 'number':
        if (!Number.isFinite(wert)) throw new RangeError(`Nicht serialisierbare Zahl: ${wert}`);
        puffer += Object.is(wert, -0) ? '0' : String(wert);
        return;
      case 'string':
        puffer += jsonText(wert);
        return;
      case 'boolean':
        puffer += wert ? 'true' : 'false';
        return;
      case 'object': {
        if (Array.isArray(wert)) {
          puffer += '[';
          for (let i = 0; i < wert.length; i++) {
            if (i > 0) puffer += ',';
            const x: unknown = wert[i];
            if (x !== undefined) schreibe(x);
            else if (i in wert) puffer += 'null';
          }
          puffer += ']';
          return;
        }
        const o = wert as Record<string, unknown>;
        let trenner = '{';
        for (const k of sortierteSchluessel(o)) {
          const x = o[k];
          if (x === undefined) continue;
          puffer += `${trenner}${jsonText(k)}:`;
          trenner = ',';
          schreibe(x);
        }
        puffer += trenner === '{' ? '{}' : '}';
        return;
      }
      default:
        throw new TypeError(`Nicht serialisierbarer Typ: ${typeof wert}`);
    }
  };
  schreibe(wurzel);
  ziel(puffer);
}

/**
 * Kanonische Serialisierung: Objekt-Schlüssel sortiert, `undefined` weggelassen, Zahlen nach
 * ECMAScript-Number::toString (in allen Engines identisch). NaN/Infinity sind verboten.
 */
export function kanonisch(wert: unknown): string {
  const stuecke: string[] = [];
  schreibeKanonisch(wert, (s) => stuecke.push(s));
  return stuecke.join('');
}

/** Prüfsumme eines Zustands oder Ergebnisses (SHA-256, hex) über die kanonische Form. */
export function pruefsumme(wert: unknown): string {
  const strom = sha256Strom();
  schreibeKanonisch(wert, strom.text);
  return strom.hex();
}
