/**
 * Scrubbing for the home page timeline (`src/components/Tracks.astro`).
 *
 * Pointer: the playhead snaps to the nearest item, preferring the lane under the
 * pointer. A mouse click opens the item; a tap only selects it, since a finger
 * can't hover first. Keyboard: the range input steps through items by date and
 * Enter opens the current one.
 */
const FRAME = 1000 / 15;
const SWEEP_FRAMES = 14;

function initTracks(root: HTMLElement) {
  const lanes = root.querySelector<HTMLElement>(".lanes");
  const playhead = root.querySelector<HTMLElement>(".playhead");
  const readout = root.querySelector<HTMLElement>(".readout");
  const code = root.querySelector<HTMLElement>('[data-out="code"]');
  const date = root.querySelector<HTMLElement>('[data-out="date"]');
  const link = root.querySelector<HTMLAnchorElement>('[data-out="link"]');
  const scrub = root.querySelector<HTMLInputElement>("[data-scrub]");
  if (!lanes || !playhead || !readout || !code || !date || !link || !scrub) return;

  const items = Array.from(root.querySelectorAll<HTMLElement>(".mark"))
    .map((el) => {
      const track = el.parentElement as HTMLElement;
      return { el, track, lane: track.dataset.lane ?? "", x: Number(el.dataset.x) };
    })
    .sort((a, b) => a.x - b.x);

  let current = items.findIndex(({ el }) => el.dataset.href === link.getAttribute("href"));
  let sweep = 0;

  const select = (index: number) => {
    window.clearInterval(sweep);
    items[current]?.el.classList.remove("on");
    current = index;
    const { el, track, lane, x } = items[index];
    const { title = "", href = "", date: day = "" } = el.dataset;
    el.classList.add("on");
    playhead.style.left = `${x}%`;
    readout.style.setProperty("--signal", getComputedStyle(track).getPropertyValue("--signal"));
    code.textContent = el.dataset.code ?? lane;
    date.textContent = day;
    link.textContent = title;
    link.href = href;
    scrub.value = String(index);
    scrub.setAttribute("aria-valuetext", `${title}, ${lane}, ${day}`);
  };

  const nearest = (event: PointerEvent) => {
    const track = items.find(({ track }) => {
      const box = track.getBoundingClientRect();
      return event.clientY >= box.top && event.clientY < box.bottom;
    })?.track;
    const box = (track ?? items[0].track).getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    let best = -1;
    items.forEach((item, i) => {
      if (track && item.track !== track) return;
      if (best < 0 || Math.abs(item.x - x) < Math.abs(items[best].x - x)) best = i;
    });
    return best;
  };

  const follow = (event: PointerEvent) => {
    const index = nearest(event);
    if (index !== current) select(index);
  };

  let pointerType = "mouse";
  lanes.addEventListener("pointerdown", (event) => {
    pointerType = event.pointerType;
    follow(event);
  });
  lanes.addEventListener("pointermove", follow);
  lanes.addEventListener("click", () => {
    if (pointerType === "mouse") link.click();
  });

  scrub.max = String(items.length - 1);
  scrub.hidden = false;
  scrub.addEventListener("input", () => select(Number(scrub.value)));
  scrub.addEventListener("keydown", (event) => {
    if (event.key === "Enter") link.click();
  });
  select(current);
  root.dataset.ready = "";

  // One pass across the lanes on load, at a display's frame rate rather than the screen's.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = items[current].x;
  let frame = 0;
  playhead.style.left = "0%";
  sweep = window.setInterval(() => {
    frame += 1;
    playhead.style.left = `${(target * frame) / SWEEP_FRAMES}%`;
    if (frame >= SWEEP_FRAMES) window.clearInterval(sweep);
  }, FRAME);
}

document.querySelectorAll<HTMLElement>("[data-tracks]").forEach(initTracks);
