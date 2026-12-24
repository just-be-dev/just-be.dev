/**
 * Font demos: a small step player for posts. See src/components/FontDemo.astro.
 *
 * A demo is a list of steps. A step has the words to show (`say`) and the frames it plays through
 * (`frames`), and a frame is a list of rows. Every frame is the whole picture, so stepping back or
 * jumping around just draws one. The markup is plain strings so the same code can draw the still at
 * build time.
 */

/** Maps a position in the row to its classes. */
export type Classes = Record<number, string>;

export interface Tag {
  from: number;
  to?: number;
  text: string;
  cls?: string;
}

interface GlyphRow {
  kind: "glyphs";
  id: string;
  text: string[];
  cls: Classes;
  tags: Tag[];
  at: number | null;
  size: string;
  n: number;
}

interface LineRow {
  kind: "line";
  html: string;
  wrap: boolean;
}

export type Row = GlyphRow | LineRow;
export type GlyphOptions = Partial<Pick<GlyphRow, "cls" | "tags" | "at" | "size" | "n">>;

export interface Demo {
  title: string;
  /** The step to show when nothing moves: no JavaScript, or reduced motion. */
  still: number;
  fine: string;
  steps: { say: string; frames: Row[][] }[];
}

interface Seen {
  prev?: Map<string, string>;
  next: Map<string, string>;
}

/** Departure Mono has no replay arrow, so this one is drawn on the same kind of grid. */
const REPLAY =
  '<svg viewBox="0 0 9 9" width="13.5" height="13.5" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 0h4v1h1v-1h1v4h-4v-1h2v-1h-3v1h-1v3h1v1h3v-1h1v-1h2v1h-1v1h-1v1h-1v1h-4v-1h-1v-1h-1v-5h1v-1h1z"/></svg>';

const esc = (s: string) =>
  s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] ?? c);

/** The same class for every position from `from` to `to`. */
export const range = (from: number, to: number, cls: string): Classes =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, cls]));

/**
 * A row of glyphs. `cls` maps a position to a class, `tags` are labels above, `at` is where the
 * lookup is.
 */
export const glyphs = (
  id: string,
  text: string | string[],
  { cls = {}, tags = [], at = null, size = "", n = 0 }: GlyphOptions = {},
): Row => ({ kind: "glyphs", id, text: [...text], cls, tags, at, size, n });

/** A line of plain markup. */
export const line = (html: string, wrap = false): Row => ({ kind: "line", html, wrap });

function drawRow(row: Row, seen: Seen): string {
  if (row.kind === "line")
    return `<div class="fd-line${row.wrap ? " wrap" : ""}">${row.html}</div>`;
  const cells = row.text.map((char, i) => {
    const cls = row.cls[i] ?? "";
    const key = `${row.id}.${i}`;
    const now = `${char}|${cls.replace(/\blook\b/, "").trim()}`;
    const isNew = seen.prev?.get(key) !== undefined && seen.prev.get(key) !== now;
    seen.next.set(key, now);
    return `<span class="fd-g ${cls}${isNew ? " new" : ""}" style="grid-column:${i + 1}">${esc(char)}</span>`;
  });
  const tags = row.tags.map(({ from, to = from, text, cls = "" }) => {
    const right = cls.split(" ").includes("r");
    return `<span class="fd-tag ${cls}" style="grid-column:${right ? `1/${to + 2}` : `${from + 1}/-1`}">${text}</span>`;
  });
  const caret =
    row.at === null ? "" : `<span class="fd-caret" style="grid-column:${row.at + 1}">▲</span>`;
  return `<div class="fd-row ${row.size}" style="--n:${Math.max(row.n, row.text.length)}">${tags.join("")}${cells.join("")}${caret}</div>`;
}

const drawRows = (rows: Row[], seen: Seen = { next: new Map() }) =>
  rows.map((row) => drawRow(row, seen)).join("");

/**
 * The inside of a demo, without its controls. Used at build time, so it shows before any script
 * runs.
 */
export function drawStill(demo: Demo): string {
  const { say, frames } = demo.steps[demo.still];
  return `<div class="fd-top"><span class="fd-title">${demo.title}</span></div>
      <div class="fd-stage" aria-hidden="true">${drawRows(frames.at(-1) ?? [])}</div>
      <p class="fd-say">${say}</p>
      <p class="fd-fine">${demo.fine}</p>`;
}

