// Typed contract for reel.json, checked with Ajv (open source, JSON Schema 2020-12). Stage gates call this first: a bad field never reaches the next stage.
import { Ajv2020 } from "ajv/dist/2020.js";
import type { ReelJson } from "./types.ts";

const hex = { type: "string", pattern: "^#[0-9a-fA-F]{6}$" };
const frac = { type: "number", minimum: 0, maximum: 1 };

export const REEL_SCHEMA = {
  $id: "https://reelsmith.local/reel.schema.json",
  type: "object",
  additionalProperties: false,
  properties: {
    genre: { type: "string", minLength: 1 },
    story: {
      type: "object", additionalProperties: false, required: ["hook", "beats", "payoff", "sources"],
      properties: { hook: { type: "string", minLength: 1 }, beats: { type: "array", items: { type: "string" }, minItems: 1 },
                    payoff: { type: "string" }, sources: { type: "array", items: { type: "string" } } },
    },
    vibe: {
      type: "object", additionalProperties: false, required: ["palette", "font", "motion", "cuts_per_10s"],
      properties: { palette: { type: "array", items: hex }, font: { type: "string" }, motion: { type: "string" },
                    cuts_per_10s: { type: "number", minimum: 0 }, grade: { type: "string" },
                    grade_params: { type: "object", additionalProperties: false,
                      required: ["exposure", "contrast", "saturation", "temperature", "tint", "fade", "vignette", "grain"],
                      properties: Object.fromEntries(["exposure", "contrast", "saturation", "temperature", "tint", "fade", "vignette", "grain"].map((k) => [k, { type: "number", minimum: -2, maximum: 2 }])) } },
    },
    scenes: {
      type: "array", minItems: 1,
      items: {
        type: "object", additionalProperties: false, required: ["id", "duration_s", "source", "caption"],
        properties: {
          id: { type: "string", minLength: 1 }, duration_s: { type: "number", exclusiveMinimum: 0 },
          source: { enum: ["template", "footage"] }, template: { type: "string" },
          refs: { type: "array", items: { type: "string" } }, status: { enum: ["draft", "approved"] },
          caption: { type: "object", additionalProperties: false, required: ["text", "x", "y", "w", "h", "font_px", "color", "scrim"],
            properties: { text: { type: "string" }, x: frac, y: frac, w: { ...frac, exclusiveMinimum: 0 }, h: { ...frac, exclusiveMinimum: 0 },
                          font_px: { type: "number", minimum: 1 }, color: hex, scrim: frac } },
        },
      },
    },
    sound: { type: "object", additionalProperties: false, required: ["mood", "bpm", "cut_times_s"],
      properties: { mood: { type: "string" }, bpm: { type: "number", exclusiveMinimum: 0 }, cut_times_s: { type: "array", items: { type: "number", minimum: 0 } } } },
    captions: { type: "array", items: { type: "object", additionalProperties: false, required: ["t0", "t1", "text"],
      properties: { t0: { type: "number", minimum: 0 }, t1: { type: "number", minimum: 0 }, text: { type: "string" } } } },
    post: { type: "object", additionalProperties: false, required: ["caption", "hashtags", "plan"],
      properties: { caption: { type: "string" }, hashtags: { type: "array", items: { type: "string" } }, plan: { type: "string" } } },
  },
} as const;

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validateFn = ajv.compile(REEL_SCHEMA);

export function validateReel(reel: unknown): { ok: boolean; errors: string[] } {
  const ok = validateFn(reel) as boolean;
  const errors = ok ? [] : (validateFn.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message}`);
  if (ok) {
    const sc = (reel as ReelJson).scenes ?? [];
    const ids = new Set<string>();
    for (const s of sc) { if (ids.has(s.id)) errors.push(`/scenes duplicate id ${s.id}`); ids.add(s.id); }
  }
  return { ok: errors.length === 0, errors };
}
