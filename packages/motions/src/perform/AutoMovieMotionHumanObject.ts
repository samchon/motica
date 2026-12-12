import { AutoMovieEngineRigidCarrierSample } from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanObjectOver,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionObstacleAperture,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSoftAnchor,
  IAutoMovieSoftCollider,
  IAutoMovieSoftSolver,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  checkHumanObjectAdmission,
} from "../internal/object-affordances/checkHumanObjectAdmission";
import {
  readHumanObjectOverSurface,
} from "../internal/object-affordances/readHumanObjectOverSurface";
import { readHumanObjectSite } from "../internal/object-affordances/readHumanObjectSite";
import { createHumanObjectProp } from "../internal/object-articulation/createHumanObjectProp";
import {
  readHumanObjectArticulateSite,
} from "../internal/object-articulation/readHumanObjectArticulateSite";
import { createHumanObjectCord } from "../internal/object-cords/createHumanObjectCord";
import { createHumanObjectTextile } from "../internal/object-cords/createHumanObjectTextile";
import { prepareHumanGripFrame } from "../internal/object-grips/prepareHumanGripFrame";
import {
  prepareHumanObstacleBlocking,
} from "../internal/object-obstacles/prepareHumanObstacleBlocking";
import {
  prepareHumanObjectApertures,
} from "../internal/object-placement/prepareHumanObjectApertures";
import { prepareHumanObjectFrame } from "../internal/object-placement/prepareHumanObjectFrame";
import {
  prepareHumanObjectHeldFit,
} from "../internal/object-placement/prepareHumanObjectHeldFit";
import { prepareHumanObjectSeat } from "../internal/object-placement/prepareHumanObjectSeat";
import { objectPrepareClosure } from "../internal/object/objectPrepareClosure";

/**
 * Attach actions to an object: an object says where a person meets it through
 * its affordances (a seat, a handle, a surface), and this gives the actions
 * what they read of it, placed in the world.
 *
 * The object is any model that declares affordances in its own space, such as
 * an archetype; nothing here depends on how it was made. Its place is where the
 * scene puts it. A sitting action then sits on the seat the chair declares, at
 * the height and depth the chair has, and a grasp, a touch or a look goes to
 * the contact the object names instead of to coordinates written by hand.
 */
export namespace AutoMovieMotionHumanObject {
  /**
   * A placement as a rigid world frame.
   *
   * @returns The reader of the frame of a placement.
   */
  export function prepareFrame(): (
    placement: IAutoMovieMotionHumanObject.IPlacement,
  ) => IAutoMovieRigidTransform {
    return prepareHumanObjectFrame();
  }

  /**
   * The openings an object declares, placed in the world.
   *
   * Each `aperture` affordance keeps its width along the contact's `+X` and its
   * height along `+Y`, as the affordance record states them. An aperture that
   * states no width or no height is left out, since nothing says how much it
   * clears, and so is one whose width axis stands vertical.
   *
   * @param model The object.
   * @returns The reader, at where the scene puts it, of fresh placed openings in
   *   affordance order.
   */
  export function prepareApertures(
    model: IAutoMovieMotionHumanObject.IModel,
  ): (
    placement: IAutoMovieMotionHumanObject.IPlacement,
  ) => IAutoMovieMotionObstacleAperture[] {
    return prepareHumanObjectApertures(model);
  }

