import type { Pen } from "./pen";
import { LETTERS } from "./jamo";

/** The parts of the picture that move by themselves and don't change the game. */

const HIT_COLORS = ["#00ff00", "#00ffff", "#ffff00", "#33ccff", "#4ECDC4"];
const MISS_COLORS = ["#ff0066", "#ff3399", "#FF6B6B", "#ff0000", "#ff3366"];
const RAIN_COLORS = ["#00ff00", "#ff0066", "#00ffff", "#ffff00", "#ff3399", "#33ccff"];

/** The movement below was tuned for 60 frames a second, so time is counted in those. */
const FRAME = 1000 / 60;

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export class Explosion {
  private pieces: { x: number; y: number; vx: number; vy: number; size: number; color: string }[];
  private alpha = 1;

  constructor(x: number, y: number, isHit: boolean) {
    this.pieces = Array.from({ length: 20 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 8 + 4;
      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: Math.floor(Math.random() * 3) * 2 + 2,
        color: pick(isHit ? HIT_COLORS : MISS_COLORS),
      };
    });
  }

  /** Returns false once it has faded out. */
  update(ms: number): boolean {
    const frames = ms / FRAME;
    for (const piece of this.pieces) {
      piece.vy += 0.3 * frames;
      piece.vx *= 0.99 ** frames;
      piece.x += piece.vx * frames;
      piece.y += piece.vy * frames;
    }
    this.alpha -= 0.03 * frames;
    return this.alpha > 0;
  }

  draw(pen: Pen): void {
    for (const piece of this.pieces) {
      const x = Math.round(piece.x) - piece.size / 2;
      const y = Math.round(piece.y) - piece.size / 2;
      pen.rect(x, y, piece.size, piece.size, piece.color, this.alpha);
      pen.rect(x, y, 1, 1, "#ffffff", this.alpha);
      pen.rect(x + piece.size - 1, y + piece.size - 1, 1, 1, "#000000", this.alpha);
    }
  }
}

/** The faint letters that drift down behind the game. */
export class Rain {
  private drops: { column: number; y: number; letter: string; color: string }[] = [];

  clear(): void {
    this.drops = [];
  }

  update(ms: number, columns: number, height: number, scale: number): void {
    const frames = ms / FRAME;
    const spacing = 60 * scale;
    for (const drop of this.drops) drop.y += 0.5 * scale * frames;
    this.drops = this.drops.filter(
      (drop) => drop.y < height + spacing / 2 && drop.column < columns,
    );

    for (let column = 0; column < columns; column++) {
      if (Math.random() >= 0.01 * frames) continue;
      const isClear = this.drops.every((drop) => drop.column !== column || drop.y >= 0);
      if (!isClear) continue;
      this.drops.push({
        column,
        y: -spacing / 2,
        letter: pick(LETTERS),
        color: pick(RAIN_COLORS),
      });
    }
  }

  draw(pen: Pen, columns: number, width: number, scale: number): void {
    for (const drop of this.drops) {
      const x = ((drop.column + 0.5) / columns) * width;
      pen.text(drop.letter, x, drop.y, { size: 24 * scale, color: drop.color, alpha: 0.3 });
    }
  }
}
