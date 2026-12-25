import { Explosion, Rain } from "./effects";
import { isHangul } from "./jamo";
import { Pen } from "./pen";
import { MAX_LIVES, SCREEN_HEIGHT, type FallingLetter, type Round } from "./round";

export type View =
  | { name: "title" }
  | { name: "playing" | "paused"; round: Round }
  | { name: "over"; score: number; best: number; isNewBest: boolean };

/** The size of the cabinet's screen that all the lettering was laid out for. */
const DESIGN_WIDTH = 587;
/** Below this the lettering has to shrink to fit. */
const TIGHT_WIDTH = 480;

const COLUMN_WIDTH = 40;
const LETTER_SIZE = 32;

const TITLE_COLORS = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEEAD", "#D4A5A5"];
const LIFE_COLORS = [...TITLE_COLORS, "#ff0066", "#00ff00", "#00ffff", "#ffff00", "#33ccff"];

/** How long each effect lasts, in ms. */
const GROW = 200;
const FLASH = 600;
const TYPED = 1000;
const POP = 1000;
const WARNING = 2000;
const SCORE_FADE = 500;
const POWER_ON = 1000;

interface Mark {
  x: number;
  y: number;
  letter: string;
  age: number;
}

/** Draws the game, and keeps the short-lived effects that go with it. */
export class Screen {
  private readonly canvas: HTMLCanvasElement;
  private readonly pen: Pen;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private width = 0;
  private height = 0;
  private glows: Record<"calm" | "alarm" | "alert", HTMLCanvasElement> | null = null;

