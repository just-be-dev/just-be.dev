import { describe, expect, test } from "bun:test";
import { nearestKey } from "./keypad";

const key = (letter: string, left: number, top = 0) => ({
  letter,
  left,
  top,
  width: 36,
  height: 48,
});
const keys = [key("ㅂ", 0), key("ㅈ", 40), key("ㅁ", 20, 52)];

describe("nearestKey", () => {
  test("finds the key under the touch", () => {
    expect(nearestKey(keys, 10, 10)?.letter).toBe("ㅂ");
    expect(nearestKey(keys, 41, 47)?.letter).toBe("ㅈ");
  });

  test("gives the gap between two keys to the closer one", () => {
    expect(nearestKey(keys, 37, 10)?.letter).toBe("ㅂ");
    expect(nearestKey(keys, 39, 10)?.letter).toBe("ㅈ");
  });

  test("forgives a touch just past the edge but not one far from any key", () => {
    expect(nearestKey(keys, 5, 75)?.letter).toBe("ㅁ");
    expect(nearestKey(keys, 130, 10)).toBeNull();
  });
});