  /**
   * An object as a prop of a performance: actions aim at its contacts by their
   * ids, hands grasp its handles, and it rides the hand that holds it.
   *
   * Every affordance is also a named point of the prop, at the contact with the
   * contact's `+Y` as its outward normal, so `{ kind: "prop", subject, point:
   * "pull" }` is a target.
   *
   * @param subject The prop's subject id in the performance.
   * @param model The object.
   * @param placement Where it rests before any hand takes it.
   * @param motion Where it is at a film second, for an object that moves by
   *   itself, such as a vehicle on its trajectory; it stays at its placement when
   *   absent.
   * @param contact The reader of one of its contacts, by its id, giving the
   *   world frame at a film second, for an object whose parts move within it,
   *   such as a pedal on its crank (an archetype ride's `frame`), with the
   *   performance's articulation state at that second composed on the object's
   *   own movement
   *   (`IAutoMovieMotionHumanProp.point`): an articulation the state names is
   *   set on the moved model, one it leaves out keeps the travel the movement
   *   gives it. Each contact moves rigidly with the object when absent.
   * @param tracks The object's own movements after a trigger, each an
   *   articulation's travel from its start (`IHumanProp.tracks`); none when
   *   absent.
   * @param modelAt The model posed in its own frame at a film second, with the
   *   performance's articulation state composed on it as for `contact`, read
   *   when action preparation asks for a material snapshot.
   * @returns The prop with the pose readers supplied by the model and its
   *   track.
   */
  export function prop(
    subject: string,
    model: IAutoMovieMotionHumanObject.IModel,
    placement: IAutoMovieMotionHumanObject.IPlacement,
    motion?: (t: number) => IAutoMovieMotionHumanObject.IPlacement,
    contact?: AutoMovieEngineRigidCarrierSample.Point,
    tracks?: readonly IAutoMovieMotionHumanProp.ITrack[],
    modelAt?: (
      t: number,
      state: Readonly<Record<string, number>>,
    ) => IAutoMovieMotionHumanObject.IModel,
  ): IAutoMovieMotionHumanProp {
    return createHumanObjectProp(
      subject,
      model,
      placement,
      motion,
      contact,
      tracks,
      modelAt,
    );
  }

  /**
   * Resolve a prop's explicit site reader or the narrow projection prepared
   * from its bound articulation provider. A copy that keeps the provider keeps
   * its projection. Recreating the prop also recreates the projection.
   */
  export function articulateSite(
    prop: Pick<IAutoMovieMotionHumanProp, "articulate" | "articulateSite">,
  ): IAutoMovieMotionHumanProp["articulateSite"] {
    return readHumanObjectArticulateSite(prop);
  }

  /**
   * Create a soft cord on a model span's own endpoints and rest length. The
   * owning prop and returned cord both belong in the performance props.
   *
   * The cord declares geodesic tethers at its rest length, so no particle runs
   * farther from the model's attachments, or from a gripping hand while it
   * holds, than the cord's length between them, however few sweeps its solver
   * runs.
   */
  export function cord(
    model: IAutoMovieMotionHumanObject.ISpanModel,
    span: string,
    props: IAutoMovieMotionHumanObject.ICord,
  ): ReturnType<typeof createHumanObjectCord> {
    return createHumanObjectCord(model, span, props);
  }

  /** Material and integration settings for a placed textile. */
  export interface ITextile {
    /** Particles across a panel's width, or one for a cord. */
    columns: number;
    /** Particles along the panel's length or the cord, including its ends. */
    rows: number;
    /** Fixed-step integration, constraint response and budget. */
    solver: IAutoMovieSoftSolver;
    /** Coulomb coefficient for contact with the boundaries and itself. */
    friction: number;
    /** Additional static or moving material anchors. */
    anchors?: readonly IAutoMovieSoftAnchor[];
    /** World or actor-bound collision boundaries. */
    colliders?: readonly IAutoMovieSoftCollider[];
    /** A flag's separate rigid staff, with the same model origin at rest. */
    staff?: string;
  }

  /**
   * Place a published cloth panel or cord as a deformable performance prop.
   * Rest positions, mass and thickness come from the supplied model. A flag
   * follows its separate staff along every particle of its hoist. The other
   * particles move under native soft-body contact and hand grips.
   *
   * @param subject The unique prop subject.
   * @param model The model and its published `cloth` or `cord` record.
   * @param placement Where the textile begins, in world metres.
   * @param props Resolution, material contact, integration and named boundaries.
   * @returns The performance prop with its validated world-space lattice, or
   *   the authored material and solver findings.
   * @mechanics delegated
   */
  export function textile(
    subject: string,
    model: IAutoMovieMotionHumanObject.IModel & ITextileObjectRecord,
    placement: IAutoMovieMotionHumanObject.IPlacement,
    props: ITextile,
  ): IAutoMovieResult<
    IAutoMovieMotionHumanProp,
    IAutoMovieMotionError | IAutoMovieConstraintError,
    null
  > {
    return createHumanObjectTextile(prop(subject, model, placement), model.record, props);
  }

