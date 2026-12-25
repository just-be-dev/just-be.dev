const KEY = "hangul-hero:best";

/** Private browsing and full storage can make these throw. The game is fine without a best. */
export function loadBest(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score: number): void {
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // Nothing to do: the score still shows for this game.
  }
}
