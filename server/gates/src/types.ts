// The single source of truth for the shapes every stage reads and writes. reel.json hangs off ReelJson.
export type DefectCode =
  | "LOW_CONTRAST" | "MARGIN_CLIP" | "TEXT_TOO_LONG" | "WEAK_HOOK" | "BEAT_DRIFT" | "GRADE_CLIP" | "DEAD_FRAME"
  | "SCENE_MISMATCH" | "TEXT_OVERFLOW" | "BAD_FIELD";

export interface Defect {
  code: DefectCode;
  scene?: string;           // scene id, when the defect belongs to one scene
  measured: number;         // the real number from the check
  threshold: number;
  unit: string;             // "ratio", "fraction", "words/s", "words", "ms", "s", ...
  severity: number;         // 0 = on the line; bigger = worse. Same scale for every code (relative miss).
  detail?: string;
  frame_ref?: string;       // e.g. "s1@75%"
  meta?: Record<string, unknown>;   // extra facts a patch needs, e.g. {side:"crushed"}
}

export interface CaptionProps {
  text: string;
  x: number; y: number; w: number; h: number;   // fractions of the frame
  font_px: number;
  color: string;            // #RRGGBB
  scrim: number;            // 0..1 opacity of a black plate behind the caption
}

export interface Grade {
  exposure: number; contrast: number; saturation: number; temperature: number;
  tint: number; fade: number; vignette: number; grain: number;
}

export interface Scene {
  id: string;
  duration_s: number;
  source: "template" | "footage";
  template?: string;
  caption: CaptionProps;
  refs?: string[];
  status?: "draft" | "approved";
}

export interface ReelJson {
  genre?: string;
  story?: { hook: string; beats: string[]; payoff: string; sources: string[] };
  vibe?: { palette: string[]; font: string; motion: string; cuts_per_10s: number; grade?: string; grade_params?: Grade };
  scenes?: Scene[];
  sound?: { mood: string; bpm: number; cut_times_s: number[] };
  captions?: { t0: number; t1: number; text: string }[];
  post?: { caption: string; hashtags: string[]; plan: string };
}

/** A clean plate: the graded scene frame WITHOUT captions, as a PNG/JPEG path or in-memory buffer. */
export type Plate = string | Uint8Array;
export interface PlateSet { [sceneId: string]: Plate[] }   // up to 5 frames per scene (0/25/50/75/100 %)

export interface GateConfig {
  contrast: { min_normal: number; min_large: number; large_text_px: number; percentile: number; frames_per_scene: number };
  margin: { frac: number };
  words: { max_per_second: number };
  hook: { max_words: number; first_text_max_s: number };
  beat: { max_drift_ms: number };
  grade: { crushed_luma: number; blown_luma: number; max_clipped_share: number };
  dead: { black_min_s: number; black_pix_th: number; freeze_min_s: number; freeze_noise_db: number };
  text_fit: { avg_char_width_em: number; line_height_em: number };
  patch: {
    scrim_steps: number[]; flip_colors: string[]; shift_step: number; shrink_factor: number; min_font_px: number;
    max_tries: number; regress_eps: number; grade_soften_step: number; grade_lift_step: number;
  };
  allowed_fonts: string[];
  genres: string[];
  platform: { caption_max_chars: number; hashtag_max: number };
}
