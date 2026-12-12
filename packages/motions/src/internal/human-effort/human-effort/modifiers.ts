import type { IAutoMovieMotionHumanEffort } from "@automovie/interface";
import { HumanMotionBound } from "../../human-refusal-diagnostics/HumanMotionBound";


/*
 * Laban Effort as numbers: the four motion factors a mood or a character's
 * manner sets, turned into the multipliers everyday laws read for their tempo,
 * extent, steps, arm swing, elbow width and path curvature.
 *
 * Laban Movement Analysis describes the quality of a movement by four Effort
 * factors, each between two poles: Weight (light to strong), Time (sustained to
 * sudden), Space (indirect to direct) and Flow (free to bound). EMOTE (Chi,
 * Costa, Zhao and Badler 2000, SIGGRAPH) showed that these factors can be
 * applied to any keyed or procedural motion as changes of timing, path
 * curvature and limb volume; Zhao and Badler (2005, Graphical Models 67:1)
 * related them to measured kinematics. The mapping here keeps EMOTE's
 * directions:
 *
 * - Time sets the tempo: sudden movements are shorter, sustained ones longer
 *   (duration factor `1 - 0.3 time`).
 * - Flow sets the extent and the body's volume: bound movement is held in, with
 *   shorter steps, less arm swing and the elbows near the body; free movement
 *   is released outward (extent `1 - 0.15 flow`, step length `1 - 0.15 flow`,
 *   arm swing `1 - 0.4 flow`, elbow width `-0.15 flow` upper-arm lengths).
 *   Malfoy's embarrassed walk, bound flow with shorter steps and the elbows in,
 *   is this pole.
 * - Weight sets the force: strong movement reaches farther and swings the arms
 *   more, light movement less (extent `+0.1 weight`, arm swing `+0.2 weight`).
 * - Space sets the path: indirect movement curves, lateral deviation `0.15 max(0,
 *   -space)` of the path length; direct movement goes straight.
 *
 * The coefficients are provisional: EMOTE's own parameter values were set by a
 * Laban analyst rather than measured, and no study located gives population
 * values. Each factor changes its quantities monotonically, and a neutral
 * Effort (all zero) leaves every law unchanged.
 */

/**
 * The modifiers of an Effort.
 * Parameter effort: The factors; absent ones are neutral.
 * Returns: The modifiers.
 * When a factor lies outside [-1, 1].
 */
export function modifiers(
  effort: IAutoMovieMotionHumanEffort.IEffort = {},
): IAutoMovieMotionHumanEffort.IModifiers {
  function f(value: number | undefined, name: string): number {
    const v: number = value ?? 0;
    return HumanMotionBound.within(`effort.${name}`, v, -1, 1);
  }
  const weight: number = f(effort.weight, "weight");
  const time: number = f(effort.time, "time");
  const space: number = f(effort.space, "space");
  const flow: number = f(effort.flow, "flow");
  return {
    tempo: 1 - 0.3 * time,
    extent: (1 - 0.15 * flow) * (1 + 0.1 * weight),
    step: 1 - 0.15 * flow,
    swing: (1 - 0.4 * flow) * (1 + 0.2 * weight),
    elbow: -0.15 * flow,
    curvature: 0.15 * Math.max(0, -space),
  };
}
