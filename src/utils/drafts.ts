// Set by `vite.define` in astro.config.mjs, true only in branch preview builds.
declare const __PREVIEW_BUILD__: boolean;

/** Draft posts are listed in development and in branch previews, never on the live site. */
export const showDrafts: boolean = import.meta.env.DEV || __PREVIEW_BUILD__;
