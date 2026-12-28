import type { Encoding } from './model';

export const ENCODINGS: Record<Encoding, string> = {
  'utf-8': 'UTF-8',
  'utf-8-bom': 'UTF-8 mit BOM',
  'utf-16le': 'UTF-16 LE',
  'windows-1252': 'Windows-1252 (ANSI)',
};

let ansi: Map<string, number> | undefined;
function ansiBytes(): Map<string, number> {
  if (!ansi) {
    const text = new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 256 }, (_, i) => i));
    ansi = new Map([...text].map((c, i) => [c, i]));
  }
  return ansi;
}

/** Encodes a text. `missing` lists the characters that were replaced by a question mark. */
export function encode(text: string, encoding: Encoding): { bytes: Uint8Array<ArrayBuffer>; missing: string[] } {
  if (encoding === 'windows-1252') {
    const known = ansiBytes();
    const missing = new Set<string>();
    const bytes: number[] = [];
    for (const c of text) {
      const byte = known.get(c);
      if (byte === undefined) missing.add(c);
      bytes.push(byte ?? 0x3f);
    }
    return { bytes: Uint8Array.from(bytes), missing: [...missing] };
  }
  if (encoding === 'utf-16le') {
    const bytes = new Uint8Array(2 + text.length * 2);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, 0xfeff, true);
    for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i), true);
    return { bytes, missing: [] };
  }
  return { bytes: new TextEncoder().encode((encoding === 'utf-8-bom' ? '\uFEFF' : '') + text), missing: [] };
}

export type InputEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1252';

export function detectEncoding(bytes: Uint8Array): InputEncoding {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return 'utf-8';
  } catch {
    return 'windows-1252';
  }
}

export const decode = (bytes: Uint8Array, encoding: InputEncoding): string => new TextDecoder(encoding).decode(bytes);