export class FontDemo {
  private step = 0;
  private frame = 0;
  private playing = false;
  private said = -1;
  private width = 0;
  private timer = 0;
  private seen?: Map<string, string>;
  private watch?: IntersectionObserver;
  private calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private root: HTMLElement,
    private demo: Demo,
  ) {
    root.tabIndex = 0;
    root.setAttribute("role", "group");
    root.setAttribute("aria-label", `${demo.title}, step by step`);
    const last = demo.steps.length - 1;
    const marks = demo.steps
      .map((_, i) => `<i class="fd-mark" style="left:${(i / last) * 100}%"></i>`)
      .join("");
    root.innerHTML = `<div class="fd-top"><span class="fd-title">${demo.title}</span><span class="fd-count"></span></div>
      <div class="fd-stage" aria-hidden="true"></div>
      <p class="fd-say"></p>
      <div class="fd-ctl"><button type="button" data-a="back" aria-label="Previous step">◄◄</button><button type="button" data-a="play"></button><button type="button" data-a="next" aria-label="Next step">►►</button><span class="fd-bar" aria-hidden="true"><span class="fd-lane"><i class="fd-playhead"></i>${marks}</span></span></div>
      <p class="fd-fine">${demo.fine}</p>`;
    this.$(".fd-ctl").addEventListener("click", (e) => {
      const action = (e.target as Element).closest("button")?.dataset.a;
      if (action === "play") this.toggle();
      if (action === "back") this.go(this.step - 1);
      if (action === "next") this.go(this.step + 1);
    });
    this.$(".fd-bar").addEventListener("click", (e) => {
      const box = this.$(".fd-lane").getBoundingClientRect();
      this.go(Math.round((((e as MouseEvent).clientX - box.left) / box.width) * last));
    });
    root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") this.go(this.step + 1);
      else if (e.key === "ArrowLeft") this.go(this.step - 1);
      else if (e.key === " " && e.target === root) this.toggle();
      else return;
      e.preventDefault();
      // the site uses the arrow keys to move between tabs
      e.stopPropagation();
    });
    new ResizeObserver(() => this.fit()).observe(root);
    if (this.calm) this.show(demo.still, demo.steps[demo.still].frames.length - 1);
    else {
      this.show(0, 0);
      // plays once, the first time it is on screen
      this.watch = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            this.watch?.disconnect();
            this.play();
          }
        },
        { threshold: 0.6 },
      );
      this.watch.observe(this.$(".fd-stage"));
    }
  }

  private $(selector: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(selector)!;
  }

  /** Keeps the stage and the words as tall as the tallest step, so nothing below moves. */
  private fit() {
    const width = this.root.clientWidth;
    if (width === this.width || !width) return;
    this.width = width;
    const probe = document.createElement("div");
    probe.className = "fd-stage";
    probe.style.cssText = "visibility:hidden;position:absolute;left:0;right:0";
    const words = document.createElement("p");
    words.className = "fd-say";
    words.style.cssText = "visibility:hidden;position:absolute;left:0;right:0;min-height:0";
    this.root.append(probe, words);
    let tall = 0,
      wordy = 0;
    for (const { say, frames } of this.demo.steps) {
      words.innerHTML = say;
      wordy = Math.max(wordy, words.offsetHeight);
      probe.innerHTML = drawRows(frames.at(-1) ?? []);
      tall = Math.max(tall, probe.offsetHeight);
    }
    probe.remove();
    words.remove();
    this.$(".fd-stage").style.minHeight = `${tall}px`;
    this.$(".fd-say").style.minHeight = `${wordy}px`;
  }

  private show(step: number, frame: number) {
    this.step = step;
    this.frame = frame;
    const { say, frames } = this.demo.steps[step];
    const seen: Seen = { prev: this.seen, next: new Map() };
    this.$(".fd-stage").innerHTML = drawRows(frames[frame], seen);
    this.seen = seen.next;
    if (this.said !== step) {
      this.$(".fd-say").innerHTML = say;
      this.said = step;
    }
    this.bar();
  }

  private bar() {
    const last = this.demo.steps.length - 1;
    const end = this.step === last;
    this.root.querySelectorAll(".fd-mark").forEach((mark, i) => {
      mark.classList.toggle("past", i < this.step);
      mark.classList.toggle("on", i === this.step);
    });
    this.$(".fd-playhead").style.left = `${(this.step / last) * 100}%`;
    this.$(".fd-count").textContent = `${this.step + 1}/${last + 1}`;
    const play = this.$('[data-a="play"]');
    const done = end && !this.playing;
    play.innerHTML = this.playing ? "■" : done ? REPLAY : "►";
    play.setAttribute("aria-label", this.playing ? "Pause" : done ? "Play again" : "Play");
    this.$('[data-a="back"]').setAttribute("aria-disabled", String(this.step === 0));
    this.$('[data-a="next"]').setAttribute("aria-disabled", String(end));
  }

  /** The person moved it themselves: stop, show the end of that step, and read it out. */
  private go(step: number) {
    this.pause();
    this.watch?.disconnect();
    this.$(".fd-say").setAttribute("aria-live", "polite");
    const to = Math.max(0, Math.min(step, this.demo.steps.length - 1));
    this.show(to, this.demo.steps[to].frames.length - 1);
  }

  private toggle() {
    this.watch?.disconnect();
    if (this.playing) this.pause();
    else this.play();
  }

  private pause() {
    this.playing = false;
    clearTimeout(this.timer);
    this.bar();
  }

  private play() {
    this.$(".fd-say").removeAttribute("aria-live");
    this.playing = true;
    if (
      this.step === this.demo.steps.length - 1 &&
      this.frame === this.demo.steps[this.step].frames.length - 1
    )
      this.show(0, 0);
    this.bar();
    this.tick();
  }

  private tick() {
    const { frames, say } = this.demo.steps[this.step];
    const lastFrame = this.frame === frames.length - 1;
    // long enough to read the words, about 14 characters a second
    const words = say.replace(/<[^>]+>/g, "").length;
    const wait = lastFrame ? Math.max(1200, 1200 + words * 70 - (frames.length - 1) * 220) : 220;
    this.timer = window.setTimeout(() => {
      if (!lastFrame) this.show(this.step, this.calm ? frames.length - 1 : this.frame + 1);
      else if (this.step < this.demo.steps.length - 1)
        this.show(this.step + 1, this.calm ? this.demo.steps[this.step + 1].frames.length - 1 : 0);
      else return this.pause();
      this.tick();
    }, wait);
  }
}
