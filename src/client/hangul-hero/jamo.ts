/** The letters the game drops: the basic consonants and vowels, one keystroke each. */
export const LETTERS = [..."ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ"];

export function isHangul(char: string): boolean {
  return /[\u3131-\u3163\uAC00-\uD7A3]/.test(char);
}

const SYLLABLE_START = 0xac00;
const SYLLABLE_END = 0xd7a3;
const INITIALS = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"];
const VOWELS = [..."ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"];
const FINALS = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];

/** Letters that take two keystrokes to type. */
const COMPOUNDS: Record<string, string> = {
  ㄳ: "ㄱㅅ",
  ㄵ: "ㄴㅈ",
  ㄶ: "ㄴㅎ",
  ㄺ: "ㄹㄱ",
  ㄻ: "ㄹㅁ",
  ㄼ: "ㄹㅂ",
  ㄽ: "ㄹㅅ",
  ㄾ: "ㄹㅌ",
  ㄿ: "ㄹㅍ",
  ㅀ: "ㄹㅎ",
  ㅄ: "ㅂㅅ",
  ㅘ: "ㅗㅏ",
  ㅙ: "ㅗㅐ",
  ㅚ: "ㅗㅣ",
  ㅝ: "ㅜㅓ",
  ㅞ: "ㅜㅔ",
  ㅟ: "ㅜㅣ",
  ㅢ: "ㅡㅣ",
};

/**
 * Break text into the letters someone pressed to type it, so "과" is ㄱ, ㅗ, ㅏ.
 * Anything that isn't Hangul comes back as it is.
 */
export function toKeystrokes(text: string): string[] {
  return [...text].flatMap((char) => {
    const code = char.charCodeAt(0);
    if (code < SYLLABLE_START || code > SYLLABLE_END) return [...(COMPOUNDS[char] ?? char)];

    const index = code - SYLLABLE_START;
    const letters = [
      INITIALS[Math.floor(index / 588)],
      VOWELS[Math.floor((index % 588) / 28)],
      FINALS[index % 28],
    ];
    return letters.flatMap((letter) => [...(COMPOUNDS[letter] ?? letter)]);
  });
}

/**
 * Korean input methods build a syllable up in place, so after ㄱ the next input can be "가"
 * rather than ㅏ. Given the letters already played, return only the ones after them.
 */
export function newKeystrokes(played: string[], text: string): string[] {
  const typed = toKeystrokes(text);
  for (let shared = Math.min(played.length, typed.length - 1); shared > 0; shared--) {
    const end = played.slice(-shared);
    if (end.every((letter, i) => letter === typed[i])) return typed.slice(shared);
  }
  return typed;
}

export interface Key {
  letter: string;
  row: number;
  /** Which thumb gets it: consonants on the left, vowels on the right. */
  hand: "left" | "right";
  /** Left edge, in key widths, with both hands together as one ten key wide keyboard. */
  x: number;
  /** Left edge, in key widths, when each hand has its own five key wide pad. */
  padX: number;
}

/**
 * The two-set layout (두벌식) used by phones and computers in Korea, so what you learn here
 * carries over to a real keyboard.
 */
const ROWS: { left: string; right: string; indent: number; leftIndent: number }[] = [
  { left: "ㅂㅈㄷㄱㅅ", right: "ㅛㅕㅑㅐㅔ", indent: 0, leftIndent: 0 },
  { left: "ㅁㄴㅇㄹㅎ", right: "ㅗㅓㅏㅣ", indent: 0.5, leftIndent: 0 },
  { left: "ㅋㅌㅊㅍ", right: "ㅠㅜㅡ", indent: 1.5, leftIndent: 0.5 },
];

export const KEYS: Key[] = ROWS.flatMap(({ left, right, indent, leftIndent }, row) => [
  ...[...left].map((letter, i) => ({
    letter,
    row,
    hand: "left" as const,
    x: indent + i,
    padX: leftIndent + i,
  })),
  ...[...right].map((letter, i) => ({
    letter,
    row,
    hand: "right" as const,
    x: indent + left.length + i,
    padX: (5 - right.length) / 2 + i,
  })),
]);
