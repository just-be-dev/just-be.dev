import { type Classes, type Demo, glyphs, range, type Tag } from "./engine";

/**
 * Geist Mono Highlight, by Shu. Checked by shaping `return "return"` with a copy of the font and
 * watching each lookup.
 */

const N = "▪",
  TEXT = [..."return", N, N, " ", '"', N, ..."return", N, N, '"', N];
const notes = [6, 7, 10, 17, 18, 20];
const plain = TEXT.filter((c) => c !== N);
const n = TEXT.length;
const bare = (cls: Classes = {}, tags: Tag[] = []) => [
  glyphs("c", plain, { cls, tags, n, size: "big" }),
];
const noted = (cls: Classes = {}, tags: Tag[] = [], at: number | null = null) => [
  glyphs("c", TEXT, {
    cls: { ...Object.fromEntries(notes.map((i) => [i, "blue"])), ...cls },
    tags,
    at,
    n,
    size: "big",
  }),
];
const before = [{ from: 11, text: '" before' }],
  sides = [{ from: 11, text: '" both sides' }];
const first = { from: 0, text: "no quotes" };
const sweep = [0, 3, 6, 9, 12, 15, 18, 20];

export const geist: Demo = {
  title: "Geist Mono Highlight",
  still: 4,
  fine: "Simplified: the real notes are numbers from a small trained model, not words like these. The hidden glyphs and the final swap come from running this exact line through a copy of the font.",
  steps: [
    {
      say: "Here's the same word twice. One is a keyword and one is inside a string. The font has no grammar, so how does it tell them apart?",
      frames: [bare()],
    },
    {
      say: "<b>First it takes notes.</b> Rules drop hidden glyphs behind each word, with a few hints about it. (They're blue here. You'd never see them.)",
      frames: [bare(range(0, 5, "look")), noted({}, [])],
    },
    {
      say: "<b>Then it passes them along.</b> One pass goes left to right, so the second word hears there's a quote before it. Another goes right to left, so it hears about the one after.",
      frames: [
        ...sweep.map((i) => noted(range(0, i, "look"), i >= 12 ? [first, ...before] : [], i)),
        ...[...sweep]
          .reverse()
          .map((i) =>
            noted(range(i, 20, "look"), i <= 15 ? [first, ...sides] : [first, ...before], i),
          ),
        noted({}, [first, ...sides]),
      ],
    },
    {
      say: "<b>Now each word picks a role.</b> The notes add up to an answer, and it's a guess. The site says so too.",
      frames: [
        noted({}, [
          { from: 0, text: "keyword" },
          { from: 11, text: "string" },
        ]),
      ],
    },
    {
      say: "<b>Swap in the colored twins.</b> The font has a copy of every letter for each color. The notes get blanked out and all that's left is code with syntax highlighting.",
      frames: [
        bare({ ...range(0, 5, "magenta"), ...range(7, 14, "green") }, [
          { from: 0, text: "keyword" },
          { from: 8, text: "string" },
        ]),
      ],
    },
    {
      say: '<b>Same letter, different glyph.</b> The first "r" ends up as glyph 1621 and the one in the string is glyph 1399. The color is baked into which one you get.',
      frames: [
        bare(
          {
            ...range(0, 5, "magenta"),
            ...range(7, 14, "green"),
            0: "magenta look",
            8: "green look",
          },
          [
            { from: 0, text: "1621" },
            { from: 8, text: "1399" },
          ],
        ),
      ],
    },
  ],
};
