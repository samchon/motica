import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { QUADRUPED_LEADED_GAITS } from "./QUADRUPED_LEADED_GAITS";
import { ofQuadrupedGaitArchetype } from "./ofQuadrupedGaitArchetype";

/** Reads a foot's touchdown as a fraction of the stride. */
export function phaseQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  stride: AutoMovieArchetypeQuadrupedGait.IStride,
  limb: AutoMovieArchetypeQuadrupedBody.Limb,
  phases: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, number>> = ofQuadrupedGaitArchetype(species, stride.gait).phases,
): number {
  if (stride.lead === "left" || !QUADRUPED_LEADED_GAITS.includes(stride.gait))
    return phases[limb];
  const mirror: AutoMovieArchetypeQuadrupedBody.Limb =
    limb === "leftFore"
      ? "rightFore"
      : limb === "rightFore"
        ? "leftFore"
        : limb === "leftHind"
          ? "rightHind"
          : "leftHind";
  const shifted: number = phases[mirror] - phases.rightFore;
  return shifted < 0 ? shifted + 1 : shifted;
}
