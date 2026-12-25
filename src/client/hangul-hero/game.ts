import { loadBest, saveBest } from "./best-score";
import { Round } from "./round";
import type { Screen, View } from "./screen";
import type { Sounds } from "./sounds";

export type Status = "off" | View["name"];

/** Longest step the game will take at once, so a stutter can't drop a letter past you. */
const LONGEST_STEP = 50;
/**
 * How long to ignore taps on the screen after something changes, in ms. A tap that lands then
 * was meant for what used to be there, like a letter that just cost the last life.
 */
const TAP_GUARD = 800;

interface GameParts {
  screen: Screen;
  sounds: Sounds;
  onStatus: (status: Status) => void;
}

/** Ties the rules, picture and sound together, and knows if it's off, playing or paused. */
export class Game {
  private readonly screen: Screen;
  private readonly sounds: Sounds;
  private readonly onStatus: (status: Status) => void;
  private view: View | null = null;
  private lastFrame = 0;
  private frame = 0;
  private changedAt = 0;

  constructor({ screen, sounds, onStatus }: GameParts) {
    this.screen = screen;
    this.sounds = sounds;
    this.onStatus = onStatus;
  }

  get status(): Status {
    return this.view?.name ?? "off";
  }

  /** The one big button: turns the game on, starts it, then pauses and resumes. */
  advance(): void {
    if (this.status === "off") this.powerOn();
    else if (this.status === "playing") this.pause();
    else if (this.status === "paused") this.resume();
    else this.start();
  }

  tapScreen(): void {
    if (this.status === "playing") return;
    if (performance.now() - this.changedAt < TAP_GUARD) return;
    this.advance();
  }

  press(letter: string): "hit" | "wrong" | null {
    if (this.view?.name !== "playing") return null;
    if (/^[a-z]$/i.test(letter)) {
      this.screen.warn("Enable the Korean keyboard to play");
      this.pause();
      return null;
    }

    const { round } = this.view;
    const result = round.press(letter);
    if (result.hit) {
      this.screen.hit(result.hit);
      this.sounds.play("hit");
      return "hit";
    }
    this.screen.wrong(letter, round, result.lostPoints);
    return "wrong";
  }

  pause(): void {
    if (this.view?.name !== "playing") return;
    this.sounds.pauseMusic();
    this.show({ name: "paused", round: this.view.round });
  }

  powerOff(): void {
    if (!this.view) return;
    cancelAnimationFrame(this.frame);
    this.sounds.stopMusic();
    this.screen.powerOff();
    this.show(null);
  }

  resize(width: number, height: number): void {
    this.screen.resize(width, height);
    if (!this.view) return;
    if ("round" in this.view) this.view.round.columns = this.screen.columns;
    // Changing a canvas's size clears it, which would flash black until the next frame.
    this.screen.draw(this.view, 0);
  }

  private powerOn(): void {
    this.screen.powerOn();
    this.sounds.playMusic("intro");
    this.show({ name: "title" });
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }

  private start(): void {
    this.screen.newRound();
    this.sounds.playMusic("playing");
    this.show({ name: "playing", round: new Round(this.screen.columns) });
  }

  private resume(): void {
    if (this.view?.name !== "paused") return;
    this.sounds.resumeMusic();
    this.show({ name: "playing", round: this.view.round });
  }

  private end(round: Round): void {
    for (const { x, y } of round.letters) this.screen.explode(x, y);
    this.sounds.play("gameOver");
    this.sounds.playMusic("gameOver", 1);

    const previous = loadBest();
    const isNewBest = round.score > previous;
    if (isNewBest) saveBest(round.score);
    this.show({
      name: "over",
      score: round.score,
      best: Math.max(previous, round.score),
      isNewBest,
    });
  }

  private show(view: View | null): void {
    this.view = view;
    this.changedAt = performance.now();
    this.onStatus(this.status);
  }

  private readonly step = (now: number): void => {
    if (!this.view) return;
    const ms = Math.min(LONGEST_STEP, Math.max(0, now - this.lastFrame));
    this.lastFrame = now;

    if (this.view.name === "playing") {
      const { round } = this.view;
      const missed = round.tick(ms);
      missed.forEach((letter, i) => {
        this.screen.miss(letter, round.lives + missed.length - 1 - i);
        this.sounds.play("miss");
      });
      if (round.isOver) this.end(round);
    }

    this.screen.draw(this.view, ms);
    this.frame = requestAnimationFrame(this.step);
  };
}
