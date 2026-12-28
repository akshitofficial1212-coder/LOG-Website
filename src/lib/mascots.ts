export type MascotKind = 'lion' | 'owl' | 'fox';

export interface MascotSpec {
  kind: MascotKind;
  name: string;
  line: string;
  src: string;
  /** height / width of the shipped WebP asset, so every <img> has an intrinsic size */
  ratio: number;
  width: number;
  height: number;
}

export const MASCOTS: Record<MascotKind, MascotSpec> = {
  lion: {
    kind: 'lion',
    name: 'Arial',
    line: 'Steady and brave — keeps the streak alive.',
    src: '/assets/mascots/lion.webp',
    ratio: 548 / 384,
    width: 384,
    height: 548,
  },
  owl: {
    kind: 'owl',
    name: 'Voxx',
    line: 'Remembers everything — great at the passport.',
    src: '/assets/mascots/owl.webp',
    ratio: 522 / 384,
    width: 384,
    height: 522,
  },
  fox: {
    kind: 'fox',
    name: 'Cube',
    line: 'Quick with words — loves a new memory.',
    src: '/assets/mascots/fox.webp',
    ratio: 633 / 384,
    width: 384,
    height: 633,
  },
};

export const MASCOT_KINDS: MascotKind[] = ['lion', 'owl', 'fox'];

export function isMascotKind(v: unknown): v is MascotKind {
  return v === 'lion' || v === 'owl' || v === 'fox';
}

export function resolveMascot(kind: unknown): MascotSpec {
  return isMascotKind(kind) ? MASCOTS[kind] : MASCOTS.fox;
}
