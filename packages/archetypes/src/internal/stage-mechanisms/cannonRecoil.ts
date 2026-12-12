import type { IAutoMovieMotionProp } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";
import { FIELD_GUN_SERVICE } from "../firearm-geometry/FIELD_GUN_SERVICE";

/**
 * A field gun's recoil after a shot as a prop track a prop law plays
 * (`AutoMovieMotionProp.articulate`): its `recoil` slider run back from rest
 * by the gun's `recoil` and braked evenly to rest from the shot, the engine's
 * `braked` profile.
 *
 * The run starts at the speed the shot's momentum gives the gun, the shot's
 * read mass times its muzzle velocity over the gun's mass, the powder's gases
 * neglected; on Douglas's 32-pounder the same balance gives the 7 ft/s he
 * observed (A Treatise on Naval Gunnery, p. 110).
 *
 * @param gun A field gun.
 * @param start The film second of the shot.
 * @returns The recoil's track.
 * @throws {IAutoMovieArchetypeError} For a gun without a recoil slider.
 */
export function cannonRecoil(
  gun: AutoMovieArchetype<
    AutoMovieArchetypeCannon.Affordance,
    AutoMovieArchetypeCannon.Dimension
  >,
  start: number,
): IAutoMovieMotionProp.ITrack<AutoMovieArchetypeCannon.Affordance> {
  if (!gun.affordances.some((a: { id: string }): boolean => a.id === "recoil"))
    throw createArchetypeError({
      kind: "parameter",
      archetype: "cannon",
      axis: "kind",
      value: gun.name,
      feasible: { kind: "alternatives", values: ["fieldGun"] },
      reason: `the ${gun.name} has no recoil slider`,
      fix: "drive the recoil of a field gun",
    });
  return {
    link: "recoil",
    profile: {
      type: "braked",
      from: 0,
      to: gun.dimensions.recoil!,
      start,
      rate:
        (FIELD_GUN_SERVICE.shotMass * gun.dimensions.muzzleVelocity!) /
        gun.dimensions.mass!,
    },
  };
}
