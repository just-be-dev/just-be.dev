import { cloaked } from "./cloaked";
import type { Demo } from "./engine";
import { geist } from "./geist";
import { hex } from "./hex";
import { moonotype } from "./moonotype";
import { shellvetica } from "./shellvetica";
import { stet } from "./stet";

export const demos = {
  cloaked,
  geist,
  hex,
  moonotype,
  shellvetica,
  stet,
} satisfies Record<string, Demo>;

export type DemoName = keyof typeof demos;
