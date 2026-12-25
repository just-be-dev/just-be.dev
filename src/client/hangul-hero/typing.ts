import { isHangul, newKeystrokes, toKeystrokes } from "./jamo";

interface TypingHandlers {
  /** Whether letters count right now. Typing only holds on to the focus while they do. */
  isListening: () => boolean;
  onLetter: (letter: string) => void;
  /** Returns whether the game used it. */
  onSpace: () => boolean;
}

/**
 * Letters from a real keyboard. They go through a hidden text box because that's where the
 * computer's Korean input method delivers them.
 */
export class Typing {
  private readonly input: HTMLInputElement;
  private readonly handlers: TypingHandlers;
  /**
   * Focusing a text box on a phone can bring its keyboard up over the game, so with touch it
   * waits until someone has used a real one.
   */
  private hasKeyboard: boolean;
  private played: string[] = [];

  constructor(input: HTMLInputElement, isTouch: boolean, handlers: TypingHandlers) {
    this.input = input;
    this.handlers = handlers;
    this.hasKeyboard = !isTouch;

    input.addEventListener("input", (event) => this.onInput(event as InputEvent));
    input.addEventListener("blur", () => {
      if (handlers.isListening()) this.focus();
    });
    // Capturing, so the site's own keyboard shortcuts don't see letters meant for the game.
    document.addEventListener("keydown", (event) => this.onKeyDown(event), { capture: true });
  }

  focus(): void {
    if (this.hasKeyboard) this.input.focus({ preventScroll: true });
  }

  blur(): void {
    this.input.blur();
  }

  private onInput(event: InputEvent): void {
    const text = this.input.value;
    this.input.value = "";
    if (!text || !this.handlers.isListening()) return;

    const typed = toKeystrokes(text);
    // Safari repeats a finished syllable when it leaves the input method.
    const isRepeat = event.inputType === "insertFromComposition" && isSame(typed, this.played);
    const letters = isRepeat ? [] : newKeystrokes(this.played, text);
    this.played = typed;
    letters.forEach(this.handlers.onLetter);
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
      if (this.handlers.onSpace()) event.preventDefault();
      return;
    }

    const isLetter = event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey;
    if (event.target === this.input || !isLetter || !this.handlers.isListening()) return;
    this.hasKeyboard = true;
    this.focus();
    event.stopPropagation();
    if (isHangul(event.key)) {
      event.preventDefault();
      toKeystrokes(event.key).forEach(this.handlers.onLetter);
    }
  }
}

function isSame(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((letter, i) => letter === b[i]);
}
