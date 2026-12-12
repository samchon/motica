import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { DEGREES_PER_RADIAN } from "./DEGREES_PER_RADIAN";
import { EQUINE_LATERAL_MAXIMUM } from "./EQUINE_LATERAL_MAXIMUM";
import type { EquineLateralTechnique } from "./EquineLateralTechnique";
import type { IEquineLateralWindow } from "./IEquineLateralWindow";

/**
 * Admit one figure on its leg and fix its heading offset.
 * @param archetype The source archetype name.
 * @param index The leg's zero-based index.
 * @param leg The leg.
 * @param technique The figure.
 * @param plan The admitted trajectory plan.
 * @param hooves The neutral hoof endpoints in model metres.
 * @param centred The stance centres of a moving limb: each neutral hoof
 * brought fore and aft under its attachment, in model metres.
 * @returns The figure's window or the finding for its leg, blend or angle.
 */
export function admitEquineLateral(
  archetype: string,
  index: number,
  leg: AutoMovieArchetypeQuadruped.IRideLeg,
  technique: EquineLateralTechnique,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  hooves: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>
  >,
  centred: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>
  >,
): AutoMovieArchetype.IAdmission<IEquineLateralWindow> {
  const span: AutoMovieArchetypeTrajectory.ILegSpan = plan.legSpans[index]!;
  const from: number = plan.when(span.from);
  const to: number = plan.when(span.from + span.span);
  if (leg.reverse === true || (leg.rise ?? 0) !== 0)
    return refuse("A lateral figure needs a level forward leg");
  if (technique.blend <= 0 || 2 * technique.blend > to - from)
    return refuse("The entry and the recovery must fit inside the leg");
  let yaw: number;
  if (technique.kind === "pirouette") {
    if (leg.kind !== "turn")
      return refuse("A pirouette needs a turn leg about the haunches");
    const left: boolean = leg.angle > 0;
    const pivot: IAutoMovieVector3 = left ? hooves.leftHind : hooves.rightHind;
    const reach: number = Math.hypot(pivot.x, pivot.z);
    const width: number = Math.abs(hooves.leftHind.x - hooves.rightHind.x);
    if (leg.radius < reach || leg.radius - reach > width)
      return refuse(
        `A pirouette radius must lie between the pivot hoof's ${reach} m and that plus the ${width} m hind track width`,
      );
    const bearing: number = Math.atan2(pivot.x, pivot.z) * DEGREES_PER_RADIAN;
    yaw = (left ? 90 : -90) - bearing;
  } else {
    if (leg.kind !== "straight")
      return refuse("Shoulder-in, leg-yielding and half-pass need a straight leg");
    const sign: number = technique.toward === "left" ? -1 : 1;
    if (technique.kind === "shoulder-in") {
      const fore: IAutoMovieVector3 =
        technique.toward === "left" ? centred.leftFore : centred.rightFore;
      const hind: IAutoMovieVector3 =
        technique.toward === "left" ? centred.rightHind : centred.leftHind;
      yaw = -Math.atan2(fore.x - hind.x, fore.z - hind.z) * DEGREES_PER_RADIAN;
    } else {
      if (technique.angle <= 0 || technique.angle > EQUINE_LATERAL_MAXIMUM)
        return refuse(`The angle must lie above 0 and at most ${EQUINE_LATERAL_MAXIMUM} degrees`);
      yaw = sign * technique.angle;
    }
  }
  return { success: true, value: { kind: technique.kind, from, to, blend: technique.blend, yaw } };

  /**
   * Report the leg that cannot carry the figure.
   */
  function refuse(reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: `legs[${index}].equineFootwork`,
      value: technique,
      feasible: null,
      reason,
      fix: "Choose a leg and angle the figure admits.",
    });
  }
}