  /**
   * An object's seat in the world, for the actions that sit on one: the middle
   * of its front edge, the heading a sitter faces, the depth and backrest it
   * declares, where its sitter's feet rest and what its sitter's hands hold
   * (`IAutoMovieAffordance.footrests` and `handholds`).
   *
   * @param model The object.
   * @param id The seat's affordance id; the object's only seat when absent.
   * @param carrier The subject of the prop the object is, whenever the sit
   *   reads anything of it (its moving frame, its declared rests and holds), so
   *   a sit follows the seat in its frame and the seat's own contact within it
   *   (`IAutoMovieMotionHumanSeated.ISeat.carrier` and `point`); absent for a
   *   seat in the world that reads nothing of its object.
   * @returns The reader of the seat where the scene puts the object, or the
   *   findings about its seat identity and linked supports.
   */
  export function prepareSeat(
    model: IAutoMovieMotionHumanObject.IModel,
    id?: string,
    carrier?: string,
  ): IAutoMovieResult<IAutoMovieMotionHumanObject.SeatReader, IAutoMovieMotionError, null> {
    return prepareHumanObjectSeat(model, id, carrier);
  }

  /**
   * Bind a prop attachment to its displayed bone.
   *
   * The reader requires this body's resolved bones with the selected slot
   * present. A grip socket places its local point on its declared bone and
   * uses that bone's world rotation. Each result owns its position and rotation.
   */
  export function prepareGrip(
    body: IAutoMovieMotionHumanBody,
    grip: IAutoMovieMotionHumanObject.IGrip,
  ): (bones: IAutoMovieResolvedBones) => IAutoMovieRigidTransform {
    return prepareHumanGripFrame(body, grip);
  }

  /** Bind the displayed grip at closure to measure a prop's fixed hand-local offset. */
  export function prepareClosure(
    hand: IAutoMovieRigidTransform,
  ): (prop: IAutoMovieRigidTransform) => IAutoMovieRigidTransform {
    return objectPrepareClosure(hand);
  }
  /**
   * Bind the fixed offsets for a two-handed prop fit.
   *
   * For each grip, take `inverse(handWorld) · propWorld` at closure. The fit
   * snapshots these offsets for the hold. It centers the prop's grip points on
   * the socket midpoint and preserves their spacing.
   *
   * The fit blends the two implied rotations halfway, then turns the grip line
   * onto the socket line. A span shorter than 1 nm leaves the blend. Directions
   * whose angle has sine below 1e-9 count as collinear. Parallel directions
   * leave the blend. Opposed directions turn about the blended prop's +Y
   * projected across the line, with +X as fallback.
   *
   * @returns A reader from the two displayed world grip frames, in offset
   *   order, to a fresh world prop frame.
   */
  export function prepareHeld(
    offsetA: IAutoMovieRigidTransform,
    offsetB: IAutoMovieRigidTransform,
  ): (
    handA: IAutoMovieRigidTransform,
    handB: IAutoMovieRigidTransform,
  ) => IAutoMovieRigidTransform {
    return prepareHumanObjectHeldFit(offsetA, offsetB);
  }

  /**
   * The first obstacle that blocks a straight stretch of floor path for a body
   * of the given size, if any.
   *
   * An obstacle whose underside is at or above `need.height` is passed under,
   * and one whose underside is above the floor but below it blocks for
   * `headroom`. A footprint standing on the floor blocks as a `solid` unless
   * the path passes through one of its apertures, and an aperture blocks when
   * it is narrower than `need.breadth` (`narrow`) or lower than `need.height`
   * (`headroom`). Only the footprint as given and the heights are read, never
   * an obstacle's `motion`.
   *
   * @param obstacles The scene's obstacles.
   * @param need The breadth and height the body needs to pass, metres.
   * @returns The reader of a stretch, from where it starts on the floor to where
   *   it ends, world metres, `y` not read: the nearest block along it, or `null`
   *   when it is free.
   */
  export function prepareBlocking(
    obstacles: readonly IAutoMovieMotionHumanObstacle[],
    need: IAutoMovieMotionHumanObstacle.INeed,
  ): (
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
  ) => IAutoMovieMotionHumanObstacle.IBlock | null {
    return prepareHumanObstacleBlocking(obstacles, need);
  }

