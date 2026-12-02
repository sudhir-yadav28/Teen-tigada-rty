// The harness rule: the model proposes, plain code disposes. Every suggestion passes through here before a user sees it.
import { wordCount } from "../../gates/src/simple.ts";
import { FIELDS_BY_STAGE, GRADE_IDS, LIMITS } from "./schema.ts";
import type { View } from "./schema.ts";

export interface Raw { label: string; why: string; field: string; target: string; value: string }

const URL_RE = /https?:\/\/|www\./i;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Returns a reason string when the suggestion must be dropped, or null when it is safe to show and apply. */
export function rejectReason(s: Raw, v: View): string | null {
  if (!clean(s.label) || !clean(s.why)) return "missing label or reason";
  if (s.label.length > 60 || s.why.length > 240) return "label or reason too long";
  if (URL_RE.test(s.label + s.why + s.value)) return "links are not allowed (no invented sources)";
  if (s.field === "none") return null;
  if (!(FIELDS_BY_STAGE[v.stage] ?? []).includes(s.field)) return `field ${s.field} is not allowed on this step`;
  const val = clean(s.value);
  switch (s.field) {
    case "story.hook": {
      if (!val || val.length > LIMITS.textChars) return "hook empty or too long";
      if (wordCount(val) > LIMITS.hookWords) return `hook has ${wordCount(val)} words; the limit is ${LIMITS.hookWords}`;
      return null;
    }
    case "story.beat1": case "story.beat2": case "story.beat3": case "story.payoff":
      return !val || val.length > LIMITS.textChars ? "line empty or too long" : null;
    case "scene.text": {
      const sc = v.scenes.find((x) => x.id === s.target);
      if (!sc) return `no scene ${s.target || "(blank)"}`;
      const budget = Math.floor(LIMITS.wpsMax * sc.duration_s + 1e-9);
      if (!val) return "caption empty";
      if (wordCount(val) > budget) return `caption has ${wordCount(val)} words; this scene fits ${budget}`;
      return null;
    }
    case "look.grade": return GRADE_IDS.includes(s.value.trim()) ? null : "unknown look";
    case "bpm": {
      if (!/^\d{2,3}$/.test(s.value.trim())) return "tempo must be a whole number";
      const n = Number(s.value);
      return n >= LIMITS.bpmMin && n <= LIMITS.bpmMax ? null : `tempo must be ${LIMITS.bpmMin} to ${LIMITS.bpmMax}`;
    }
    case "post.caption": return !val || val.length > LIMITS.captionChars ? "post caption empty or too long" : null;
    case "post.hashtags": {
      const tags = val.split(/[\s,]+/).filter(Boolean).map((t) => t.replace(/^#/, ""));
      if (!tags.length || tags.length > LIMITS.hashtagsMax) return `use 1 to ${LIMITS.hashtagsMax} hashtags`;
      return tags.every((t) => /^[\p{L}\p{N}_]{1,40}$/u.test(t)) ? null : "hashtags may hold only letters, numbers and _";
    }
    default: return "unknown field";
  }
}

/** Normalise a value the way the wizard stores it (hashtags without #, single spaces). */
export function normalise(field: string, value: string): string {
  if (field === "post.hashtags") return value.split(/[\s,]+/).filter(Boolean).map((t) => t.replace(/^#/, "")).join(" ");
  if (field === "bpm" || field === "look.grade") return value.trim();
  return clean(value);
}