  private time = 0;
  private poweredOnAt = 0;
  private readonly rain = new Rain();
  private explosions: Explosion[] = [];
  private growing: Mark[] = [];
  private pops: Mark[] = [];
  private typed: { letter: string; isHit: boolean; at: number } | null = null;
  private warning: { text: string; at: number } | null = null;
  private flash: { count: number; at: number } | null = null;
  private lives: { color: string; phase: number; lostTo: string | null }[] = [];
  private pointLostAt = -Infinity;
  private isOutOfPoints = false;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    const context = this.canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser can't draw the game");
    this.pen = new Pen(context);
    container.append(this.canvas);
    this.resize(container.clientWidth, container.clientHeight);
  }

  /** Lettering scale: 1 on the desktop cabinet, less on a phone, more on a tablet. */
  private get scale(): number {
    const design = this.width < DESIGN_WIDTH ? TIGHT_WIDTH : DESIGN_WIDTH;
    const largest = this.width < DESIGN_WIDTH ? 1 : 1.6;
    return Math.min(largest, Math.max(0.4, this.width / design));
  }

  /** The score and lives, which have to stay readable however narrow the screen gets. */
  private get hudScale(): number {
    return Math.max(0.75, this.scale);
  }

  /** The falling letters stay full size on small screens, since they're what you read. */
  private get letterScale(): number {
    return Math.max(1, this.scale);
  }

  get columns(): number {
    return Math.max(1, Math.floor(this.width / (COLUMN_WIDTH * this.letterScale)));
  }

  resize(width: number, height: number): void {
    if (width === 0 || height === 0) return;
    // Three device pixels per pixel costs phones a lot and the pixel lettering doesn't need it.
    const density = Math.min(2, window.devicePixelRatio || 1);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    this.pen.context.setTransform(density, 0, 0, density, 0, 0);
    this.glows = null;
  }

  fontsChanged(): void {
    this.pen.fontsChanged();
  }

  powerOn(): void {
    this.poweredOnAt = this.time;
    this.rain.clear();
    this.clearEffects();
  }

  powerOff(): void {
    this.pen.rect(0, 0, this.width, this.height, "#000000");
  }

  newRound(): void {
    this.clearEffects();
    const colors = [...LIFE_COLORS];
    this.lives = Array.from({ length: MAX_LIVES }, () => ({
      color: colors.splice(Math.floor(Math.random() * colors.length), 1)[0],
      phase: Math.random() * Math.PI * 2,
      lostTo: null,
    }));
  }

  hit({ letter, x, y }: FallingLetter): void {
    this.typed = { letter, isHit: true, at: this.time };
    this.isOutOfPoints = false;
    this.growing.push({ letter, x: x * this.width, y: this.toPixels(y), age: 0 });
    this.explosions.push(new Explosion(x * this.width, this.toPixels(y), true));
  }

  wrong(letter: string, round: Round, lostPoints: number): void {
    this.typed = { letter, isHit: false, at: this.time };
    if (lostPoints === 0) return;

    const size = 16 * this.hudScale;
    const before = this.pen.width("SCORE ", size, "pixel");
    const number = this.pen.width(`${round.score}`, size, "pixel");
    this.pops.push({
      letter: `-${lostPoints}`,
      x: this.margin + before + number / 2,
      y: this.height - 40 * this.hudScale,
      age: 0,
    });
    this.pointLostAt = this.time;
    this.isOutOfPoints = round.score === 0;
  }

  /** A letter got through. `livesLeft` counts after losing this one. */
  miss({ letter, x }: FallingLetter, livesLeft: number): void {
    if (this.lives[livesLeft]) this.lives[livesLeft].lostTo = letter;
    this.flash = { count: MAX_LIVES - livesLeft, at: this.time };
    this.explode(x, SCREEN_HEIGHT);
  }

  explode(x: number, y: number): void {
    this.explosions.push(new Explosion(x * this.width, this.toPixels(y), false));
  }

  warn(text: string): void {
    this.warning = { text, at: this.time };
  }

  draw(view: View, ms: number): void {
    this.time += ms;
    if (view.name !== "paused") this.update(ms);

    this.drawGlow();
    this.rain.draw(this.pen, this.columns, this.width, this.letterScale);
    if (view.name === "playing" || view.name === "paused") {
      for (const letter of view.round.letters) this.drawFalling(letter);
    }
    for (const mark of this.growing) this.drawGrowing(mark);
    for (const explosion of this.explosions) explosion.draw(this.pen);

    if (view.name === "playing" || view.name === "paused") {
      this.drawScore(view.round.score);
      this.drawLives();
    }
    if (view.name === "playing") this.drawTyped();
    if (view.name === "paused") this.drawPaused();
    if (view.name === "title") this.drawTitle();
    if (view.name === "over") this.drawOver(view);
    this.drawWarning();

    const fade = 1 - (this.time - this.poweredOnAt) / POWER_ON;
    if (fade > 0) this.pen.rect(0, 0, this.width, this.height, "#000000", fade);
  }

  private get margin(): number {
    return 25 * this.hudScale;
  }

  private toPixels(y: number): number {
    return (y / SCREEN_HEIGHT) * this.height;
  }

  private clearEffects(): void {
    this.explosions = [];
    this.growing = [];
    this.pops = [];
    this.typed = null;
    this.warning = null;
    this.flash = null;
    this.pointLostAt = -Infinity;
    this.isOutOfPoints = false;
  }

  private update(ms: number): void {
    const age = (life: number) => (mark: Mark) => (mark.age += ms) < life;
    this.explosions = this.explosions.filter((explosion) => explosion.update(ms));
    this.growing = this.growing.filter(age(GROW));
    this.pops = this.pops.filter(age(POP));
    this.rain.update(ms, this.columns, this.height, this.letterScale);
  }

  /** The purple light in the middle of the tube, which pulses red after a miss. */
  private drawGlow(): void {
    this.glows ??= {
      calm: this.paintGlow("96, 0, 192", "32, 0, 64"),
      alarm: this.paintGlow("192, 0, 0", "64, 0, 0"),
      alert: this.paintGlow("255, 0, 0", "127, 0, 0"),
    };
    const { context } = this.pen;
    const elapsed = this.flash ? this.time - this.flash.at : 0;
    if (this.flash && elapsed >= this.flash.count * FLASH) this.flash = null;

    if (!this.flash) {
      context.drawImage(this.glows.calm, 0, 0, this.width, this.height);
      return;
    }
    context.drawImage(this.glows.alarm, 0, 0, this.width, this.height);
    if (this.calm.matches) return;
    context.globalAlpha = Math.sin(((elapsed % FLASH) / FLASH) * Math.PI);
    context.drawImage(this.glows.alert, 0, 0, this.width, this.height);
    context.globalAlpha = 1;
  }

  /** Painting this takes long enough to drop frames on a phone, so it's done once per size. */
  private paintGlow(inner: string, outer: string): HTMLCanvasElement {
    const glow = document.createElement("canvas");
    glow.width = Math.ceil(this.width);
    glow.height = Math.ceil(this.height);
    const context = glow.getContext("2d")!;
    const x = glow.width / 2;
    const y = glow.height / 2;
    const reach = Math.hypot(x, y);

    context.fillStyle = "#000000";
    context.fillRect(0, 0, glow.width, glow.height);
    for (let layer = 0; layer < 4; layer++) {
      const [middle, middleEdge, edge] = layer === 0 ? [0.25, 0.15, 0.3] : [0.06, 0.03, 0.08];
      const gradient = context.createRadialGradient(x, y, 0, x, y, reach * (1.4 - layer * 0.15));
      gradient.addColorStop(0, `rgba(${inner}, ${middle})`);
      gradient.addColorStop(0.85, `rgba(${outer}, ${middleEdge})`);
      gradient.addColorStop(1, `rgba(0, 0, 0, ${edge})`);
      context.fillStyle = gradient;
      context.beginPath();
      const bulge = 1.2 - layer * 0.015;
      context.ellipse(x, y, x * bulge, y * bulge, 0, 0, Math.PI * 2);
      context.fill();
    }
    return glow;
  }

  private drawFalling({ letter, x, y }: FallingLetter): void {
    const size = LETTER_SIZE * this.letterScale;
    this.drawNeon(letter, x * this.width, this.toPixels(y), size, "#ffffff");
  }

  private drawGrowing({ letter, x, y, age }: Mark): void {
    const progress = 1 - (1 - Math.min(1, age / GROW)) ** 3;
    const size = (LETTER_SIZE + progress * 48) * this.letterScale;
    const other = Math.round(255 * (1 - progress));
    this.drawNeon(letter, x, y, size, `rgb(${other}, 255, ${other})`);
  }

  private drawNeon(letter: string, x: number, y: number, size: number, color: string): void {
    this.pen.text(letter, x, y, { size: size + 4, color, alpha: 0.31 });
    this.pen.text(letter, x, y, { size: size + 2, color, alpha: 0.47 });
    this.pen.text(letter, x, y, { size, color });
    this.pen.text(letter, x, y, { size: size * 0.9, color: "#ffffff", alpha: 0.7 });
  }

  private drawScore(score: number): void {
    const size = 16 * this.hudScale;
    const recovered = Math.min(1, (this.time - this.pointLostAt) / SCORE_FADE);
    const green = this.isOutOfPoints ? 0 : Math.round(255 * recovered);
    this.pen.text(`SCORE ${score}`, this.margin, this.height - 28 * this.hudScale, {
      size,
      color: `rgb(${255 - green}, ${green}, 0)`,
      font: "pixel",
      align: "left",
    });
    for (const pop of this.pops) {
      this.pen.text(pop.letter, pop.x, pop.y - pop.age * 0.06, {
        size,
        color: "#ff0000",
        alpha: 1 - pop.age / POP,
        font: "pixel",
      });
    }
  }

  private drawLives(): void {
    const scale = this.hudScale;
    this.lives.forEach(({ color, phase, lostTo }, i) => {
      const x = this.width - (90 - i * 35) * scale;
      const bob = lostTo ? 0 : Math.sin(this.time / 400 + phase) * 3;
      const y = this.height - (30 - bob) * scale;
      const mark = lostTo ?? "\u25CF";
      const size = 32 * scale;
      this.pen.text(mark, x + 2, y + 2, { size, color: "#000000", alpha: 0.4 });
      this.pen.text(mark, x, y, { size, color: lostTo ? "#ff0000" : color });
    });
  }

  private drawTyped(): void {
    if (!this.typed) return;
    const alpha = 1 - (this.time - this.typed.at) / TYPED;
    if (alpha <= 0) {
      this.typed = null;
      return;
    }

    const { letter, isHit } = this.typed;
    const color = isHit ? "#00ff00" : "#ff0066";
    const font = isHangul(letter) ? "korean" : "pixel";
    const size = 50 * this.hudScale;
    const x = this.width / 2;
    const y = this.height - 50 * this.hudScale;
    this.pen.text(letter, x, y, { size: size + 6, color, alpha: alpha * 0.3, font });
    this.pen.text(letter, x, y, { size: size + 3, color, alpha: alpha * 0.6, font });
    this.pen.text(letter, x, y, { size, color, alpha, font });
    this.pen.text(letter, x, y, { size: size * 0.9, color: "#ffffff", alpha: alpha * 0.7, font });
  }

  private drawTitle(): void {
    this.drawWave("한글 HERO", this.height / 2 - 20 * this.scale, (char) =>
      isHangul(char) ? "system" : "pixel",
    );
    this.drawPrompt("PLAY", this.height / 2 + 90 * this.scale);
  }

  private drawPaused(): void {
    this.pen.rect(0, 0, this.width, this.height, "#000000", 0.4);
    this.drawWave("일시정지", this.height / 2, () => "korean");
    this.drawPrompt("RESUME", this.height / 2 + 80 * this.scale);
  }

  private drawOver({ score, best, isNewBest }: Extract<View, { name: "over" }>): void {
    const { scale, pulse } = this;
    const x = this.width / 2;
    const middle = this.height / 2;
    const line = (text: string, y: number, size: number, glow: string) => {
      const style = { font: "pixel", alpha: pulse } as const;
      this.pen.text(text, x, y, {
        ...style,
        size: size + 2 * scale,
        color: glow,
        alpha: pulse / 2,
      });
      this.pen.text(text, x, y, { ...style, size, color: "#ffffff" });
    };
    line("GAME OVER", middle - 30 * scale, 40 * scale, "#ff0066");
    line(`FINAL SCORE: ${score}`, middle + 22 * scale, 24 * scale, "#00ff00");
    if (best > 0) {
      this.pen.text(isNewBest ? "NEW BEST!" : `BEST: ${best}`, x, middle + 54 * scale, {
        size: 14 * scale,
        color: isNewBest ? "#ffff00" : "#96CEB4",
        font: "pixel",
      });
    }
    this.drawPrompt("TRY AGAIN", middle + 96 * scale);
  }

  private get pulse(): number {
    return this.calm.matches ? 1 : 0.65 + 0.35 * Math.sin(this.time / 220);
  }

  /** Big letters in different colors, bobbing one after the other. */
  private drawWave(
    text: string,
    y: number,
    fontOf: (char: string) => "system" | "korean" | "pixel",
  ) {
    const { scale } = this;
    const size = 60 * scale;
    const gap = 5 * scale;
    const chars = [...text].map((char) => {
      const font = fontOf(char);
      return { char, font, width: this.pen.width(char, size, font) };
    });
    let x = (this.width - chars.reduce((sum, { width }) => sum + width + gap, -gap)) / 2;

    chars.forEach(({ char, font, width }, i) => {
      const color = TITLE_COLORS[i % TITLE_COLORS.length];
      const bob = this.calm.matches ? 0 : Math.sin(this.time / 600 + i * 0.5) * 20 * scale;
      const center = x + width / 2;
      for (let offset = 3; offset >= 1; offset--) {
        const glow = { size, font, color, alpha: 0.6 };
        this.pen.text(char, center, y + bob - offset, glow);
        this.pen.text(char, center, y + bob + offset, glow);
        this.pen.text(char, center - offset, y + bob, glow);
        this.pen.text(char, center + offset, y + bob, glow);
      }
      this.pen.text(char, center, y + bob, { size, font, color });
      x += width + gap;
    });
  }

  /** "PRESS 시작 TO PLAY", with 시작 drawn as the cabinet's button. */
  private drawPrompt(action: string, y: number): void {
    const { scale, pulse: alpha } = this;
    const size = 20 * scale;
    const height = 30 * scale;
    const radius = 6 * scale;
    const before = this.pen.width("PRESS ", size, "pixel");
    const after = this.pen.width(` TO ${action}`, size, "pixel");
    const button = this.pen.width("시작", size, "system", true) + 20 * scale;
    const left = (this.width - before - button - after) / 2;
    const top = y - height / 2;

    const words = { size, color: "#ffffff", alpha, font: "pixel", align: "left" } as const;
    this.pen.text("PRESS ", left, y, words);
    this.pen.text(` TO ${action}`, left + before + button, y, words);

    const x = left + before;
    this.pen.roundedRect(x, top + 4 * scale, button, height, radius, "#2c844c", alpha);
    this.pen.roundedRect(x, top, button, height, radius, "#4ade80", alpha);
    this.pen.roundedRect(x, top, button, height * 0.4, radius, "#ffffff", alpha * 0.16);
    this.pen.text("시작", x + button / 2, y, {
      size,
      color: "#ffffff",
      alpha,
      font: "system",
      isBold: true,
    });
  }

  private drawWarning(): void {
    if (!this.warning) return;
    const progress = (this.time - this.warning.at) / WARNING;
    if (progress >= 1) {
      this.warning = null;
      return;
    }

    // Fade in, hold, then blink three times on the way out.
    const blink = (((progress - 0.6) / 0.4) * 3) % 1;
    const alpha = progress > 0.6 ? (blink > 0.5 ? 1 : 0.2) : Math.min(1, progress * 10);
    const size = 16 * this.scale;
    const lineHeight = 25 * this.scale;
    const lines = this.wrap(this.warning.text, size, this.width * 0.8);
    lines.forEach((text, i) => {
      const y = this.height * 0.23 + (i - (lines.length - 1) / 2) * lineHeight;
      const style = { size, alpha, font: "pixel" } as const;
      this.pen.text(text, this.width / 2 + 2, y + 2, { ...style, color: "#000000" });
      this.pen.text(text, this.width / 2, y, { ...style, color: "#ffeead" });
    });
  }

  private wrap(text: string, size: number, width: number): string[] {
    const lines: string[] = [];
    for (const word of text.split(" ")) {
      const line = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length > 0 && this.pen.width(line, size, "pixel") <= width) {
        lines[lines.length - 1] = line;
      } else {
        lines.push(word);
      }
    }
    return lines;
  }
}
