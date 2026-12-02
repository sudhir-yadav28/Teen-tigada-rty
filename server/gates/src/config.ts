import { readFileSync } from "node:fs";
import type { GateConfig } from "./types.ts";

const here = new URL(".", import.meta.url);

function merge(base: any, over: any): any {
  if (over === null || typeof over !== "object" || Array.isArray(over)) return over;
  const out: any = { ...base };
  for (const k of Object.keys(over)) out[k] = k in base && base[k] && typeof base[k] === "object" && !Array.isArray(base[k]) ? merge(base[k], over[k]) : over[k];
  return out;
}

/** gates.config.json plus an optional overlay (same idea as the Reshoot config_overlay). Fails early with a plain message. */
export function loadConfig(overlay: Record<string, unknown> = {}): GateConfig {
  const base = JSON.parse(readFileSync(new URL("../gates.config.json", here), "utf8"));
  const cfg = merge(base, overlay) as GateConfig;
  for (const k of ["contrast", "margin", "words", "hook", "beat", "grade", "dead", "patch"] as const) {
    if (!cfg[k] || typeof cfg[k] !== "object") throw new Error(`config: missing section "${k}"`);
  }
  if (!(cfg.patch.max_tries >= 1)) throw new Error("config: patch.max_tries must be at least 1");
  return cfg;
}
