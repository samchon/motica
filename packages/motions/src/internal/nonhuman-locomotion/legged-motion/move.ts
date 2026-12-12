import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionLegged,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";
import type { ILeggedPlanAdmitted } from "../ILeggedPlanAdmitted";
import type { ILeggedMovePreparation } from "../ILeggedMovePreparation";

import { planLeggedPose } from "../leggedPose-operations/planLeggedPose";
import { type ILeggedTableReading } from "../leggedTable-operations/ILeggedTableReading";
import { prepareLeggedTableReading } from "../leggedTable-operations/prepareLeggedTableReading";
import { planFootfalls } from "./planFootfalls";

/**
 * Move a legged entity along a trajectory: its footfalls planned as `plan` plans
 * them, and its rig posed over them at every film second.
 *
 * Each foot is planted at its stances and swung between them by the stride
 * kernel (`AutoMovieEngineMotionStride.preparePlace`), its plant under the foot's
 * rest position on the trajectory's carrier at the stance's middle, the neutral
 * point of Raibert's foot placement (Raibert, Legged Robots That Balance,
 * 1986). Where that plant takes the foot beyond the leg's reach during the
 * stance, it moves by the least that holds it in reach
 * (`IAutoMovieMotionStride.IRange`). A swinging foot rises by `sin(pi u)` over
 * its swing to its gait's lift (`IAutoMovieGaitTable.IGait.lift`, a share of
 * the withers height), or
 * to its elevation, a point on the cannon between the fetlock's and the
 * carpus's or hock's heights at rest. The body follows the trajectory, fitted to
 * the ground over its feet's rest positions
 * (`AutoMovieEngineMotionGroundFit.preparePlacement`) and sunk by the gait's bob as many
 * times a stride as the gait has beats, one for a leaded gait and two
 * otherwise, lowest at the reference foot's touchdown; the head nods about
 * `props.neck` within half its gait's nod range, timed to the footfalls as
 * the table declares. The bob, the nod and the lift take the share of the
 * speed against the gait's slowest, so the body stands still at a halt. The
 * legs cap the body's height: it sinks further, in closed form, as far as the
 * farthest foot's tip joint needs to lie within 0.97 of its leg's straight
 * reach of the leg's first joint, so no leg is laid flat and a planted foot
 * is never dragged. Each limb's chain is brought to its foot by FABRIK under
 * the rig's joint limits (`AutoMovieEngineMotionChain.prepareReach`; Aristidou and
 * Lasenby, "FABRIK: A fast, iterative solver for the Inverse Kinematics
 * problem", Graphical Models 73:243-260, 2011). On a chain of three or more
 * unlocked spherical links, the two-link closed form then closes FABRIK's
 * remaining miss exactly, and the plan runs FABRIK only at the leg's key
 * times: each touchdown, lift-off and swing apex. Between them each link's
 * articulation follows a prepared cubic Hermite polynomial, and the two links
 * above the bent joint reach the foot in closed form, so a planted sole holds
 * its point and attitude to rounding. Other multi-link chains fit their
 * local joint tracks at contact and trajectory keys and refine against the
 * displayed sole's path. Their touchdown and lift-off keys take their rates
 * from the stance. A one-link chain turns in closed form. The sole holds its
 * heading at the plant and aligns to the terrain when `props.ground.normal`
 * supplies a normal. The sole turns between plant attitudes during the swing.
 * Where a plant has no terrain normal, it carries its rest attitude at the
 * stance's heading. A fitted track refuses if its foot cannot follow the
 * path within the film's rigid-contact tolerance. The pose is a pure function
 * of film seconds and holds its endpoints outside its plan. A tail rooted at
 * `props.tail` trails its parent through the engine's damped secondary
 * motion, each of its links turning on its own joint so the chain curls. It
 * moves independently of planted limbs.
 *
 * An effector with `swingFold` folds its next-to-last joint to the gait's
 * `fold` at the swing's apex, reached and left on a minimum-jerk share of the
 * swing, so it adds nothing at lift-off or touchdown; the closed form still
 * lands the sole on its path.
 *
 * To draw the result, prepare the model's reader once with
 * `AutoMovieEngineEntity.prepareDraw(model, prepared)` and call it with each
 * pose; an archetype whose parts ride more than one link (a harnessed or
 * packed horse's backstrap and croup piece) lays them again through its
 * `reposed(parts)`. To let a person ride or lead the animal, give `plan` to
 * the performance as an entity and read its sites, its `stride` cycle and its
 * footfall instants through `AutoMovieEngineEntity.prepareReader`.
 *
 * @example
 *   const construction = AutoMovieArchetypeHorse.create({}, 1);
 *   if (!construction.success)
 *     throw new Error(construction.errors.map((error) => error.reason).join("\n"));
 *   const horse = construction.value;
 *   const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
 *     start: { x: 0, z: 0, heading: 0 },
 *     legs: [{ kind: "straight", length: 30 }],
 *     cruise: 3.6,
 *     acceleration: 1,
 *     deceleration: 1,
 *   });
 *   if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
 *   if (trajectory.value === null) throw new Error("No trajectory was prepared");
 *   const moved = AutoMovieMotionLegged.move({
 *     table: AutoMovieArchetypeQuadruped.species(horse).table,
 *     body: {
 *       withers: horse.dimensions.withersHeight!,
 *       hip: 0.98,
 *       mass: 500,
 *     },
 *     seed: "rowan",
 *     trajectory: trajectory.value,
 *     entity: AutoMovieArchetypeQuadrupedEntity.of(horse),
 *     neck: "neck",
 *     tail: "tail",
 *   });
 *   if (moved.success) moved.value.plan.pose(4); // the horse 4 s into the trajectory
 *
 * @param props The footfall plan's props, the entity, its neck and tail
 *   links, the ground and any turn lean.
 * @returns The movement with its footfalls, or the first defect: any `plan`
 *   refuses, an entity the engine does not admit (`entity`), a limb no
 *   effector carries or a foot path the fitted articulation cannot hold
 *   (`entity.effectors`), a chain link off a spherical joint
 *   or a chain with no parent (`entity.rig`), or a swing fold whose link is
 *   not the next-to-last, with a flexion axis whose declared range holds
 *   the rest, of a chain of four or five unlocked spherical joints
 *   (`entity.effectors.swingFold`).
 *   Use a spherical neck joint outside the limb chains (`neck`), a separate
 *   unforked chain of unlocked spherical tail links, each joint away from the
 *   next and the last with a body centre away from its joint (`tail`), and
 *   upward directions for every supplied terrain normal
 *   (`ground.normal`).
 */
