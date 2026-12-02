// Shapes the coach speaks. LLM output schema is strict-mode safe: every property required, additionalProperties false, no optionals.
export const STAGE_NAMES = ["Genre", "Story", "Lock", "Look", "References", "Scenes", "Sound", "Post", "Export"] as const;

// The ONLY things a suggestion may change, per stage. Anything else is dropped before the user sees it.
export const FIELDS_BY_STAGE: Record<number, string[]> = {
  0: [], 1: ["story.hook", "story.beat1", "story.beat2", "story.beat3", "story.payoff"], 2: [], 3: ["look.grade"],
  4: [], 5: ["scene.text"], 6: ["bpm"], 7: ["post.caption", "post.hashtags"], 8: []
};
export const ALL_FIELDS = ["none", "story.hook", "story.beat1", "story.beat2", "story.beat3", "story.payoff", "scene.text", "look.grade", "bpm", "post.caption", "post.hashtags"];

// Mirrors the grade ids in dashboard/reelsmith.js (Vinamra's PAL). If the wizard adds one, add it here.
export const GRADE_IDS = ["cinematic-teal-orange", "golden-hour", "clean-bright", "moody-dark", "pastel-soft", "retro-film", "black-white", "neon-night"];

export const LIMITS = { hookWords: 12, textChars: 160, captionChars: 2200, hashtagsMax: 5, wpsMax: 3, bpmMin: 70, bpmMax: 150, suggestionsMax: 3 };

export interface Suggestion { id: string; label: string; why: string; field: string; target: string; value: string; source: "ai" | "built-in" }
export interface CoachReply {
  stage: number; stage_name: string; tip: string; suggestions: Suggestion[];
  source: "ai" | "built-in"; model?: string; cached?: boolean; note?: string;
}

export const COACH_SCHEMA = {
  type: "object",
  properties: {
    tip: { type: "string", description: "One or two plain sentences for a beginner: what to do next on this step." },
    suggestions: {
      type: "array",
      description: "Up to 3 concrete improvements the user can apply with one click.",
      items: {
        type: "object",
        properties: {
          label: { type: "string", description: "Short button text." },
          why: { type: "string", description: "One plain sentence: why this is better." },
          field: { type: "string", enum: ALL_FIELDS },
          target: { type: "string", description: "Scene id such as s1 when field is scene.text, otherwise empty." },
          value: { type: "string", description: "The new value for the field, empty when field is none." }
        },
        required: ["label", "why", "field", "target", "value"],
        additionalProperties: false
      }
    }
  },
  required: ["tip", "suggestions"],
  additionalProperties: false
} as const;

export interface LlmReply { tip: string; suggestions: { label: string; why: string; field: string; target: string; value: string }[] }

/** What the browser may send. Everything is bounded and copied; unknown keys are ignored. */
export interface View {
  stage: number; genre: string; hook: string; beats: string[]; payoff: string; length: number; grade: string; font: string;
  scenes: { id: string; duration_s: number; text: string }[]; bpm: number; caption: string; hashtags: string[];
  defects: { scene: string; type: string; measured: number; threshold: number }[]; locked: boolean;
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v : "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, max);
const num = (v: unknown, lo: number, hi: number, d: number): number => { const n = typeof v === "number" ? v : Number.NaN; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export class BadInput extends Error {}

export function viewOf(raw: any): View {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new BadInput("body must be a JSON object");
  const stage = raw.stage;
  if (!Number.isInteger(stage) || stage < 0 || stage > 8) throw new BadInput("stage must be an integer from 0 to 8");
  const st = raw.story && typeof raw.story === "object" ? raw.story : {};
  const post = raw.post && typeof raw.post === "object" ? raw.post : {};
  const beats = (Array.isArray(st.beats) ? st.beats : []).slice(0, 3).map((b: unknown) => str(b, 300));
  while (beats.length < 3) beats.push("");
  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 12).map((s: any, i: number) => ({
    id: str(s?.id, 12) || `s${i + 1}`, duration_s: num(s?.duration_s, 0.1, 120, 4), text: str(s?.props?.text ?? s?.text, 300)
  }));
  const defects = (Array.isArray(raw.defects) ? raw.defects : []).slice(0, 24).map((d: any) => ({
    scene: str(d?.scene, 12), type: str(d?.type, 24), measured: num(d?.measured, -1e9, 1e9, 0), threshold: num(d?.threshold, -1e9, 1e9, 0)
  }));
  return {
    stage, genre: str(raw.genre, 40), hook: str(st.hook, 300), beats, payoff: str(st.payoff, 300), length: num(st.length, 1, 120, 20),
    grade: str(raw.grade, 40), font: str(raw.font, 40), scenes, bpm: num(raw.bpm, 1, 400, 96), caption: str(post.caption, 2300),
    hashtags: (Array.isArray(post.hashtags) ? post.hashtags : []).slice(0, 40).map((h: unknown) => str(h, 40)),
    defects, locked: raw.locked === true
  };
}
