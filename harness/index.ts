// Browser-safe entry point. Node-only helpers live in harness/node.ts.
export { CONFIG } from "./config";
export { gateStage, score, wrapCount, PRESET_KEYWORDS, type GateContext, type GateResult } from "./gates";
export { patchFor, type Patch } from "./patches";
export { runStageLoop, type LoopOptions } from "./loop";
export { GRADES, recommendGrade, gradeFor, gradeToCss, gradeToFfmpeg, applyGrade } from "./grades";
export * from "./pixels";
