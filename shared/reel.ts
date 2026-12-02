// Reelsmith shared contract (HUMAN-owned, frozen; a change needs the repo owner's "H-C yes").
// reel.json is the single document every stage reads and extends. Stage logs go to runs/<run_id>/<stage>_vN.json.
// Coordinates are fractions of the frame (0..1), origin top-left. Times are seconds.
import { z } from "zod";

export const GENRES = [
  "startup-story", "tech-explainer", "travel", "food", "fitness", "motivation", "education", "product-launch",
] as const;
export const Genre = z.enum(GENRES);

export const GRADE_PRESETS = [
  "cinematic_teal_orange", "golden_hour", "clean_bright", "moody_dark", "pastel_soft", "retro_film", "black_white", "neon_night",
] as const;
export const GradePresetId = z.enum(GRADE_PRESETS);

export const Grade = z.object({
  preset: GradePresetId,
  exposure: z.number(), contrast: z.number(), saturation: z.number(), temperature: z.number(),
  tint: z.number(), fade: z.number(), vignette: z.number(), grain: z.number(),
});

export const StoryIdea = z.object({
  id: z.string(),
  hook: z.string(),
  beats: z.array(z.object({ text: z.string(), duration_s: z.number().positive() })).length(3),
  payoff: z.string(),
  sources: z.array(z.string()),
});

export const Story = StoryIdea.extend({ locked: z.boolean() });

export const Vibe = z.object({
  palette: z.array(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).min(2),
  text_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  bg_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  font: z.string(),
  motion: z.enum(["snappy", "smooth", "calm"]),
  cuts_per_10s: z.number().positive(),
  grade: Grade,
  grade_recommended: GradePresetId,
  grade_reason: z.string(),
});

export const Caption = z.object({
  text: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number(),
  font_px: z.number().positive(), color: z.string().regex(/^#[0-9A-Fa-f]{6}$/), scrim: z.number().min(0).max(1),
});

export const TEMPLATES = ["kinetic_headline", "split_text", "image_zoom", "big_number", "gradient_shapes", "chat_bubbles", "footage"] as const;

export const Scene = z.object({
  id: z.string(),
  duration_s: z.number().positive(),
  script_line: z.string(),
  source: z.enum(["template", "footage"]),
  template: z.enum(TEMPLATES),
  props: z.record(z.unknown()),            // template-specific; the LLM edits props only, never React code
  caption: Caption,
  refs: z.array(z.string()),
  still: z.string().optional(),            // path of the rendered still (stage 6), relative to the repo root
  status: z.enum(["draft", "approved"]),
});

export const Reference = z.object({ scene: z.string(), queries: z.array(z.string()), links: z.array(z.string()), uploads: z.array(z.string()) });

export const Sound = z.object({ mood: z.string(), bpm: z.number().positive(), cut_times_s: z.array(z.number()), beat_offset_s: z.number() });

export const TimedCaption = z.object({ t0: z.number(), t1: z.number(), text: z.string() });

export const Post = z.object({ caption: z.string(), hashtags: z.array(z.string()), plan: z.string(), platform: z.enum(["instagram", "youtube_shorts", "tiktok"]) });

export const Reel = z.object({
  schema_version: z.literal(1),
  run_id: z.string(),
  cached_llm: z.boolean(),                 // true = LLM outputs were produced offline and cached (no key at runtime)
  aspect: z.literal("9:16"),
  target_s: z.number().min(15).max(30),
  genre: Genre.optional(),
  ideas: z.array(StoryIdea).optional(),
  story: Story.optional(),
  vibe: Vibe.optional(),
  references: z.array(Reference).optional(),
  scenes: z.array(Scene).optional(),
  sound: Sound.optional(),
  captions: z.array(TimedCaption).optional(),
  post: Post.optional(),
  video: z.string().optional(),
});
export type Reel = z.infer<typeof Reel>;
export type Scene = z.infer<typeof Scene>;
export type Caption = z.infer<typeof Caption>;
export type StoryIdea = z.infer<typeof StoryIdea>;
export type Vibe = z.infer<typeof Vibe>;
export type Sound = z.infer<typeof Sound>;
export type Post = z.infer<typeof Post>;
export type Grade = z.infer<typeof Grade>;

export const STAGES = ["genre", "ideas", "story", "vibe", "references", "scenes", "sound", "captions", "final"] as const;
export type StageName = (typeof STAGES)[number];

export const DEFECTS = [
  "BAD_ENUM", "MISSING_FIELD", "WEAK_HOOK", "LENGTH_MISMATCH", "NO_SOURCE", "LOW_CONTRAST", "FONT_NOT_ALLOWED",
  "GRADE_CLIP", "QUERY_OFF_PRESET", "BAD_LINK", "MARGIN_CLIP", "TEXT_OVERFLOW", "TEXT_TOO_LONG", "BEAT_DRIFT",
  "POST_TOO_LONG", "TOO_MANY_HASHTAGS", "DEAD_FRAME", "SCENE_MISMATCH",
] as const;
export type DefectType = (typeof DEFECTS)[number];

/** One failed check. severity = how far past the threshold, as a fraction of the threshold. */
export interface Defect {
  stage: StageName; type: DefectType; target: string; measured: number; threshold: number; unit: string;
  severity: number; message: string;
}

/** One patch attempt inside the bounded loop (max tries from harness/config.json). */
export interface PatchStep {
  try: number; defect: DefectType; target: string; patch: string;
  before: unknown; after: unknown; target_fixed: boolean; new_defects: Defect[];
  outcome: "committed" | "rolled_back" | "escalated";
}

/** What harness/loop.ts writes to runs/<run_id>/<stage>_vN.json. */
export interface StageLog {
  schema_version: 1; run_id: string; stage: StageName; version: number; started_at: string;
  cached_llm: boolean; checks: number; defects_before: Defect[]; steps: PatchStep[]; defects_after: Defect[];
  score_before: number; score_after: number; status: "pass" | "patched" | "escalated"; runtime_ms: number;
}
