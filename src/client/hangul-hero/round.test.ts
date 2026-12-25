import { describe, expect, test } from "bun:test";
import { LETTERS } from "./jamo";
import { difficultyAt, MAX_LIVES, Round, SCREEN_HEIGHT } from "./round";

const MINUTE = 60_000;

/** Run a round in small steps, the way the game does, until `ms` have passed. */
function play(round: Round, ms: number, onStep?: () => void): void {
  for (let passed = 0; passed < ms; passed += 10) {
    round.tick(10);
    onStep?.();
  }
}

/** A letter that isn't on the screen. */
function absentLetter(round: Round): string {
  return LETTERS.find((letter) => round.letters.every((falling) => falling.letter !== letter))!;
}

describe("Round", () => {
  test("waits a moment, then drops one letter", () => {
    const round = new Round(10);
    play(round, 1900);
    expect(round.letters).toHaveLength(0);
    play(round, 200);
    expect(round.letters).toHaveLength(1);
    expect(LETTERS).toContain(round.letters[0].letter);
    expect(round.letters[0].x).toBeWithin(0, 1);
  });

  test("scores a hit and takes the letter away", () => {
    const round = new Round(10);
    play(round, 2500);
    const [target] = round.letters;
    expect(round.press(target.letter)).toEqual({ hit: target });
    expect(round.score).toBe(10);
    expect(round.letters).toHaveLength(0);
  });

  test("hits the lowest of two matching letters", () => {
    const round = new Round(10);
    const high = { letter: "ㄱ", x: 0.5, y: 100, speed: 60 };
    const low = { letter: "ㄱ", x: 0.2, y: 300, speed: 60 };
    round.letters = [high, low];
    expect(round.press("ㄱ")).toEqual({ hit: low });
    expect(round.letters).toEqual([high]);
  });

  test("takes a point for a wrong letter but never goes below zero", () => {
    const round = new Round(10);
    play(round, 2500);
    expect(round.press(absentLetter(round))).toEqual({ hit: null, lostPoints: 0 });
    expect(round.score).toBe(0);
    round.press(round.letters[0].letter);
    expect(round.press("ㄱ")).toEqual({ hit: null, lostPoints: 1 });
    expect(round.score).toBe(9);
  });

  test("costs a life for each letter that lands, and ends after the last one", () => {
    const round = new Round(10);
    const missed: string[] = [];
    play(round, 2 * MINUTE);
    expect(round.isOver).toBe(true);
    expect(round.lives).toBe(0);

    const another = new Round(10);
    while (!another.isOver) missed.push(...another.tick(10).map(({ letter }) => letter));
    expect(missed).toHaveLength(MAX_LIVES);
  });

  test("doesn't lose more lives than there are when letters land together", () => {
    const round = new Round(10);
    round.letters = Array.from({ length: 5 }, () => ({
      letter: "ㄱ",
      x: 0.5,
      y: SCREEN_HEIGHT - 1,
      speed: 100,
    }));
    expect(round.tick(50)).toHaveLength(MAX_LIVES);
    expect(round.lives).toBe(0);
  });

  test("ignores time and letters once it's over", () => {
    const round = new Round(10);
    round.score = 50;
    round.lives = 0;
    expect(round.tick(10_000)).toEqual([]);
    expect(round.press("ㄱ")).toEqual({ hit: null, lostPoints: 0 });
    expect(round.score).toBe(50);
  });

  test("a letter takes the same time to fall whatever the frame rate", () => {
    const landsAfter = (step: number) => {
      const round = new Round(10, () => 0);
      let elapsed = 0;
      while (round.lives === MAX_LIVES) {
        round.tick(step);
        elapsed += step;
      }
      return elapsed;
    };
    expect(Math.abs(landsAfter(1000 / 120) - landsAfter(1000 / 30))).toBeLessThan(80);
  });

  test("keeps letters that fall together from overlapping", () => {
    const round = new Round(4);
    play(round, 10 * MINUTE, () => {
      const tops = round.letters.filter((letter) => letter.y < 30);
      expect(new Set(tops.map((letter) => letter.x)).size).toBe(tops.length);
      // Play perfectly, so the round lasts.
      for (const letter of round.letters.filter(({ y }) => y > 300)) round.press(letter.letter);
    });
    expect(round.lives).toBe(MAX_LIVES);
  });
});

describe("difficultyAt", () => {
  test("starts with one slow letter and builds up to a limit", () => {
    expect(difficultyAt(0)).toEqual({ speed: 60, letters: 1 });
    expect(difficultyAt(2 * MINUTE)).toEqual({ speed: 120, letters: 3 });
    expect(difficultyAt(60 * MINUTE)).toEqual({ speed: 240, letters: 5 });
  });
});
