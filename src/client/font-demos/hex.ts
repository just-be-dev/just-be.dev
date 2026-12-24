import { type Demo, glyphs, line } from "./engine";

/**
 * Geist Hex, one of Blake's Smart Fonts. The three swaps are what #F40 really goes through (glyphs
 * 243, 323 and 579).
 */

const HEX = "0123456789ABCDEF";
const row = (first: string, cls: string, tag = "", look: number | null = null) =>
  glyphs("x", [first, "F", "4", "0"], {
    cls: { 0: cls, ...(look === null ? {} : { [look]: "look" }) },
    tags: tag ? [{ from: 0, text: tag }] : [],
    n: 10,
    size: "big",
  });
type Keep = (i: number) => boolean;
const strip = (count: number, color: (i: number) => string, keep?: Keep) =>
  line(
    `<span class="fd-sw">${Array.from({ length: count }, (_, i) => `<s style="background:${color(i)}"${keep && !keep(i) ? ' class="off"' : ""}></s>`).join("")}</span>`,
    true,
  );
const reds = (keep?: Keep) => strip(16, (i) => `#${HEX[i]}00`, keep);
const rest = (keep?: Keep) => strip(256, (i) => `#F${HEX[i >> 4]}${HEX[i % 16]}`, keep);
const blues = (keep?: Keep) => strip(16, (i) => `#F4${HEX[i]}`, keep);

export const hex: Demo = {
  title: "Geist Hex (Smart Fonts)",
  still: 4,
  fine: "The three swaps are what the font really does with #F40. Six-digit colors work the same way.",
  steps: [
    {
      say: "Blake's font turns the # in a hex code into a dot of that color. But a font can't mix a color, so all 4,096 dots it might need are already in the file. It just has to find the right one.",
      frames: [[row("#", ""), line("")]],
    },
    {
      say: '<b>Pass one reads the red digit.</b> There are 16 options. F means full red, so the # gets swapped for a hidden glyph that means "red is F."',
      frames: [
        [row("#", "", "", 1), reds()],
        [row("#", "", "", 1), reds((i) => i === 15)],
        [row("#", "mark", "red F", 1), reds((i) => i === 15)],
      ],
    },
    {
      say: '<b>Pass two reads the green digit.</b> With red settled, there are 256 dots left. The # turns into "red is F, green is 4."',
      frames: [
        [row("#", "mark", "red F", 2), rest()],
        [row("#", "mark", "red F", 2), rest((i) => i >> 4 === 4)],
        [row("#", "mark", "red F, green 4", 2), rest((i) => i >> 4 === 4)],
      ],
    },
    {
      say: "<b>Pass three reads the blue digit.</b> There are 16 left, and only one of them has no blue.",
      frames: [
        [row("#", "mark", "red F, green 4", 3), blues()],
        [row("#", "mark", "red F, green 4", 3), blues((i) => i === 0)],
      ],
    },
    {
      say: "<b>Found it.</b> Now it's one specific glyph with its color painted in. The font only needs 48 small swaps to do this (16 for each digit), instead of one for every color.",
      frames: [[row("●", "f40", ""), line("")]],
    },
  ],
};
