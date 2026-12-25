/**
 * Fetch one of the game's files. The assets server allows whichever of our sites asked, and
 * browsers keep that answer for an hour, so a file cached by one site can be refused on another
 * (just-be.dev and a preview, say). Asking again without the cache gets a fresh answer.
 */
export async function download(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url).catch(() => fetch(url, { cache: "reload" }));
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.arrayBuffer();
}
