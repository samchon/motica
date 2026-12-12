import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLameness } from "../../animals/AutoMovieArchetypeQuadrupedLameness";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { aboutEquinePitch } from "./aboutEquinePitch";
import { centreQuadrupedLamenessArchetype } from "./centreQuadrupedLamenessArchetype";
import { headQuadrupedLamenessArchetype } from "./headQuadrupedLamenessArchetype";
import { pelvisQuadrupedLamenessArchetype } from "./pelvisQuadrupedLamenessArchetype";
import { raiseQuadrupedLamenessArchetype } from "./raiseQuadrupedLamenessArchetype";
import { shareQuadrupedLamenessArchetype } from "./shareQuadrupedLamenessArchetype";

/** Admit a lameness and prepare its offsets from the animal's neutral geometry. */
export function prepareQuadrupedLamenessArchetype(
  archetype: string,
  lameness: AutoMovieArchetypeQuadrupedLameness.ILameness | undefined,
  legs: readonly AutoMovieArchetypeQuadruped.IRideLeg[],
  fallback: AutoMovieArchetypeQuadrupedGait.Gait,
  parts: readonly IAutoMovieModelPart[],
  limbs: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>
  >,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedLameness.Offset | undefined> {
  if (lameness === undefined) return { success: true, value: undefined };
  if (
    lameness === null ||
    !(lameness.limb in limbs) ||
    !["subtle", "mild", "moderate"].includes(lameness.grade)
  )
    return refuse("Name a limb and one of the grades subtle, mild or moderate");
  if (
    legs.some((leg: AutoMovieArchetypeQuadruped.IRideLeg): boolean => {
      const gait: AutoMovieArchetypeQuadrupedGait.Gait = leg.gait ?? fallback;
      return gait !== "walk" && gait !== "trot";
    })
  )
    return refuse(
      "Lameness is measured at the walk and trot only; name walk or trot on every leg",
    );
  const fore: boolean = lameness.limb.endsWith("Fore");
  const nodder: AutoMovieArchetypeQuadrupedBody.Limb | undefined = fore
    ? lameness.limb
    : lameness.compensation === true
      ? lameness.limb.startsWith("left")
        ? "leftFore"
        : "rightFore"
      : undefined;
  const withers: number = (limbs.leftFore[0]!.z + limbs.rightFore[0]!.z) / 2;
  const rear: IAutoMovieVector3 = centreQuadrupedLamenessArchetype(
    parts,
    "hindquarters",
  );
  const pivot: number = (withers + 0.55 * rear.z) / 1.55;
  const tiltAngle: number = fore
    ? 0
    : Math.asin(
        pelvisQuadrupedLamenessArchetype(lameness.grade) / (pivot - rear.z),
      );
  // The hind's pitch already lowers the head during the lame hind's stance, the ipsilateral fore's half-stride away; a compensatory nod adds only what the measured head asymmetry wants beyond it.
  const skull: IAutoMovieVector3 = centreQuadrupedLamenessArchetype(
    parts,
    "head",
  );
  const passive: number =
    (skull.z - pivot) * Math.sin(tiltAngle) -
    skull.y * (Math.cos(tiltAngle) - 1);
  const nodAngle: number =
    nodder === undefined
      ? 0
      : raiseQuadrupedLamenessArchetype(
          parts,
          fore
            ? headQuadrupedLamenessArchetype(lameness.grade)
            : headQuadrupedLamenessArchetype("subtle") - passive,
        );
  const value: AutoMovieArchetypeQuadrupedLameness.Offset = (
    strides: Pick<IQuadrupedStridePlanPlan, "landing" | "latest">,
    phase: number,
    timing: AutoMovieArchetypeQuadrupedGait.ITiming,
  ): AutoMovieArchetypeQuadrupedLameness.IOffset => {
    function duty(limb: AutoMovieArchetypeQuadrupedBody.Limb): number {
      return limb.endsWith("Fore")
        ? timing.duty
        : (timing.hindDuty ?? timing.duty);
    }
    const nodShare: number =
      nodder === undefined
        ? 0
        : shareQuadrupedLamenessArchetype(strides, phase, nodder, duty(nodder));
    const tiltShare: number = fore
      ? 0
      : shareQuadrupedLamenessArchetype(
          strides,
          phase,
          lameness.limb,
          duty(lameness.limb),
        );
    return {
      nod: (-nodAngle * nodShare * 180) / Math.PI,
      tilt: aboutEquinePitch({ y: 0, z: pivot }, -tiltAngle * tiltShare),
    };
  };
  return { success: true, value };

  /**
   * Report an inadmissible lameness.
   */
  function refuse(reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "lameness",
      value: lameness,
      feasible: null,
      reason,
      fix: "Ride the lame horse at the walk or trot with a declared grade.",
    });
  }
}
