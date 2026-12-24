// @ts-check

import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import mdx from "@astrojs/mdx";
import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import UnoCSS from "@unocss/astro";
import { satteriMdcToMdx } from "./src/plugins/remark-mdc-to-mdx.ts";
import { satteriMermaidAscii } from "./src/plugins/remark-mermaid-ascii.ts";
import { isPreviewBuild } from "./src/utils/preview.ts";
import cloudflare from "@astrojs/cloudflare";
/**
 * Vite plugin that removes public/assets from the build output. These files
 * are served externally and would otherwise cause miniflare to reject the
 * build (e.g. files exceeding Cloudflare's 25 MiB asset size limit).
 */
function excludePublicAssets() {
  return {
    name: "exclude-public-assets",
    enforce: "post",
    async closeBundle() {
      const assetsDir = fileURLToPath(new URL("./dist/client/assets", import.meta.url));
      await rm(assetsDir, { recursive: true, force: true });
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: "https://just-be.dev",
  output: "static",
  adapter: cloudflare(),
  integrations: [
    mdx({
      syntaxHighlight: "shiki",
      shikiConfig: {
        themes: { light: "github-light-high-contrast", dark: "github-dark-default" },
      },
    }),
    sitemap({ filter: (page) => !new URL(page).pathname.startsWith("/fragments/") }),
    UnoCSS(),
  ],
  vite: {
    plugins: [excludePublicAssets()],
    // Lets branch previews list draft posts. See src/utils/drafts.ts.
    define: { __PREVIEW_BUILD__: JSON.stringify(isPreviewBuild(process.env)) },
    // Pre-bundle deps that are otherwise discovered at request time. Late
    // discovery triggers a re-optimize that deletes chunks the Cloudflare
    // worker runner is still importing, crashing `astro dev` on a cold cache.
    ssr: {
      optimizeDeps: {
        include: [
          "astro/app/manifest",
          "astro/logger/console",
          "astro/zod",
          "astro/virtual-modules/live-config",
          "marked",
        ],
      },
    },
    build: {
      // Keep scripts as external files. The header fragment carries its script
      // into microfrontends whose Content-Security-Policy forbids inline scripts.
      assetsInlineLimit: (file) => (file.endsWith(".js") ? false : undefined),
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
  },
  markdown: {
    processor: satteri({
      mdastPlugins: [satteriMermaidAscii(), satteriMdcToMdx()],
      features: { directive: true, gfm: true },
    }),
    shikiConfig: {
      themes: { light: "github-light-high-contrast", dark: "github-dark-default" },
    },
  },
});
