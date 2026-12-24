import { type Classes, type Demo, glyphs, line, range, type Tag } from "./engine";

/**
 * Stet, by Jannik Jung. The glyph names are what "utilize it" really turns into when you shape it
 * with Stet Regular.
 */

const T = "utilize it",
  n = 10;
const row = (cls: Classes = {}, tags: Tag[] = [], at: number | null = null) =>
  glyphs("t", T, { cls, tags, at, n, size: "big" });
const use = { from: 0, text: "use", cls: "red" };
const info = (a: string, b: string) => [line(a), line(b)];

export const stet: Demo = {
  title: "Stet",
  still: 3,
  fine: "Simplified: only the one rule is shown. The glyph names come from running this text through the font.",
  steps: [
    {
      say: 'Stet has a list of phrases it would rather you didn\'t use. "Utilize" is on it.',
      frames: [[row(), ...info("", "")]],
    },
    {
      say: "<b>A rule looks for the whole word.</b> It's just seven glyphs in a row: u, t, i, l, i, z, e.",
      frames: Array.from({ length: 7 }, (_, i) => [
        row(range(0, i, "look"), [], i),
        ...info("", ""),
      ]),
    },
    {
      say: '<b>Each letter gets swapped for a crossed-out twin.</b> Their names in the font end in ".s", and the line through the word is part of them.',
      frames: Array.from({ length: 7 }, (_, i) => [
        row({ ...range(0, 6, "look"), ...range(0, i, "strike look") }),
        ...info("", ""),
      ]).concat([[row(range(0, 6, "strike")), ...info("u.s t.s i.s l.s i.s z.s e.s", "")]]),
    },
    {
      say: '<b>Then it adds one more glyph.</b> It\'s the word "use", drawn up above the line. It has no width, so nothing after it moves.',
      frames: [
        [
          row(range(0, 6, "strike"), [use]),
          ...info("u.s t.s i.s l.s i.s z.s e.s", "<b class='miss'>note223</b>"),
        ],
      ],
    },
    {
      say: '<b>Your text never changed.</b> The edit is only in the drawing. Copy it and you get "utilize it" right back.',
      frames: [
        [
          row(range(0, 6, "strike"), [use]),
          ...info(
            "<i>typed</i>   utilize it",
            "<i>copied</i>  <span class='sel'>utilize it</span>",
          ),
        ],
      ],
    },
  ],
};
