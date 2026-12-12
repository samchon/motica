import type { AutoMovieEngineMotionSail } from "../../motion/AutoMovieEngineMotionSail";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

export function refused(
  type: AutoMovieEngineMotionSail.RefusalKind,
  axis: string,
  value: number,
): IKernelRefusal<AutoMovieEngineMotionSail.RefusalKind> {
  const fixes = {
    size: "Supply dimensions in the stated range.",
    luff: "Choose a drawing heading across the wind.",
    capsize: "Reef the sail or reduce the turn rate.",
    speed: "Choose a speed in the planing range.",
    porpoise: "Move the centre of mass forward.",
  };
  return {
    success: false,
    type,
    axis,
    value,
    feasible: null,
    fix: fixes[type],
  };
}
