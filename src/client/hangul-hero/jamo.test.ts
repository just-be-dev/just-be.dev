import { describe, expect, test } from "bun:test";
import { KEYS, LETTERS, newKeystrokes, toKeystrokes } from "./jamo";

describe("toKeystrokes", () => {
  test("leaves single letters alone", () => {
    expect(toKeystrokes("ㄱ")).toEqual(["ㄱ"]);
    expect(toKeystrokes("a!")).toEqual(["a", "!"]);
  });

  test("breaks a syllable into the letters pressed to type it", () => {
    expect(toKeystrokes("한글")).toEqual(["ㅎ", "ㅏ", "ㄴ", "ㄱ", "ㅡ", "ㄹ"]);
    expect(toKeystrokes("과")).toEqual(["ㄱ", "ㅗ", "ㅏ"]);
    expect(toKeystrokes("닭")).toEqual(["ㄷ", "ㅏ", "ㄹ", "ㄱ"]);
  });

  test("splits letters that take two presses but not ones typed with shift", () => {
    expect(toKeystrokes("ㅢ")).toEqual(["ㅡ", "ㅣ"]);
    expect(toKeystrokes("ㄲ")).toEqual(["ㄲ"]);
  });
});

describe("newKeystrokes", () => {
  test("plays only what was added to a syllable", () => {
    expect(newKeystrokes(["ㄱ"], "가")).toEqual(["ㅏ"]);
    expect(newKeystrokes(["ㄱ", "ㅏ"], "각")).toEqual(["ㄱ"]);
    expect(newKeystrokes(["ㅗ"], "ㅘ")).toEqual(["ㅏ"]);
  });

  test("follows a final consonant that moves to the next syllable", () => {
    expect(newKeystrokes(["ㄱ", "ㅏ", "ㄱ"], "가가")).toEqual(["ㅏ"]);
    expect(newKeystrokes(["ㄱ", "ㅏ", "ㄱ"], "가")).toEqual(["ㅏ"]);
  });

  test("plays the same letter twice in a row", () => {
    expect(newKeystrokes(["ㄱ"], "ㄱ")).toEqual(["ㄱ"]);
    expect(newKeystrokes(["ㅏ"], "ㅏ")).toEqual(["ㅏ"]);
  });

  test("plays everything when the text starts over", () => {
    expect(newKeystrokes(["ㄴ"], "ㅏ")).toEqual(["ㅏ"]);
    expect(newKeystrokes([], "가")).toEqual(["ㄱ", "ㅏ"]);
  });
});

describe("KEYS", () => {
  test("has a key for every letter that falls, once each", () => {
    const letters = KEYS.map((key) => key.letter);
    expect(new Set(letters).size).toBe(letters.length);
    for (const letter of LETTERS) expect(letters).toContain(letter);
  });

  test("keeps every key on the keyboard and apart from its neighbors", () => {
    for (const key of KEYS) {
      expect(key.x).toBeWithin(0, 9.01);
      expect(key.padX).toBeWithin(0, 4.01);
      for (const other of KEYS) {
        if (other === key || other.row !== key.row) continue;
        expect(Math.abs(other.x - key.x)).toBeGreaterThanOrEqual(1);
        if (other.hand === key.hand) {
          expect(Math.abs(other.padX - key.padX)).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });
});
