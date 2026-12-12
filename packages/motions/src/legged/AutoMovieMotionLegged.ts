import type { AutoMovieEngineGroundImprint } from "@automovie/engine";
import type {
  IAutoMovieMotionLegged,
  IAutoMovieMotionLeggedMoved,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  imprint as imprintImplementation,
  move as moveImplementation,
  plan as planImplementation,
  pose as poseImplementation,
} from "../internal/nonhuman-locomotion/legged";
import { validateLeggedPreparation } from "../internal/nonhuman-locomotion/validateLeggedPreparation";

/**
 * Legged locomotion of any entity with a gait table along a trajectory: each
 * stride's gait and lead, and when every foot lands and lifts.
 *
 * Every touchdown is an instant (`leftForeOn<k>`) and each diagonal one too
 * (`leftDiagonalOn<k>`), so a rider or walker can time to them; a canter's
 * lead is known per stride. A wheeled entity follows its vehicle kinematics
 * (`AutoMovieEngineMotionVehicle`) instead, and a person walks on the human
 * step and base owners.
 */
export namespace AutoMovieMotionLegged {
  /**
   * One selected stance and its authored bearing patch.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States how to locate the stance and the units and frame of its load and outline.
   * @evidence contracts/development/design.md#principled-representation One ordered stance index binds to the movement's actual film-clock support window at preparation.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Only the authored load and outline are supplied, since the prepared movement already fixes timing and placement.
   */
  export interface IImprintContact {
    /** Zero-based index into the movement's ordered `footfalls.stances`. */
    stance: number;

    /** Constant vertical load in newtons over the stance. */
    load: number;

    /** The grid-aligned XZ outline in world metres, around the sole's contact point. */
    outline: readonly IAutoMovieVector3[];
  }

  /**
   * A legged movement and the footprints to press into its ground.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the original movement, ordering and inherited ground and material contract.
   * @evidence contracts/development/design.md#principled-representation Accepts only a successful placed movement and binds each selected patch against its displayed touchdown.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Reuses the imprint engine's ground and material types instead of redeclaring soil mechanics.
   */
  export interface IImprint<
    Gait extends string,
    Effector extends string,
    Link extends string,
  > extends Pick<AutoMovieEngineGroundImprint.IProps, "ground" | "material"> {
    /** A successful displayed movement from {@link move}. */
    movement: IAutoMovieMotionLeggedMoved<Gait, Effector, Link>;

    /** The bearing patches in strictly increasing stance index order. */
    contacts: readonly IImprintContact[];
  }

  /**
   * Plan the footfalls of a legged entity along a trajectory.
   *
   * Each stride takes the gait a cue commands, or the one the speed calls for
   * at the table's change points (`IAutoMovieGaitTable.IChange`) within its
   * hysteresis. Its duration is the gait's stride length at the speed, the
   * rows scaled to body height by dynamic similarity (Alexander and Jayes,
   * J Zool 201:135-152, 1983). Each foot lands at its Hildebrand phase and
   * stands for its duty factor (Hildebrand, Science 150:701-708, 1965).
   * Tables with other pair names or counts use their authored phases, and a
   * pair can override its stance duration per speed row.
   *
   * A leaded gait takes the cue's lead or the inside lead of the current or
   * next turn, changing mid-straight between opposite turns in one
   * suspension. Where the trajectory backs, the stride takes the table's
   * backward gait (`IAutoMovieGaitTable.backward`). A gait change spans
   * `props.transition` strides. A departure starts square at the first
   * scheduled lift; a halt ends square at the gait's slowest cadence. The
   * plan is a pure function of its inputs, and its clock reads the same at
   * any second in any order.
   *
   * A cue's gait change takes effect at the cue's start, the stride in
   * progress stretched or shortened by up to half a stride, so animals of any
   * size change on the same second; a cue within half a stride of the start
   * takes effect at the first stride's end. Tempo within the table's stride
   * spread comes from `props.body.tempo`, else a stable `props.seed`, else the
   * table's central cadence, and holds its share at every speed.
   *
   * @param props The table, body, trajectory, cues and transition strides.
   * @returns The plan, or the first defect: a timed or jerk-capped trajectory (no
   *   constant-acceleration speed profile), a trajectory leg driven in reverse by a
   *   table without a backward gait, a cue commanding another gait where the
   *   trajectory backs, a body height, hip height or tempo out of range, a mass
   *   missing for a mass change rule, a cue naming a gait the table lacks or a
   *   cue window that does not increase or overlaps the one before, a
   *   transition length that is not positive, a speed outside the stride's
   *   gait's rows (`trajectory.speed`, or the cue's gait), or a change of gait too
   *   quick for a foot to lift before it lands again (`transition`), an empty
   *   limb table, or an invalid explicitly stated stance duration.
   */
  export function plan<Gait extends string, Effector extends string>(
    props: IAutoMovieMotionLegged.IProps<Gait, Effector, string>,
  ): IAutoMovieMotionLegged.IPlanResult<Gait, Effector> {
    return validateLeggedPreparation(
      planImplementation<Gait, Effector>(props),
      ({ value }): IAutoMovieMotionLegged.IPlan<Gait, Effector> => value,
      "plan",
    );
  }

