import { LETTERS } from "./jamo";

/**
 * The rules of one game, from the first letter to the last life. Nothing in here knows about
 * the screen, sound or input: call tick() as time passes and press() for each letter typed.
 *
 * Heights are in units of a 440 unit tall screen, whatever size it's drawn at, so a letter
 * takes as long to fall on a phone as it does on a big screen.
 */
export const SCREEN_HEIGHT = 440;
export const MAX_LIVES = 3;

/** Letters start just above the top edge. */
const START_Y = -30;
/** Units per second. */
const FIRST_SPEED = 60;
const TOP_SPEED = 240;
const SPEED_PER_MINUTE = 30;

const MOST_LETTERS_AT_ONCE = 5;
/** Time to get your bearings before the first letter, in ms. */
const FIRST_LETTER_DELAY = 2000;
const LETTER_GAP = 500;
/** Don't drop a letter where another one is still this close to the top. */
const CLEARANCE = 60;

const HIT_POINTS = 10;
const WRONG_POINTS = 1;

export interface FallingLetter {
  letter: string;
  /** Centre of the letter's column, from 0 (left edge) to 1 (right edge). */
  x: number;
  y: number;
  speed: number;
}

export type Press = { hit: FallingLetter } | { hit: null; lostPoints: number };

export function difficultyAt(elapsed: number): { speed: number; letters: number } {
  const minutes = elapsed / 60_000;
  return {
    speed: Math.min(TOP_SPEED, FIRST_SPEED + minutes * SPEED_PER_MINUTE),
    letters: Math.min(MOST_LETTERS_AT_ONCE, 1 + Math.floor(minutes)),
  };
}

export class Round {
  score = 0;
  lives = MAX_LIVES;
  letters: FallingLetter[] = [];
  /** How many columns fit on the screen. Set again when the screen changes size. */
  columns: number;
  private elapsed = 0;
  private nextLetterAt = FIRST_LETTER_DELAY;
  private readonly random: () => number;

  constructor(columns: number, random: () => number = Math.random) {
    this.columns = columns;
    this.random = random;
  }

  get isOver(): boolean {
    return this.lives <= 0;
  }

  /** Move time on and return the letters that reached the bottom, each of which cost a life. */
  tick(ms: number): FallingLetter[] {
    if (this.isOver) return [];
    this.elapsed += ms;

    for (const letter of this.letters) letter.y += (letter.speed * ms) / 1000;
    const missed = this.letters.filter((letter) => letter.y >= SCREEN_HEIGHT).slice(0, this.lives);
    this.letters = this.letters.filter((letter) => letter.y < SCREEN_HEIGHT);
    this.lives -= missed.length;

    if (!this.isOver) this.dropLetter();
    return missed;
  }

  /** Play a letter. It hits the lowest match, or costs a point if there isn't one. */
  press(letter: string): Press {
    if (this.isOver) return { hit: null, lostPoints: 0 };

    const matches = this.letters.filter((falling) => falling.letter === letter);
    if (matches.length === 0) {
      const lostPoints = Math.min(this.score, WRONG_POINTS);
      this.score -= lostPoints;
      return { hit: null, lostPoints };
    }

    const hit = matches.reduce((lowest, match) => (match.y > lowest.y ? match : lowest));
    this.letters = this.letters.filter((falling) => falling !== hit);
    this.score += HIT_POINTS;
    return { hit };
  }

  private dropLetter(): void {
    const { speed, letters } = difficultyAt(this.elapsed);
    if (this.letters.length >= letters || this.elapsed < this.nextLetterAt) return;

    this.letters.push({ letter: this.pick(LETTERS), x: this.pickColumn(), y: START_Y, speed });
    this.nextLetterAt = this.elapsed + LETTER_GAP;
  }

  private pickColumn(): number {
    const width = 1 / this.columns;
    const all = Array.from({ length: this.columns }, (_, i) => (i + 0.5) * width);
    const clear = all.filter((x) =>
      this.letters.every(
        (letter) => letter.y > START_Y + CLEARANCE || Math.abs(letter.x - x) > width / 2,
      ),
    );
    return this.pick(clear.length > 0 ? clear : all);
  }

  private pick<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }
}
