import { type Classes, type Demo, glyphs, line } from "./engine";

/**
 * Moonotype, by James Ross. Checked by shaping this program with the released font and watching
 * each lookup.
 */

const CODE = "for i=1,3 do print(i) end";
const T = ["for", "i", "1", "3", "print", "i", "end"],
  K = T.length;
const src = (cls: Classes = {}) => glyphs("src", CODE, { cls, n: 26, size: "tight" });
const toks = (at: number | null = null, shown = K, cls: Classes = {}) =>
  glyphs(
    "tok",
    T.map((t, i) => (i < shown ? t : " ")),
    {
      cls: { ...Object.fromEntries(T.map((_, i) => [i, i < shown ? "blue" : "none"])), ...cls },
      at,
      n: K,
      size: "word",
    },
  );
const mem = (v: number | null, cls = "") =>
  glyphs("mem", [v === null ? " " : `i=${v}`], {
    cls: { 0: v === null ? "none" : cls || "chip" },
    n: K,
    size: "word",
  });
const out = (a = "") => line(`<i>output</i>  <b class="hit">${a}</b>`);
const frame = (at: number, v: number | null, o: string, cls?: Classes, m?: string) => [
  src(),
  toks(at, K, cls),
  mem(v, m),
  out(o),
];
const none = glyphs(
  "tok",
  T.map(() => " "),
  { cls: Object.fromEntries(T.map((_, i) => [i, "none"])), n: K, size: "word" },
);
// where each token starts in the source
const starts = { 0: 0, 4: 1, 6: 2, 8: 3, 13: 4, 19: 5, 22: 6 };
const loop = (v: number, before: string) => [
  frame(0, v === 1 ? null : v - 1, before),
  frame(0, v, before, {}, "on"),
  frame(4, v, before),
  frame(5, v, before, { 5: "look" }),
  frame(5, v, `${before} ${v}`.trim()),
  frame(6, v, `${before} ${v}`.trim()),
];

export const moonotype: Demo = {
  title: "Moonotype",
  still: 3,
  fine: "Simplified: there are more tokens and more hidden glyphs than this, and each number really prints on its own line below. The order of things, and the 1, 2, 3 at the end, come from running this program in the font.",
  steps: [
    {
      say: "Here's a loop in Lua, typed on one line. Something in the font has to run it.",
      frames: [[src(), none, mem(null), line("")]],
    },
    {
      say: "<b>First the font reads the code.</b> Rules put a hidden token beside each keyword, name, and number, then move them all to the front of the line, away from your text.",
      frames: Object.keys(starts).map((s, i) => [
        src({ [s]: "look" }),
        toks(null, i + 1),
        mem(null),
        line(""),
      ]),
    },
    {
      say: "<b>Then it needs somewhere to keep things.</b> The ▲ is a glyph that marks where we are. And <b>i=1</b> is a glyph too. It doesn't hold a 1. It's the glyph that <i>means</i> \"i is 1.\"",
      frames: [frame(0, null, ""), frame(0, 1, "", {}, "on")],
    },
    {
      say: '<b>Now it can take a step.</b> The marker lands on "print", a rule looks up what i is, and a 1 gets added to the output.',
      frames: loop(1, "").slice(2),
    },
    {
      say: '<b>Go around again.</b> "End" sends the marker back to "for". There\'s no math here either. Rules swap the i=1 glyph for i=2, and then for i=3.',
      frames: [...loop(2, "1"), ...loop(3, "1 2")],
    },
    {
      say: "<b>But fonts can't loop!</b> They don't have to. The rules that take one step get called up to 7,936 times, one after another, and that's written into the font. If your program is still going after that, it gets cut off.",
      frames: [
        [
          src(),
          line(
            "<span class='sel'>step</span> <span class='sel'>step</span> <span class='sel'>step</span> <i>... x 7,936</i>",
          ),
          line(""),
          line(""),
          out("1 2 3"),
        ],
      ],
    },
    {
      say: "<b>At the end, it cleans up.</b> All the hidden glyphs get deleted, and the output gets moved down below the line. You typed text in a font and it ran.",
      frames: [
        [
          src(),
          line("<b class='hit'>1</b>"),
          line("<b class='hit'>2</b>"),
          line("<b class='hit'>3</b>"),
        ],
      ],
    },
  ],
};
