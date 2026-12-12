import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";

/**
 * The launch of a shot from a gun at an articulation state, from the muzzle
 * along the bore at its muzzle velocity: `cannonLaunch`, which refuses a kind
 * that publishes no muzzle velocity.
 */
export function launchCannonArchetype(
  gun: AutoMovieArchetype<AutoMovieArchetypeCannon.Affordance, AutoMovieArchetypeCannon.Dimension>,
  state: Readonly<Partial<Record<AutoMovieArchetypeCannon.Affordance, number>>> = {},
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeCannon.ILaunch> {
  const speed: number | undefined = gun.dimensions.muzzleVelocity;
  if (speed === undefined)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "cannon",
      axis: "kind",
      value: gun.name,
      feasible: { kind: "alternatives", values: ["fieldGun", "navalGun"] },
      reason: `the ${gun.name} publishes no muzzle velocity`,
      fix: "launch from a field gun or a naval gun",
    });
  if (speed <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "cannon",
      axis: "muzzleVelocity",
      value: speed,
      feasible: null,
      reason: "launch velocity must be positive",
      fix: "supply a recorded positive muzzle velocity in metres per second",
    });
  const calibre: number | undefined = gun.dimensions.ball;
  const bore: number | undefined = gun.dimensions.bore;
  if (calibre === undefined || calibre <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "cannon",
      axis: "ball",
      value: calibre,
      feasible: null,
      reason:
        "launch needs a known positive shot diameter, not a bore diameter",
      fix: "supply the recorded shot diameter in metres",
    });
  if (bore !== undefined && bore <= calibre)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "cannon",
      axis: "bore",
      value: bore,
      feasible: null,
      reason: "the declared bore must be wider than the shot",
      fix: "use a shot and bore with their recorded positive windage",
    });
  const posed = Object.keys(state).length === 0 ? { success: true as const, value: gun } : gun.articulate(state);
  if (!posed.success) return { ...posed, value: null };
  const muzzle: IAutoMovieTransform = posed.value.affordance("muzzle").frame;
  return {
    success: true,
    value: {
      origin: { ...muzzle.translation },
      direction: AutoMovieArchetypeFrame.axis(muzzle, "y"),
      speed,
      calibre,
    },
  };
}
