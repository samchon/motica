import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanLogRoll,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The half turns: the count, or as many as bring the pelvis nearest the
 * place, rounded to the end's parity (a half turn flips the back and the
 * front).
 */
export function count(
  p: IAutoMovieMotionHumanLogRoll,
  turn: number,
  step: number,
  pelvis: IAutoMovieVector3,
  travel: IAutoMovieVector3,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (p.type === "halfTurns") return { success: true, value: p.halfTurns };
  const along: number =
    (p.to.x - pelvis.x) * travel.x + (p.to.z - pelvis.z) * travel.z;
  if (along <= step / 2)
    return refuseHumanMotion({
      kind: "reach",
      axis: "to",
      value: p.to,
      reason: `the place lies ${(along * 1000).toFixed(0)} mm toward the side rolled to, less than half a half turn's ${((step / 2) * 1000).toFixed(0)} mm`,
      fix: "name a place farther along the side rolled toward",
    });
  const raw: number = Math.max(1, Math.round(along / step));
  if (p.end === undefined) return { success: true, value: raw };
  const flips: boolean = (p.end === "supine") !== Math.abs(turn) < 90;
  if ((raw % 2 === 1) === flips) return { success: true, value: raw };
  const value: number = raw - 1 >= 1 &&
    Math.abs(along - (raw - 1) * step) <= Math.abs(along - (raw + 1) * step)
    ? raw - 1
    : raw + 1;
  return { success: true, value };
}