  /**
   * Move a legged entity along a trajectory: its footfalls planned as `plan` plans
   * them, and its rig posed over them at every film second.
   *
   * Each foot plants under its rest position on the trajectory's carrier at
   * the stance's middle, Raibert's neutral point (Legged Robots That Balance,
   * 1986), moved by the least that keeps it in reach
   * (`IAutoMovieMotionStride.IRange`). Between plants it swings by
   * `AutoMovieEngineMotionStride.preparePlace`, rising by `sin(pi u)` to its
   * gait's lift (`IAutoMovieGaitTable.IGait.lift`, a share of withers height)
   * or to its elevation on the cannon.
   *
   * The body follows the trajectory, fitted to the ground over the feet's
   * rest positions (`AutoMovieEngineMotionGroundFit.preparePlacement`), and
   * bobs once per gait beat, lowest at the reference foot's touchdown. The
   * head nods about `props.neck` within half the gait's nod range. Bob, nod
   * and lift scale with speed over the gait's slowest, so a halt stands
   * still. The body sinks in closed form until every foot's tip joint lies
   * within 0.97 of its leg's straight reach, so a planted foot never drags.
   *
   * Each limb reaches its foot by FABRIK under the rig's joint limits
   * (`AutoMovieEngineMotionChain.prepareReach`; Aristidou and Lasenby,
   * Graphical Models 73:243-260, 2011). On a chain of three or more free
   * links FABRIK runs only at touchdown, lift-off and swing apex; between
   * them each link follows a cubic Hermite track and the two links above the
   * bent joint close on the foot in closed form, so a planted sole holds its
   * point and attitude to rounding. Other multi-link chains fit joint tracks
   * at contact and trajectory keys, refusing a foot they cannot keep within
   * the film's rigid-contact tolerance. A one-link chain turns in closed form.
   * The sole aligns to `props.ground.normal` when given, else keeps its rest
   * attitude at the stance heading. A tail rooted at `props.tail` trails its
   * parent by the engine's damped secondary motion, its chain curling link by
   * link. An effector with `swingFold` folds its
   * next-to-last joint to the gait's `fold` at swing apex on a minimum-jerk
   * share, adding nothing at lift-off or touchdown. The pose is a pure
   * function of film seconds and holds its endpoints outside its plan.
   *
   * Draw the result with the reader `AutoMovieEngineEntity.prepareDraw(model,
   * prepared)` gives, called with each pose; an archetype whose parts ride
   * more than one link (a harnessed or packed horse's backstrap and croup
   * piece) lays them again through its `reposed(parts)`. A rider or leader
   * reads its sites, `stride` cycle and footfall instants through
   * `AutoMovieEngineEntity.prepareReader`.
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
   *   unforked chain of unlocked spherical tail links, each joint away from
   *   the next and the last with a body centre away from its joint (`tail`),
   *   and upward directions for every supplied terrain normal
   *   (`ground.normal`).
   */
  export function move<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: IAutoMovieMotionLegged.IMove<Gait, Effector, Link, string>,
  ): IAutoMovieMotionLegged.IMoveResult<Gait, Effector, Link> {
    return validateLeggedPreparation(
      moveImplementation<Gait, Effector, Link>(props),
      ({ plan, footfalls }): IAutoMovieMotionLeggedMoved<Gait, Effector, Link> => ({ plan, footfalls }),
      "move",
      props.entity.id,
    );
  }

  /**
   * Prepare persistent marks from selected displayed foot plants.
   *
   * Pass the movement's original ground. Each loaded patch on yielding ground
   * must enclose the displayed sole's contact point at touchdown. That point
   * must lie on the ground within the film's rigid contact bound. The load acts
   * from touchdown until lift-off or the movement's end, whichever is earlier.
   * The impression remains after release. Bind `value.at(second)` once at an
   * earlier or shared film second and pass that ground to a subsequent
   * `move`. Its plants use the heights present at the bound second. A sole in
   * an impression keeps its rest attitude at the stance heading because the
   * imprint surface supplies no normal there.
   *
   * @param props The placed movement, original ground, material and patches.
   * @returns Prepared ground history in authored contact order, or the first refusal.
   * @see AutoMovieEngineGroundImprint.prepare
   * @evidence contracts/development/common.md#meaningful-documentation Describes the displayed contact, load window, fixed history cut for later moves and unknown normals at impressions.
   * @evidence contracts/development/implementation.md#principled-implementation Uses the placed effector and the movement's own stance interval, with the original Engine imprint kernel determining material response.
   * @evidence contracts/development/implementation.md#efficient-algorithms Binds selected stances by index, reads one pose per loaded touchdown second and delegates sampling to the prepared ground history.
   */
  export function imprint<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: IImprint<Gait, Effector, Link>,
  ): ReturnType<typeof AutoMovieEngineGroundImprint.prepare> {
    return imprintImplementation<Gait, Effector, Link>(props);
  }

  /**
   * Pose a four-legged entity through keyed stands and sits.
   *
   * Standing and sitting keep all four paw targets unless `planted` changes
   * them. A sit lowers the declared pelvis contact while keeping the
   * forelegs' roots in place on level ground. The hind knees rise over the
   * paw contacts. The cannon immediately above the paw follows its fitted
   * world attitude to guide the hock through the descent and rise. Links can
   * take authored turns at keys and a roll that tapers at each end of a shake
   * window. The plan fits contacts at the keys and reads prepared curves and
   * the leg's closed form at film seconds. Reads outside the keys hold their
   * end poses.
   *
   * Modeled on Cheetah-Software `c71c5a1`,
   * `user/MIT_Controller/FSM_States/FSM_State_RecoveryStand.cpp`, for keyed
   * postures. Packard and Alvarez's Canid Ethogram supplies the seated support.
   *
   * @param props The entity, its feet and the postures.
   * @returns The plan or the first refusal: unordered keys, a missing or
   *   inadmissible support, an unreachable plant, unavailable terrain under
   *   the seated pelvis, or a posture other than `stand` or `sit`.
   */
  export function pose<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: IAutoMovieMotionLegged.IPose<Gait, Effector, Link>,
  ): IAutoMovieMotionLegged.IPoseResult<Link> {
    return validateLeggedPreparation(
      poseImplementation<Gait, Effector, Link>(props),
      ({ value }) => value,
      "pose",
      props.entity.id,
    );
  }
}
