import { download } from "./download";
import { Game, type Status } from "./game";
import { Keypad } from "./keypad";
import { Screen } from "./screen";
import { Sounds } from "./sounds";
import { Typing } from "./typing";

/**
 * When the game fills the screen and shows its own keyboard. The page's styles repeat this
 * query, so change both.
 */
const HANDHELD = "(pointer: coarse), (max-width: 768px), (max-height: 500px)";

/** How long to hold the button to turn the game off, in ms. */
const HOLD_TO_POWER_OFF = 5000;

function find<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Hangul Hero needs #${id}`);
  return element as T;
}

function setUp(): void {
  const cabinet = find("cabinet");
  const container = find("game-container");
  const startButton = find("start-button");
  const led = find("led");
  const handheld = window.matchMedia(HANDHELD);
  const base = container.dataset.assetBase ?? "/assets/games/hangul-hero";

  const screen = new Screen(container);
  const sounds = new Sounds(`${base}/sounds`);
  const page = new PageTakeover();

  const onStatus = (status: Status) => {
    cabinet.classList.toggle("is-on", status !== "off");
    startButton.classList.toggle("off", status === "off");
    startButton.classList.toggle("active", status === "playing");
    led.classList.toggle("powered", status !== "off");
    if (status === "playing") typing.focus();
    if (status === "paused" || status === "off") typing.blur();
    page.toggle(status !== "off" && handheld.matches);
  };

  const game = new Game({ screen, sounds, onStatus });
  const typing = new Typing(
    find<HTMLInputElement>("korean-input"),
    window.matchMedia("(pointer: coarse)").matches,
    {
      isListening: () => game.status === "playing",
      onLetter: (letter) => game.press(letter),
      onSpace: () => {
        if (game.status !== "playing" && game.status !== "paused") return false;
        game.advance();
        return true;
      },
    },
  );
  new Keypad([find("keys-left"), find("keys-right")], (letter) => game.press(letter));

  setUpStartButton(startButton, game, sounds);
  find("power-button").addEventListener("click", () => {
    // It's near the start button, so a slip in the middle of a game only pauses it.
    if (game.status === "playing") game.pause();
    else game.powerOff();
  });
  container.addEventListener("click", () => {
    if (game.status === "playing") typing.focus();
    else game.tapScreen();
  });

  new ResizeObserver(() => game.resize(container.clientWidth, container.clientHeight)).observe(
    container,
  );
  handheld.addEventListener("change", () => page.toggle(game.status !== "off" && handheld.matches));
  // The keys move when the phone turns, so give the player's thumbs a moment to find them.
  window.matchMedia("(orientation: portrait)").addEventListener("change", () => {
    if (handheld.matches) game.pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      game.pause();
      sounds.sleep();
    } else {
      sounds.wake();
    }
  });
  cabinet.addEventListener("touchmove", (event) => page.isOn && event.preventDefault(), {
    passive: false,
  });

  loadFonts(`${base}/fonts`)
    .then(() => screen.fontsChanged())
    .catch((error) => console.warn("Playing without the pixel fonts:", error));
}

function setUpStartButton(button: HTMLElement, game: Game, sounds: Sounds): void {
  let hold: ReturnType<typeof setTimeout> | undefined;
  let lastPointer = -Infinity;
  const letGo = () => {
    clearTimeout(hold);
    hold = undefined;
  };

  button.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    sounds.play("press");
    clearTimeout(hold);
    hold = setTimeout(() => {
      letGo();
      game.powerOff();
    }, HOLD_TO_POWER_OFF);
  });
  button.addEventListener("pointerup", () => {
    lastPointer = performance.now();
    if (hold === undefined) return;
    letGo();
    sounds.play("release");
    game.advance();
  });
  button.addEventListener("pointercancel", letGo);
  button.addEventListener("pointerleave", letGo);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  // A click with no pointer just before it comes from a keyboard or a screen reader.
  button.addEventListener("click", () => {
    if (performance.now() - lastPointer > 1000) game.advance();
  });
}

async function loadFonts(base: string): Promise<void> {
  const load = async (name: string, file: string) => {
    document.fonts.add(new FontFace(name, await download(`${base}/${file}`)));
  };
  await Promise.all([
    load("Hangul Hero Pixel", "PressStart2P-Regular.ttf"),
    load("Hangul Hero Korean", "UnifontExMono.ttf"),
  ]);
}

/** Holds the page still behind the game while it fills a phone's screen. */
class PageTakeover {
  isOn = false;
  private readonly viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  private readonly original = this.viewport?.content ?? "";

  toggle(isOn: boolean): void {
    if (isOn === this.isOn) return;
    this.isOn = isOn;
    document.documentElement.classList.toggle("hangul-hero-on", isOn);
    // Reach under the notch and home bar. The styles keep the controls clear of both.
    if (this.viewport) {
      this.viewport.content = isOn ? `${this.original},viewport-fit=cover` : this.original;
    }
  }
}

if (document.getElementById("cabinet")) setUp();