  /**
   * Read a site a prop declares, or refuse it with the sites of that kind the
   * prop has.
   *
   * Use it for a site's data, such as a grip's aperture or a surface's extent.
   * For its world frame at a second, give `AutoMovieMotionHumanFrame.at` the
   * site as its target. Inputs: `prop`, the prop; `site`, the affordance's id;
   * `kinds`, the kinds the act can use, any when absent; `axis`, the
   * template's input that named the site. Skill and seed change nothing.
   *
   * Modeled on Unreal `UStaticMeshComponent::GetSocketByName`, which looks up a
   * mesh's own sockets by name.
   *
   * @param context The occurrence's context.
   * @param props The prop, its site, the kinds and the axis.
   * @returns The affordance in the prop's own space at rest, or `affordance`
   *   on `axis` when the prop
   *   declares no such site or declares it as another kind.
   */
  export function site(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanObject.ISite,
  ): ReturnType<typeof readHumanObjectSite> {
    return readHumanObjectSite(context, props);
  }

  /**
   * Check that a prop is what an act needs: its kind, its sites, its joints'
   * travels and the hand that holds it.
   *
   * Use it before composing, in place of comparing a prop's data with a number of
   * one's own. It reports every independent failure for the supplied checks.
   * Nothing moves, and skill and seed change nothing.
   *
   * - `kind`: `fixture` is a prop declared `fixed`; `portable` is any other;
   *   `ball` is a portable prop of exactly one sphere shape.
   * - `sites`: each must name one of the prop's points or affordances.
   * - `joints`: each articulation's travel at the second must lie within the
   *   film's site tolerance of the one given: 5 degrees for a `hinge`, `knob`,
   *   `wheel` or `crank`, 5 mm for a `slider`, `button`, `pedal` or `trigger`.
   *   An articulation the performance has not moved stands at 0.
   * - `held`: the performer's hand that holds the prop at the second, or
   *   `none` when no hand of anyone holds it.
   *
   * Modeled on MoveIt `RobotState::getAttachedBody`
   * (`moveit_core/robot_state/include/moveit/robot_state/robot_state.hpp` at
   * 5399d2990c1836fbb4ec9b77d08b9d6cb10b3a4b): what is attached is read from
   * the state, never inferred from distances.
   *
   * @param context The occurrence's context.
   * @param props The prop, what it must be, and the second, seconds since the
   *   action's start (0 when absent).
   * @returns Success, or the located `affordance` findings with each observed
   *   value and what passes: `prop` for a subject
   *   the performance lacks, `kind`, `sites[i]`, `joints[i].articulation` for
   *   an articulation it lacks, `joints[i].travel` for a travel outside the
   *   tolerance, or `held`.
   */
  export function check(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanObject.ICheck,
  ): IAutoMovieResult<null, IAutoMovieMotionError, null> {
    return checkHumanObjectAdmission(context, props);
  }

  /**
   * Read where a point lies over a prop's surface: its height, and how far inside
   * the outline it is, metres.
   *
   * Use it to see that a hand, a foot or a landing lies on a surface's top. Use
   * `AutoMovieMotionHumanFrame.face` for the outline itself. Nothing moves, and
   * skill and seed change nothing.
   *
   * The point is the target's origin at the second, carried into the surface's
   * frame (`AutoMovieMotionHumanFrame.face`): its height runs along the
   * surface's +Y, and its place is tested against the outline in the frame's
   * XZ plane, the boundary counting as inside. `inside` is its distance to the
   * outline's nearest edge.
   *
   * Modeled on Godot `Geometry2D::is_point_in_polygon`
   * (`core/math/geometry_2d.h` at 7c97c297793ce4711679491d34693a5719a79ebe), as
   * `AutoMovieEnginePlanarGeometry.pointInPolygon` holds it.
   *
   * @param context The occurrence's context.
   * @param props The surface, the frame whose origin is read, and the second,
   *   seconds since the action's start.
   * @returns The place, or `affordance` (axis `prop` or `site`) for a missing
   *   prop or surface or an invalid outline: name a surface with a
   *   simple outline of nonzero area; or
   *   `reach` (axis `target`) for a point outside it, its value the metres to
   *   the outline's nearest edge: move the point onto the surface.
   */
  export function over(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanObject.IOver,
  ): IAutoMovieResult<IAutoMovieMotionHumanObjectOver, IAutoMovieMotionError, null> {
    return readHumanObjectOverSurface(context, props);
  }


  /** The published shape and material data of a textile prop. */
  interface ITextileObjectRecord {
    readonly record?: unknown;
  }
}
