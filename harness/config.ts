// Harness thresholds: starting values from docs/PLAN.md sections 4 and 7. One place, so the score is reproducible.
export const CONFIG = {
  max_tries: 3,
  hook_max_words: 12,
  first_text_by_s: 1.0,
  target_min_s: 15,
  target_max_s: 30,
  length_tolerance_s: 0.5,
  contrast_normal: 4.5,
  contrast_large: 3.0,
  large_text_px: 72,            // at 1080x1920: roughly WCAG "large" (24 pt) scaled to a phone frame
  safe_margin: 0.05,
  max_words_per_s: 3.0,
  beat_tolerance_s: 0.08,
  grade_clip_share: 0.05,       // share of pixels crushed (L < 0.01) or blown (L > 0.98) allowed after grading
  allowed_fonts: ["Inter", "Poppins", "Montserrat", "Bebas Neue", "Playfair Display", "DM Sans", "Space Grotesk"],
  post_caption_max_chars: { instagram: 2200, youtube_shorts: 100, tiktok: 2200 },
  hashtags_max: { instagram: 30, youtube_shorts: 15, tiktok: 10 },
  min_queries_per_scene: 3,
  frame: { width: 1080, height: 1920 },
} as const;
export type Config = typeof CONFIG;
