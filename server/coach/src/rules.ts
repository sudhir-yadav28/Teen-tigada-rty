// Built-in coach: plain rules, no key, no network. Runs when there is no key or the model fails, and always gives a beginner a next step.
import { trimWords } from "../../gates/src/patch.ts";
import { wordCount } from "../../gates/src/simple.ts";
import { LIMITS, STAGE_NAMES } from "./schema.ts";
import type { CoachReply, Suggestion, View } from "./schema.ts";

let seq = 0;
const sug = (label: string, why: string, field: string, target: string, value: string): Suggestion =>
  ({ id: `b${++seq}`, label, why, field, target, value, source: "built-in" });

const DEFECT_WORDS: Record<string, string> = {
  LOW_CONTRAST: "the text is hard to read on this background",
  MARGIN_CLIP: "the text sits too close to the edge, where the app can cover it",
  TEXT_TOO_LONG: "there are too many words for the time on screen",
  GRADE_CLIP: "the look turns shadows pure black or highlights pure white",
  DEAD_FRAME: "this frame is almost empty",
  BEAT_DRIFT: "a cut lands away from the beat"
};

export function ruleCoach(v: View): CoachReply {
  const out: Suggestion[] = [];
  let tip = "";
  switch (v.stage) {
    case 0:
      tip = v.genre ? "Good pick. You can change it later. Press Approve and continue when you are ready." : "Pick the kind of reel you want. If unsure, choose the one closest to your story. It sets sensible defaults for the look.";
      break;
    case 1: {
      const n = wordCount(v.hook);
      if (!v.hook.trim()) tip = "Start with the hook: one short line that makes someone stop scrolling. Say what is surprising or what is at stake, in 12 words or fewer.";
      else if (n > LIMITS.hookWords) {
        tip = `Your hook has ${n} words. Viewers decide in about one second, so shorter wins. Try the shorter version below.`;
        const t = trimWords(v.hook, LIMITS.hookWords);
        if (t && t !== v.hook.trim()) out.push(sug(`Shorten to ${wordCount(t)} words`, "Short hooks are read in the first second.", "story.hook", "", t));
      } else if (v.beats.some((b) => !b.trim()) || !v.payoff.trim()) tip = "Hook looks good. Now fill the three beats (what happens, in order) and the payoff (how it ends or what it means).";
      else tip = "Story is complete. If you state facts or numbers, add a source link so people can trust it.";
      break;
    }
    case 2:
      tip = v.hook.trim() && v.payoff.trim() ? "Read the story out loud once. If it sounds right, lock it. Locking keeps the rest of the reel consistent." : "The story is not finished yet. Go back one step and fill the missing lines before you lock it.";
      break;
    case 3:
      tip = "Try the recommended look first, then click others to compare. Pick the one that feels like your story. A green check means text will stay readable and the picture keeps its shadows and highlights.";
      if (v.defects.some((d) => d.type === "GRADE_CLIP")) tip += " This look clips some shadows or highlights: press Soften this look automatically.";
      break;
    case 4:
      tip = "Open the search links to find pictures with the same mood for each scene, and upload the ones you like. Your own images always look more real than stock.";
      break;
    case 5: {
      const bad = v.defects.filter((d) => ["LOW_CONTRAST", "MARGIN_CLIP", "TEXT_TOO_LONG"].includes(d.type));
      if (!bad.length) { tip = "Every scene passes the checks. Click each scene to read it once as a viewer would, then continue."; break; }
      const w = bad[0];
      tip = `Scene ${w.scene.replace(/^s/i, "")}: ${DEFECT_WORDS[w.type] ?? "a check failed"}. Press Fix problems automatically, or use the suggestion below.`;
      for (const d of bad) {
        if (d.type !== "TEXT_TOO_LONG" || out.length >= LIMITS.suggestionsMax) continue;
        const sc = v.scenes.find((x) => x.id === d.scene); if (!sc) continue;
        const budget = Math.max(1, Math.floor(LIMITS.wpsMax * sc.duration_s + 1e-9));
        const t = trimWords(sc.text, budget);
        if (t && t !== sc.text.trim() && wordCount(t) <= budget) out.push(sug(`Cut scene ${d.scene.replace(/^s/i, "")} to ${wordCount(t)} words`, `Viewers read about ${LIMITS.wpsMax} words a second.`, "scene.text", sc.id, t));
      }
      break;
    }
    case 6:
      tip = v.defects.some((d) => d.type === "BEAT_DRIFT")
        ? "Some cuts land off the beat. Press Snap cuts to the beat. Cuts on the beat feel smoother."
        : "Pick a tempo that matches the mood, or upload music you own and we find its tempo. Cuts that land on the beat feel professional.";
      break;
    case 7: {
      if (!v.caption.trim()) {
        const t = [v.hook.trim().replace(/[.!?]+$/, ""), v.payoff.trim().replace(/[.!?]+$/, "")].filter(Boolean).join(". ");
        tip = "Write a short post caption: the hook, then a reason to watch. End with a question so people comment.";
        if (t) out.push(sug("Use hook and payoff as the caption", "A caption that repeats the story's best lines is a safe start.", "post.caption", "", t + "."));
      } else if (v.hashtags.length > LIMITS.hashtagsMax) {
        tip = `You have ${v.hashtags.length} hashtags. More than ${LIMITS.hashtagsMax} looks like spam and can reduce reach. Keep the most specific ones.`;
        out.push(sug(`Keep the first ${LIMITS.hashtagsMax}`, "Fewer, more specific tags work better.", "post.hashtags", "", v.hashtags.slice(0, LIMITS.hashtagsMax).map((t) => t.replace(/^#/, "")).join(" ")));
      } else tip = "Good. Post when your followers are active and reply to comments in the first hour.";
      break;
    }
    default:
      tip = v.defects.length ? "The final check found problems. Go back to the Scenes step and press Fix problems automatically, then come back." : "All checks pass. Export your reel, then play it once on your phone before you post.";
  }
  return { stage: v.stage, stage_name: STAGE_NAMES[v.stage], tip, suggestions: out.slice(0, LIMITS.suggestionsMax), source: "built-in" };
}
