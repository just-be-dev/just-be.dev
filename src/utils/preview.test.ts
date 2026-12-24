import { describe, expect, test } from "bun:test";
import { isPreviewBuild } from "./preview";

describe("isPreviewBuild", () => {
  test("is true for a Workers Build of a branch", () => {
    expect(isPreviewBuild({ WORKERS_CI: "1", WORKERS_CI_BRANCH: "just-be/new-post" })).toBe(true);
  });

  test("is false for main, which deploys to the live site", () => {
    expect(isPreviewBuild({ WORKERS_CI: "1", WORKERS_CI_BRANCH: "main" })).toBe(false);
  });

  test("is false when the branch isn't known", () => {
    expect(isPreviewBuild({ WORKERS_CI: "1" })).toBe(false);
    expect(isPreviewBuild({ WORKERS_CI: "1", WORKERS_CI_BRANCH: "" })).toBe(false);
  });

  test("is false outside of Workers Builds", () => {
    expect(isPreviewBuild({})).toBe(false);
    expect(isPreviewBuild({ WORKERS_CI_BRANCH: "just-be/new-post" })).toBe(false);
  });
});
