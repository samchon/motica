import type {
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { PHYSICAL_SIMULATION_ADMITTED } from "../physical-simulation/PHYSICAL_SIMULATION_ADMITTED";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";

export function admitPhysicalSupportPattern(
  profile: IAutoMoviePhysicalProfile,
  pattern: IAutoMovieFootfallPattern,
  stepping: boolean,
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  /*
   * Admit shared support geometry before tracking or recovery can dereference a
   * carrier.
   */
  const known: string[] = profile.segments.map(
    (segment: IAutoMoviePhysicalSegment): string => segment.bone,
  );
  function names(values: string[]): boolean {
    return (
      values.every(
        (bone: string, index: number): boolean =>
          values.indexOf(bone) === index && known.includes(bone),
      )
    );
  }
  if (
    !pattern.id.trim() ||
    !pattern.limbs.length ||
    pattern.minimumSupports < 0 ||
    pattern.minimumSupports > pattern.limbs.length - (stepping ? 1 : 0)
  )
    return reject("$input.pattern", pattern,
      "a named support pattern with enough limbs for the minimum concurrent supports");
  for (const [index, limb] of pattern.limbs.entries()) {
    if (
      !known.includes(limb.bone) ||
      pattern.limbs
        .slice(0, index)
        .some((earlier): boolean => earlier.bone === limb.bone) ||
      !names(limb.chain) ||
      !limb.chain.length ||
      limb.chain.at(-1) !== limb.bone ||
      limb.chain.some(
        (bone: string, index: number): boolean =>
          index > 0 &&
          !profile.joints.some(
            (joint: IAutoMoviePhysicalJoint): boolean =>
              joint.parent === limb.chain[index - 1] && joint.child === bone,
          ),
      ) ||
      (limb.contacts !== undefined && !names(limb.contacts))
    )
      return reject(`$input.pattern.limbs[${index}]`, limb,
        "a unique declared carrier with an ordered joint chain and distinct contact bones");

    if (limb.reach) {
      const root: number = limb.chain.indexOf(limb.reach.root);
      if (
        root < 0 ||
        limb.chain.indexOf(limb.reach.middle) !== root + 1 ||
        limb.chain.indexOf(limb.reach.tip) !== root + 2
      )
        return reject(`$input.pattern.limbs[${index}].reach`, limb.reach,
          "three successive root, middle and tip bones in the support chain");
    }
    if (limb.floorPoints !== undefined) {
      if (limb.floorPoints.length > 64)
        return reject(`$input.pattern.limbs[${index}].floorPoints`, limb.floorPoints.length,
          "at most 64 support-plane witnesses", "budget");
      for (const point of limb.floorPoints)
        if (
          !known.includes(point.bone) ||
          !(limb.contacts ?? [limb.bone]).includes(point.bone)
        )
          return reject(`$input.pattern.limbs[${index}].floorPoints`, point,
            "a witness on a declared contact carrier");
    }
    if (
      limb.phase < 0 ||
      limb.phase >= 1 ||
      limb.duty < 0 ||
      limb.duty > 1 ||
      !limb.stride.length
    )
      return reject(`$input.pattern.limbs[${index}]`, limb,
        "a phase in [0,1), duty in [0,1], and a nonempty stride");
    for (const [sampleIndex, sample] of limb.stride.entries())
      if (
        sample.speed < 0 ||
        sample.length <= 0 ||
        (sampleIndex > 0 && sample.speed <= limb.stride[sampleIndex - 1]!.speed)
      )
        return reject(`$input.pattern.limbs[${index}].stride[${sampleIndex}]`, sample,
          "nonnegative speed, positive stride length, and increasing speed samples");
  }
  return PHYSICAL_SIMULATION_ADMITTED;

  function reject(
    path: string,
    value: unknown,
    expected: string,
    kind: "relationship" | "budget" = "relationship",
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind, path, value, expected,
      reason: "The authored support pattern cannot be applied to the physical profile.",
      fix: `Provide ${expected}.`,
    });
  }
}
