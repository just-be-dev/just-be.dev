/**
 * Whether this is a Cloudflare Workers Builds run for a branch other than
 * `main`, which uploads a preview without deploying it. Anything that doesn't
 * name another branch counts as production.
 *
 * https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
 */
export function isPreviewBuild(env: Record<string, string | undefined>): boolean {
  const branch = env.WORKERS_CI_BRANCH;
  return env.WORKERS_CI === "1" && Boolean(branch) && branch !== "main";
}
