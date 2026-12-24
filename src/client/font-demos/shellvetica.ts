import { type Demo, type GlyphOptions, glyphs, line, range } from "./engine";

/**
 * Shellvetica, by nolen. The first command was run in the author's own demo box, and so were the
 * edited and two-line versions.
 */

const line1 = (word: string) => `$ echo ${word} > a.txt \\cat a.txt`;
const n = 28;
const cmd = (text: string, opts: GlyphOptions = {}, out = "") => [
  glyphs("s", text, { n, size: "tight", ...opts }),
  line(out),
];
const seen = (word: string, rows: number, opts: GlyphOptions = {}) => [
  ...cmd(line1(word), opts).slice(0, 1),
  ...[`$ echo ${word} &gt; a.txt`, "$ cat a.txt", `<b class="hit">${word}</b>`]
    .slice(0, rows)
    .map((t) => line(t)),
];
const file = { from: 7, text: "a.txt" };

const marked = { cls: { 7: "mark", 8: "mark" }, tags: [file] };

export const shellvetica: Demo = {
  title: "Shellvetica",
  still: 3,
  fine: "What comes out here is what the font drew in the author's own demo box. The page doesn't explain the insides, so the middle steps only show what a font has to work with.",
  steps: [
    {
      say: "This is two commands on one line of text. You type <b>\\</b> where you'd normally hit enter.",
      frames: [cmd(line1("hi"))],
    },
    {
      say: "<b>The first one writes a file.</b> A font can't save anything, though. All it ever gets is this line, so the line has to be the disk too.",
      frames: [
        ...[1, 5, 9, 13, 17].map((i) => cmd(line1("hi"), { cls: range(0, i, "look"), at: i })),
        cmd(line1("hi"), { cls: { 7: "mark", 8: "mark" }, tags: [file] }),
      ],
    },
    {
      say: "<b>The second one reads it back.</b> Everything it needs is still there, a few glyphs to the left.",
      frames: [
        ...[19, 23, 27].map((i) =>
          cmd(line1("hi"), {
            cls: { 7: "mark", 8: "mark", ...range(19, i, "look") },
            tags: [file],
            at: i,
          }),
        ),
        ...[20, 14, 8].map((i) =>
          cmd(line1("hi"), {
            cls: { 7: "mark", 8: "mark", ...range(19, 27, "look") },
            tags: [file],
            at: i,
          }),
        ),
      ],
    },
    {
      say: '<b>The output is just more glyphs.</b> The line on top is what you typed, and this is what the font draws. The <b>\\</b> turns into a new prompt, and there\'s an "h" and an "i" under it that nobody typed.',
      frames: [seen("hi", 2, marked), seen("hi", 3, marked)],
    },
    {
      say: '<b>So what happens if you edit it?</b> Change "hi" to "yo" and the browser lays the whole line out again. Both commands run from scratch and the output changes with them.',
      frames: [seen("", 3), seen("y", 3), seen("yo", 3, marked)],
    },
    {
      say: "<b>And if you hit enter?</b> Now it's two lines of text, and each one gets laid out alone. The second one has never heard of a.txt. That's why you type a backslash.",
      frames: [
        [
          line("$ echo yo > a.txt"),
          line(""),
          line("$ cat a.txt"),
          line("<b class='miss'>cat: a.txt: No such file or directory</b>", true),
        ],
      ],
    },
  ],
};
