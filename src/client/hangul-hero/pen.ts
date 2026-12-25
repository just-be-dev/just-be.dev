/** Small helpers over the canvas for the few kinds of marks the game makes. */

export const FONTS = {
  /** Latin letters and numbers. */
  pixel: '"Hangul Hero Pixel", monospace',
  /** The Korean letters that fall. */
  korean: '"Hangul Hero Korean", sans-serif',
  /** Korean words in the player's own system font. */
  system: "Arial, sans-serif",
};

export interface TextStyle {
  size: number;
  color: string;
  alpha?: number;
  font?: keyof typeof FONTS;
  align?: CanvasTextAlign;
  isBold?: boolean;
}

export class Pen {
  readonly context: CanvasRenderingContext2D;
  /** How far below its middle each font's baseline sits, for a size of 1. */
  private baselines = new Map<string, number>();

  constructor(context: CanvasRenderingContext2D) {
    this.context = context;
  }

  /** Forget the measurements, for when the real fonts replace the fallbacks. */
  fontsChanged(): void {
    this.baselines.clear();
  }

  /** Text is centred on y. */
  text(text: string, x: number, y: number, style: TextStyle): void {
    const { size, color, alpha = 1, font = "korean", align = "center", isBold = false } = style;
    const { context } = this;
    context.globalAlpha = clamp(alpha);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = "alphabetic";
    context.font = `${isBold ? "bold " : ""}${size}px ${FONTS[font]}`;
    context.fillText(text, x, y + size * this.baseline(font));
    context.globalAlpha = 1;
  }

  width(text: string, size: number, font: keyof typeof FONTS, isBold = false): number {
    this.context.font = `${isBold ? "bold " : ""}${size}px ${FONTS[font]}`;
    return this.context.measureText(text).width;
  }

  rect(x: number, y: number, width: number, height: number, color: string, alpha = 1): void {
    this.context.globalAlpha = clamp(alpha);
    this.context.fillStyle = color;
    this.context.fillRect(x, y, width, height);
    this.context.globalAlpha = 1;
  }

  roundedRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    color: string,
    alpha = 1,
  ): void {
    const { context } = this;
    context.globalAlpha = clamp(alpha);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.fill();
    context.globalAlpha = 1;
  }

  private baseline(font: keyof typeof FONTS): number {
    let baseline = this.baselines.get(font);
    if (baseline === undefined) {
      this.context.font = `100px ${FONTS[font]}`;
      const metrics = this.context.measureText("한");
      baseline =
        font === "system"
          ? (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 200
          : (metrics.fontBoundingBoxAscent ?? 86) / 200;
      this.baselines.set(font, baseline);
    }
    return baseline;
  }
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