export function move<
  Gait extends string,
  Effector extends string,
  Link extends string,
>(
  props: IAutoMovieMotionLegged.IMove<Gait, Effector, Link, string>,
): ILeggedMovePreparation<Gait, Effector, Link> {
  const reading: ILeggedTableReading<Gait, Effector> =
    prepareLeggedTableReading(props);
  const planned:
    | ILeggedPlanAdmitted<Gait, Effector>
    | ILeggedRefusal = planFootfalls(props, reading);
  if (!planned.success) return planned;
  let prepared: IAutoMovieEntity.IPrepared<Link, string>;
  try {
    prepared = AutoMovieEngineEntity.prepare(props.entity);
  } catch (error) {
    return {
      success: false,
      axis: "entity",
      value: props.entity.id,
      feasible: null,
      reason: error instanceof Error ? error.message : String(error),
      fix: "give an entity the engine admits",
    };
  }
  const posed:
    | IAutoMovieMotionEntityPlan<Link>
    | ILeggedRefusal = planLeggedPose({
      reading,
      footfalls: planned.value,
      trajectory: props.trajectory,
      entity: props.entity,
      prepared,
      neck: props.neck,
      ground: props.ground,
      withers: props.body.withers,
      lean: props.lean ?? false,
      tail: props.tail,
    });
  if ("success" in posed) return posed;
  return { success: true, footfalls: planned.value, plan: posed };
}
