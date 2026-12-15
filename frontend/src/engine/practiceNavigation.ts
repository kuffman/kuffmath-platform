import { PAPERS, topicsForPaper } from "../curriculum/cambridge-9709/curriculum";
import type { PreUniModuleId } from "../types/math";
export type PracticeMode = "cambridge" | "legacy" | "all";
export function practiceDestination(module: PreUniModuleId, topic = "mixed") {
  const paper = PAPERS.find(p => p.module === module);
  return { mode: paper ? "cambridge" as const : "legacy" as const, module,
    topic: paper && topicsForPaper(paper.id).some(t => t.id === topic) ? topic : "mixed" };
}
export function practiceSelection(mode: PracticeMode, module: PreUniModuleId = "all", topic = "mixed") {
  const selection = practiceDestination(module, topic);
  if (mode === "cambridge" && selection.mode !== "cambridge") return practiceDestination("alevel_p1_pure");
  if (mode === "legacy" && selection.mode !== "legacy") return practiceDestination("all");
  return selection;
}

/** Bring the destination into view, including nested scroll containers. */
export function revealPracticeTarget(target: Pick<HTMLElement, "focus" | "scrollIntoView"> | null) {
  if (!target) return;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start", inline: "nearest", behavior: "auto" });
}
