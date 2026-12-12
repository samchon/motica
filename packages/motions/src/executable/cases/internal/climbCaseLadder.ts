import { AutoMovieArchetypeLadder } from "@automovie/archetypes";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { requireArchetypeFixture } from "../../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../../perform/AutoMovieMotionHumanObject";

/*
 * A fixed ladder as a fixture prop: the ladder archetype's ten round rungs
 * `rung1` upward at 0.3 m (OSHA 1910.23(b)(2)) between its two rails, with
 * their solids for the climber's hands to close on. Its rungs stand 0.35 m
 * ahead of the origin along `+Z`, and it is turned to be climbed facing `+Z`.
 * Returns: The ladder.
 */
export function climbCaseLadder(): IAutoMovieMotionHumanProp {
  return AutoMovieMotionHumanObject.prop(
    "ladder",
    requireArchetypeFixture(AutoMovieArchetypeLadder.create({ kind: "fixed", rungs: 10, spacing: 0.3 })),
    { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
  );
}
