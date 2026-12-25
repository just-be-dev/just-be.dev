import { download } from "./download";

type Effect = "press" | "release" | "hit" | "miss" | "gameOver";
type Music = "intro" | "playing" | "gameOver";

interface EffectSettings {
  /** One is picked at random each time. */
  files: string[];
  volume: number;
  rate: number;
}

const EFFECTS: Record<Effect, EffectSettings> = {
  press: { files: ["button-pressed"], volume: 1.5, rate: 0.8 },
  release: { files: ["button-depressed"], volume: 1.5, rate: 0.8 },
  hit: { files: ["success-1", "success-2", "success-3"], volume: 0.1, rate: 1.2 },
  miss: { files: ["explosion-2", "explosion-3"], volume: 0.08, rate: 1.3 },
  gameOver: { files: ["game-over"], volume: 0.1, rate: 0.5 },
};

/** Tracks play in order, then start again from the first. */
const MUSIC: Record<Music, { files: string[]; volume: number }> = {
  intro: { files: ["hangul-hero-intro"], volume: 0.1 },
  playing: {
    files: ["game-music-1", "game-music-2", "game-music-3", "game-music-4"],
    volume: 0.08,
  },
  gameOver: { files: ["game-over-song"], volume: 0.1 },
};

interface Playlist {
  files: string[];
  volume: number;
  track: number;
  isPaused: boolean;
  /** Where to pick the track up again, in seconds. */
  offset: number;
  startedAt: number;
  /** The decoded track, kept so resuming is instant. Only one at a time, since they're big. */
  buffer: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
}

/** Browsers only allow sound that starts from one of these. */
const GESTURES = ["pointerup", "touchend", "click", "keydown"];

/**
 * Plays the game's sounds. The game never waits for a sound to load: one that's late or
 * missing is only skipped, so a slow connection can't stop you from playing.
 */
export class Sounds {
  private readonly base: string;
  private context: AudioContext | null = null;
  private readonly downloads = new Map<string, Promise<ArrayBuffer>>();
  private readonly effects = new Map<string, Promise<AudioBuffer>>();
  private playlist: Playlist | null = null;

  constructor(base: string) {
    this.base = base;
    for (const { files } of Object.values(EFFECTS)) files.forEach((file) => this.prepare(file));
    this.prepare(MUSIC.intro.files[0]);

    // Phones also stop the sound for calls and other apps, so any later tap brings it back.
    for (const gesture of GESTURES) {
      document.addEventListener(gesture, () => this.wake(), { capture: true, passive: true });
    }
  }

  play(effect: Effect): void {
    const { files, volume, rate } = EFFECTS[effect];
    const file = files[Math.floor(Math.random() * files.length)];
    const context = this.getContext();
    if (!context) return;

    if (!this.effects.has(file)) this.effects.set(file, this.load(context, file));
    this.effects
      .get(file)!
      .then((buffer) => this.start(context, buffer, volume, { rate }))
      .catch((error) => {
        console.warn(`Couldn't play ${file}:`, error);
        this.effects.delete(file);
      });
  }

  playMusic(music: Music, delay = 0): void {
    this.stopMusic();
    this.playlist = {
      ...MUSIC[music],
      track: 0,
      isPaused: false,
      offset: 0,
      startedAt: 0,
      buffer: null,
      source: null,
    };
    void this.playTrack(this.playlist, delay);
  }

  pauseMusic(): void {
    const { playlist, context } = this;
    if (!playlist || !context || playlist.isPaused) return;
    playlist.isPaused = true;
    if (playlist.source) {
      const length = playlist.buffer?.duration ?? 1;
      playlist.offset = Math.max(0, context.currentTime - playlist.startedAt) % length;
    }
    this.silence(playlist);
  }

  resumeMusic(): void {
    if (!this.playlist?.isPaused) return;
    this.playlist.isPaused = false;
    void this.playTrack(this.playlist);
  }

  stopMusic(): void {
    if (this.playlist) this.silence(this.playlist);
    this.playlist = null;
  }

  /** Go quiet while the page is in the background. */
  sleep(): void {
    this.context?.suspend().catch(() => {});
  }

  wake(): void {
    if (this.context && this.context.state !== "running") this.context.resume().catch(() => {});
  }

  private async playTrack(playlist: Playlist, delay = 0): Promise<void> {
    const context = this.getContext();
    if (!context) return;
    const file = playlist.files[playlist.track];

    try {
      const buffer = playlist.buffer ?? (await this.load(context, file));
      // The player may have paused, quit or moved on while it loaded.
      if (this.playlist !== playlist || playlist.isPaused || playlist.source) return;

      playlist.buffer = buffer;
      const isOnlyTrack = playlist.files.length === 1;
      const source = this.start(context, buffer, playlist.volume, {
        delay,
        offset: playlist.offset,
        loop: isOnlyTrack,
      });
      playlist.source = source;
      playlist.startedAt = context.currentTime + delay - playlist.offset;
      if (isOnlyTrack) return;

      const next = (playlist.track + 1) % playlist.files.length;
      this.prepare(playlist.files[next]);
      source.onended = () => {
        playlist.source = null;
        playlist.buffer = null;
        playlist.track = next;
        playlist.offset = 0;
        void this.playTrack(playlist);
      };
    } catch (error) {
      console.warn(`Couldn't play ${file}:`, error);
    }
  }

  private silence(playlist: Playlist): void {
    if (!playlist.source) return;
    playlist.source.onended = null;
    playlist.source.stop();
    playlist.source = null;
  }

  private start(
    context: AudioContext,
    buffer: AudioBuffer,
    volume: number,
    { rate = 1, delay = 0, offset = 0, loop = false } = {},
  ): AudioBufferSourceNode {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = loop;
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    source.start(context.currentTime + delay, offset);
    return source;
  }

  private getContext(): AudioContext | null {
    if (!this.context && "AudioContext" in window) this.context = new AudioContext();
    return this.context;
  }

  /** Fetch a file ahead of time. Decoding waits, because decoded music takes a lot of memory. */
  private prepare(file: string): Promise<ArrayBuffer> {
    const existing = this.downloads.get(file);
    if (existing) return existing;

    const data = download(`${this.base}/${file}.mp3`);
    // Whoever plays it hears about a failure; until then it isn't an unhandled one.
    data.catch(() => this.downloads.delete(file));
    this.downloads.set(file, data);
    return data;
  }

  private async load(context: AudioContext, file: string): Promise<AudioBuffer> {
    const data = await this.prepare(file);
    // Decoding empties the download, so the next load goes back to the browser's cache.
    this.downloads.delete(file);
    return context.decodeAudioData(data);
  }
}
