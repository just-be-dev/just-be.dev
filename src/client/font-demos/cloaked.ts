import { type Demo, type GlyphOptions, glyphs, line, range, type Row, type Tag } from "./engine";

/** Cloaked Sans PII. Points and neuron numbers are from Cloaked's own page. */

const Q = "Will you",
  N = "Will Smith";
const both = (q: GlyphOptions = {}, n: GlyphOptions = {}, extra: Row[] = []): Row[] => [
  glyphs("q", Q, { n: 10, size: "big", ...q }),
  glyphs("n", N, { n: 10, size: "big", ...n }),
  ...extra,
];
const will: Tag = { from: 0, text: "+4" };
const next: Tag = { from: 5, text: "+1 +1" };
const w = { 0: "mark" },
  s = { 0: "mark", 5: "mark" };
const scan = (count: number, frame: (i: number) => Row[]) =>
  Array.from({ length: count }, (_, i) => frame(i));
const score = (a: string, b: string) => [line(""), line(a), line(b)];
const rows = (upTo: number, pick: boolean) =>
  [
    ["no ", "no ", "-1"],
    ["yes", "no ", " 0"],
    ["no ", "yes", " 0"],
    ["yes", "yes", "+1"],
  ].map(([cap, last, total], i) => {
    const text = `${cap}       ${last}         ${i <= upTo ? total : "  "}`;
    return line(
      i === 3 && pick
        ? `<span class="invhit">${text} ◄</span>`
        : i <= upTo
          ? text
          : `<i>${text}</i>`,
    );
  });
const table = (upTo: number, pick = false) => [
  line("<b>Next word is...</b>"),
  line("<b>capital   last name   total</b>"),
  ...rows(upTo, pick),
];
const net = () => {
  const dots = [];
  for (let i = 0; i < 862; i++)
    dots.push(
      i === 335
        ? "<s class='sp'></s><s></s>"
        : `<s${i === 331 || i === 499 ? " class='on'" : ""}></s>`,
    );
  return line(`<span class="fd-net">${dots.join("")}</span>`, true);
};

export const cloaked: Demo = {
  title: "Cloaked Sans PII",
  still: 5,
  fine: "Simplified: this is one neuron. The points come from Cloaked's page, but the 4 rolls a few clues into one and a rare clue is left out. Where the marks sit, and counting 0 as off, are assumptions.",
  steps: [
    {
      say: 'Here are two bits of text. Both start with "Will", but only one of them is a name. The font has to work out which.',
      frames: [both()],
    },
    {
      say: "<b>The first rules look for clues.</b> \"Will\" is on a list of first names, so the font swaps the W for a marked copy. It's worth 4 points. (You'd never see the marks. They're only drawn here.)",
      frames: [
        ...scan(5, (i) =>
          both({ cls: range(0, i, "look"), at: i }, { cls: range(0, i, "look"), at: i }),
        ),
        both({ cls: w, tags: [will] }, { cls: w, tags: [will] }),
      ],
    },
    {
      say: '<b>Then they check the next word.</b> "Smith" has a capital, and it\'s on a list of last names. That\'s two more clues. "you" gets nothing.',
      frames: [
        ...scan(5, (i) =>
          both(
            {
              cls: { ...w, ...range(5, Math.min(7, 5 + i), "look") },
              tags: [will],
              at: Math.min(7, 5 + i),
            },
            { cls: { ...w, ...range(5, 5 + i, "look") }, tags: [will], at: 5 + i },
          ),
        ),
        both({ cls: w, tags: [will] }, { cls: s, tags: [will, next] }),
      ],
    },
    {
      say: '<b>A neuron is just a score.</b> Add up the points, take away 5, and see if anything\'s left. "Will you" comes up short. "Will Smith" makes it, so the neuron fires.',
      frames: [
        both(
          { cls: w, tags: [will] },
          { cls: s, tags: [will, next] },
          score("you    <i>...</i>", "Smith  <i>...</i>"),
        ),
        both(
          { cls: w, tags: [will] },
          { cls: s, tags: [will, next] },
          score("you    4     - 5 = <b class='miss'>-1 off</b>", "Smith  <i>...</i>"),
        ),
        both(
          { cls: w, tags: [will] },
          { cls: s, tags: [will, next] },
          score(
            "you    4     - 5 = <b class='miss'>-1 off</b>",
            "Smith  4+1+1 - 5 = <b class='hit'>+1 fires</b>",
          ),
        ),
      ],
    },
    {
      say: "<b>But a font can't add.</b> So the math gets done ahead of time, when the font is built. There are only so many combinations of clues. Try them all and keep the ones that fire.",
      frames: [table(-1), table(0), table(1), table(2), table(3), table(3, true)],
    },
    {
      say: '<b>Now the neuron is a find and replace.</b> "Will", then a capital, then a known last name? Swap in the "fired" glyph. No math needed. That\'s the whole trick.',
      frames: [
        both({ cls: w, tags: [will], at: 0 }, { cls: s, tags: [will, next], at: 0 }),
        both(
          { cls: { ...w, ...range(1, 5, "look") }, tags: [will], at: 5 },
          { cls: { ...s, ...range(1, 4, "look") }, tags: [will, next], at: 5 },
        ),
        both(
          { cls: w, tags: [{ from: 0, text: "no match" }] },
          { cls: { ...s, 0: "on" }, tags: [{ from: 0, text: "fired!", cls: "on" }] },
        ),
      ],
    },
    {
      say: '<b>The next layer is the next set of rules.</b> It reads the fired glyph like any other letter. This one sees "fired" plus a last name and says the whole thing is a name.',
      frames: [
        ...scan(5, (i) =>
          both(
            { cls: {} },
            {
              cls: { 0: "on", 5: "mark", ...range(1, Math.min(i * 2 + 1, 4), "look") },
              tags: [{ from: 0, text: "fired!", cls: "on" }],
              at: Math.min(i * 2 + 1, 9),
            },
          ),
        ),
        both({}, { cls: range(0, 9, "on"), tags: [{ from: 0, text: "it's a name", cls: "on" }] }),
      ],
    },
    {
      say: '<b>The last rules draw the answer.</b> Every letter in a name gets swapped for a black box. The text underneath is still "Will Smith", so copying it gives you the name.',
      frames: [
        ...scan(10, (i) => both({}, { cls: { ...range(0, 9, "on"), ...range(0, i, "cover") } })),
      ],
    },
    {
      say: "<b>Now do that 862 times.</b> Each square is a neuron, in two layers. The green ones are the two you just watched. That's the whole model, and it's a pile of swap rules in a 184.5 KB font.",
      frames: [[net()]],
    },
  ],
};
