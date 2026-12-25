export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How far outside a key a touch can land and still count, in key widths. */
const REACH = 0.75;

/**
 * Find the key a touch was meant for. Thumbs often land in the gap between two keys or just
 * past the edge of the last one, so this takes the closest key instead of an exact hit.
 */
export function nearestKey<T extends Box>(keys: T[], x: number, y: number): T | null {
  let nearest: T | null = null;
  let shortest = Infinity;
  for (const key of keys) {
    const dx = Math.max(key.left - x, 0, x - (key.left + key.width));
    const dy = Math.max(key.top - y, 0, y - (key.top + key.height));
    const distance = Math.hypot(dx, dy);
    if (distance < shortest && distance <= key.width * REACH) {
      nearest = key;
      shortest = distance;
    }
  }
  return nearest;
}

/** The on-screen Korean keyboard for touch. Every finger that comes down plays a letter. */
export class Keypad {
  private readonly keys: HTMLElement[];
  private readonly onLetter: (letter: string) => "hit" | "wrong" | null;

  constructor(pads: HTMLElement[], onLetter: (letter: string) => "hit" | "wrong" | null) {
    this.onLetter = onLetter;
    this.keys = pads.flatMap((pad) => [...pad.querySelectorAll<HTMLElement>("[data-letter]")]);

    for (const pad of pads) {
      pad.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        const boxes = this.keys.map((element) => {
          const { left, top, width, height } = element.getBoundingClientRect();
          return { element, left, top, width, height };
        });
        const key = nearestKey(boxes, event.clientX, event.clientY);
        if (key) this.press(key.element, event.pointerId);
      });
      // Stops the magnifier, text selection and double tap zoom.
      pad.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
      pad.addEventListener("contextmenu", (event) => event.preventDefault());
      // Clicks with no pointer behind them come from a keyboard or a screen reader.
      pad.addEventListener("click", (event) => {
        const element = (event.target as HTMLElement).closest<HTMLElement>("[data-letter]");
        if (element && event.detail === 0) this.press(element);
      });
    }
  }

  private press(key: HTMLElement, pointerId?: number): void {
    const result = this.onLetter(key.dataset.letter!);
    key.classList.remove("hit", "wrong");
    key.classList.add("down");
    if (result) key.classList.add(result);

    const release = (event?: PointerEvent) => {
      if (event && event.pointerId !== pointerId) return;
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      key.classList.remove("down");
      setTimeout(() => key.classList.remove("hit", "wrong"), 150);
    };
    if (pointerId === undefined) {
      setTimeout(release, 100);
    } else {
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    }
  }
}
