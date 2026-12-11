import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSegment,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionTarget,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { frameAffordanceDistance } from "../internal/frame/frameAffordanceDistance";
import { frameBinding } from "../internal/frame/frameBinding";
import { frameFormation } from "../internal/frame/frameFormation";
import { framePrepareSample } from "../internal/frame/framePrepareSample";
import { prepareHumanHandContactVerification } from "../internal/gesture-vocabulary/phrases/prepareHumanHandContactVerification";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";
import { humanFrameHeading } from "../internal/reference-frames/humanFrameHeading";
import { measureHumanReferenceDistance } from "../internal/reference-frames/measureHumanReferenceDistance";
import { prepareExternalHumanFrame } from "../internal/reference-frames/prepareExternalHumanFrame";
import { prepareHumanOnTop } from "../internal/reference-frames/prepareHumanOnTop";
import { prepareHumanReferenceBodyHit } from "../internal/reference-frames/prepareHumanReferenceBodyHit";
import { prepareHumanReferenceDistance } from "../internal/reference-frames/prepareHumanReferenceDistance";
import { prepareHumanReferenceFace } from "../internal/reference-frames/prepareHumanReferenceFace";
import { prepareHumanReferenceFloor } from "../internal/reference-frames/prepareHumanReferenceFloor";
import { prepareHumanReferenceLevel } from "../internal/reference-frames/prepareHumanReferenceLevel";
import { prepareHumanReferenceUnderFace } from "../internal/reference-frames/prepareHumanReferenceUnderFace";
import { prepareReferenceBoardBindings } from "../internal/reference-frames/prepareReferenceBoardBindings";
import { prepareReferenceBoardEdge } from "../internal/reference-frames/prepareReferenceBoardEdge";
import { prepareReferenceFrameAt } from "../internal/reference-frames/prepareReferenceFrameAt";
import { prepareRelativeReferenceFrame } from "../internal/reference-frames/prepareRelativeReferenceFrame";
import { readHumanFrameBar } from "../internal/reference-frames/readHumanFrameBar";
import { readHumanFrameBeyond } from "../internal/reference-frames/readHumanFrameBeyond";
import { readHumanFrameDoorway } from "../internal/reference-frames/readHumanFrameDoorway";
import { readHumanFrameWall } from "../internal/reference-frames/readHumanFrameWall";
import { readHumanPropReferenceConditions } from "../internal/reference-frames/readHumanPropReferenceConditions";
import { resolveHumanReferenceTarget } from "../internal/reference-frames/resolveHumanReferenceTarget";
import { resolveRelativeHumanReferencePoint } from "../internal/reference-frames/resolveRelativeHumanReferencePoint";
import { scaleHumanReferenceArmOffset } from "../internal/reference-frames/scaleHumanReferenceArmOffset";
import { prepareHumanSurfacePatchTarget } from "../internal/seeded-variation/prepareHumanSurfacePatchTarget";

/**
 * Reads the frames an action is directed at, by what carries them, at a second
 * of the action: the world, an entity's root, a site or a rig link of any
 * entity, an offset from another frame, another frame's reflection in a mirror,
 * a default place in the performer's proportions, the surface under a point, a
 * prop a hand holds, or a point of a prop a body wears.
 *
 * A frame target is a reference, so a frame read at a later second has moved
 * with what it names. The acting performer's own body is read on its posture so
 * far: the reader the caller passes (`before`), else the carrier's for an
 * overlay, else its entry posture held still. Another performer and a prop are
 * read as the placed performance shows them. A place, a surface and a held prop
 * are first resolved to a frame any entity reader can answer
 * (`IAutoMovieMotionFrameTarget.IEntity`), and every read then goes through the
 * engine's one frame evaluator (`AutoMovieEngineMotionFrame`), so a human law
 * and a non-human one read the same frame the same way.
 *
 * Use it to know where something is before a command aims at it: a goal's
 * position for `AutoMovieMotionHumanReach`, a gaze point for
 * `AutoMovieMotionHumanLook`, a landing for `AutoMovieMotionHumanWarp`. The
 * commands themselves take frame targets and read them here, so a law reads a
 * frame directly only to derive a value from it, such as a distance or a
 * height.
 *
 * The example reads where a mug's handle is half a second into the action, and
 * a point 10 cm above it.
 *
 * @example
 *   const handle = AutoMovieMotionHumanFrame.prepareAt(context, {
 *     target: { type: "site", entity: "mug", site: "handle" },
 *   })(0.5);
 *   const above = AutoMovieMotionHumanFrame.prepareAt(context, {
 *     target: {
 *       type: "offset",
 *       of: { type: "site", entity: "mug", site: "handle" },
 *       transform: {
 *         position: { x: 0, y: 0.1, z: 0 },
 *         rotation: { x: 0, y: 0, z: 0, w: 1 },
 *       },
 *       axes: "world",
 *     },
 *   })(0.5);
 */
export namespace AutoMovieMotionHumanFrame {
  /**
   * Read a signed distance in metres along an affordance's declared length.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The share lies between minus one half and one half, with zero at the named affordance's centre.
   * @evidence contracts/development/implementation.md#principled-implementation The affordance's physical length supplies the distance represented by one unit of share.
   * @evidence contracts/development/implementation.md#efficient-algorithms One prop read and one site lookup supply the scalar.
   */
  export function affordanceDistance(
    context: Pick<IAutoMovieMotionHumanActionContext, "prop">,
    subject: string,
    site: string,
    share: number,
  ): ReturnType<typeof frameAffordanceDistance> {
    return frameAffordanceDistance(context, subject, site, share);
  }

  /**
   * Verify a displayed hand and a moving target meet on the named cue.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The part verifies the hand's contact on a placed film at the requested action second, with the caller's maximum distance in metres.
   * @evidence contracts/development/implementation.md#principled-implementation The placed bone and surface define the displayed point.
   * @evidence contracts/development/implementation.md#efficient-algorithms Preparation fixes the surface, requested bones and film second.
   */
  export function verifyHandContact(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IHandContact,
  ): IAutoMovieMotionHumanPreparedPart {
    return prepareHumanHandContactVerification(context, props);
  }

  /**
   * Convert a body-relative distance to metres using the entered performer.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The input is a signed share of stature, hand length or combined upper arm and forearm.
   * @evidence contracts/development/implementation.md#principled-implementation The selected body measure is expressed in metres.
   * @evidence contracts/development/implementation.md#efficient-algorithms The operation reads the selected measures and performs fixed arithmetic during preparation.
   */
  export function distance(
    context: IAutoMovieMotionHumanActionContext,
    measure: "stature" | "hand" | "arm",
    share: number,
  ): number {
    return measureHumanReferenceDistance(context, measure, share);
  }

  /**
   * Scale an arm-relative landmark, with its X pointing out on each side.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The landmark uses arm lengths.
   * @evidence contracts/development/implementation.md#principled-implementation Scaling all components by the same limb length preserves the authored proportions.
   * @evidence contracts/development/implementation.md#efficient-algorithms One arm length supplies all three components.
   */
  export function armOffset(
    context: IAutoMovieMotionHumanActionContext,
    side: AutoMovieHumanSide,
    share: IAutoMovieVector3,
    radius: number | undefined = undefined,
  ): IAutoMovieVector3 {
    return scaleHumanReferenceArmOffset(context, side, share, radius);
  }

  /**
   * Resolve a screenplay point as a moving offset from the performer's root.
   *
   * @evidence contracts/development/common.md#meaningful-documentation A world point stays in world axes.
   * @evidence contracts/development/implementation.md#principled-implementation An entered performer’s own sites use the active posture.
   * @evidence contracts/development/implementation.md#efficient-algorithms The resolver constructs one target and scales only a stature-relative point.
   */
  export function relativePoint(
    context: IAutoMovieMotionHumanActionContext,
    target: IAutoMovieMotionTarget,
  ): IAutoMovieMotionFrameTarget {
    return resolveRelativeHumanReferencePoint(context, target);
  }

  /**
   * Test all requested conditions on a prop at an action-local second.
   * A ball is a portable single sphere held by the performer. Articulation
   * bounds include the film refinement in the travel's own unit.
   * Missing props, sites and articulations answer false.
   */
  export function affords(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IAffordsProps,
  ): boolean {
    return readHumanPropReferenceConditions(context, props);
  }

  /**
   * Place an origin in a frame's tangent plane, keeping the surface rotation.
   * A draw fixes its two coordinates from one series when the target is
   * authored. A nearest placement projects the other frame's live origin
   * onto the plane and clamps it to the disc.
   *
   * @param context The occurrence's seeded series.
   * @param props The centre, placement and radius refusal axis.
   * @returns A target that follows the surface at its read second.
   * @throws {Error} For a negative radius.
   */
  export function surfacePatch(
    context: Pick<IAutoMovieMotionHumanActionContext, "series">,
    props: IAutoMovieMotionHumanFrame.ISurfacePatch,
  ): ReturnType<typeof prepareHumanSurfacePatchTarget> {
    return prepareHumanSurfacePatchTarget(context, props);
  }

  /**
   * A horizontal frame on the floor: an origin and a heading, with readers that
   * turn points between the frame and the world.
   *
   * Use it where a law lays out its own geometry around a performer or a place
   * on the floor: footholds a stride apart, a rung a reach ahead, a board's
   * deck under the feet. For where a performer, a prop or a site is at a
   * second of the action, read `prepareAt` instead.
   *
   * Local coordinates follow the canonical body: `x` toward the frame's left,
   * `y` up and `z` forward, metres. A heading of 0° faces world +Z and 90°
   * faces world +X, a right-handed turn about +Y, so the frame's forward is
   * world `(sin yaw, 0, cos yaw)` and its left `(cos yaw, 0, -sin yaw)`. The
   * origin and heading are copied, so a later change to the caller's vector
   * moves nothing. No refusal; skill and seed change nothing here.
   *
   * Modeled on Drake `RigidTransform` (`multiply`, `inverse`) restricted to a yaw about +Y.
   *
   * @param origin The frame's origin, world metres.
   * @param yaw The heading, degrees about world +Y.
   * @returns The frame's readers.
   */
  export function floor(origin: IAutoMovieVector3, yaw: number): IAutoMovieMotionHumanFrame.IFloor {
    return prepareHumanReferenceFloor(origin, yaw);
  }

  /**
   * The heading a world rotation faces on the floor: its forward axis (+Z)
   * projected on the floor, as `floor` measures a heading.
   *
   * Use it to read a performer's, a foot's or a prop's heading from its
   * rotation, such as the heading a law lays its next floor frame along. A
   * rotation facing straight up or down has no defined heading and reads 0°.
   * No refusal; skill and seed change nothing here.
   *
   * Modeled on Unity `Quaternion.eulerAngles`'s yaw.
   *
   * @param rotation A world rotation.
   * @returns Degrees about world +Y, in (-180, 180].
   */
  export function heading(rotation: IAutoMovieQuaternion): number {
    return humanFrameHeading(rotation);
  }

  /**
   * Lay out places for a group on the floor: a line, a column, a circle, an
   * arc or a grid of `count` places around a centre, each place's +Z its
   * facing.
   *
   * Use the places as the performers' starting frames or step targets for an
   * ensemble. Inputs: `spacing`, metres between neighbours; `heading`, degrees
   * about +Y of the formation's front; `radius`, metres, for a circle or an
   * arc, from the spacing when absent; `span`, degrees an arc covers, 180 when
   * absent; `columns`, a grid's width; `facing`, where each place faces,
   * `heading` for a line, a column or a grid and `center` for a circle or an
   * arc when absent.
   *
   * A line runs across the front, centred; a column runs front to back, the
   * first place in front; a grid fills rows of `columns` front to back; a
   * circle spaces its places evenly round the centre, the first ahead; an arc
   * spaces them evenly over `span` degrees centred ahead. A circle's radius
   * defaults to the one whose arc between neighbours is `spacing`, as an
   * arc's does. Skill and seed change nothing here.
   *
   * Modeled on evenly spaced slots, as Unity `Grid` lays cells and a circle divides 360 degrees.
   *
   * @param props The shape, count, centre, spacing and facing.
   * @returns The places, world metres, in order.
   * @throws {Error} `parameter` (axis `count`) for a count
   *   that is not a whole number of at least 1, and (axis `spacing`) for a
   *   spacing that is not positive: give positive values.
   */
  export function formation(props: IAutoMovieMotionHumanFrame.IFormation): IAutoMovieRigidTransform[] {
    return frameFormation(props);
  }

  /**
   * Read the distance between two targets' origins at a second, metres.
   *
   * Use it to size a law's own geometry, such as how far a mouthpiece is from
   * the mouth or which of two sites lies farther from the hand. Both targets
   * are read as `prepareAt` reads them. Skill and seed change nothing here.
   *
   * Modeled on Unity `Vector3.Distance` between two frames' origins.
   *
   * @param context The action's context.
   * @param props The two targets.
   * @returns The reader, at `t` seconds of the action: metres, not negative.
   * @throws {Error} As `prepareAt`, for either target.
   */
  export function prepareDistance(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IDistanceProps, "from" | "to">,
  ): (t: number) => number {
    return prepareHumanReferenceDistance(context, props);
  }

  /**
   * Read whether a target's +Y points straight up at a second, within the
   * film's angle refinement (`AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE`,
   * 0.5°): a surface level enough to rest a thing on or strike flat.
   *
   * Modeled on Unity `Vector3.Angle` between the frame's up and the world's.
   *
   * Skill and seed change nothing here.
   *
   * @param context The action's context.
   * @param props The target.
   * @returns The reader, at `t` seconds of the action: whether it is level.
   * @throws {Error} As `prepareAt`.
   */
  export function prepareLevel(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.ILevelProps, "target">,
  ): (t: number) => boolean {
    return prepareHumanReferenceLevel(context, props);
  }

  /**
   * Read which face of a link points lowest at a second: of `front`, `back`,
   * `left` and `right`, the one whose surface normal points most nearly down,
   * such as the underside of a partner's forearm a palm cups.
   *
   * Pass the result as a segment target's `face`. Ties go in that order.
   *
   * Modeled on Godot `SkeletonModifier3D` reading a bone's faces in its pose.
   *
   * Skill and seed change nothing here.
   *
   * @param context The action's context.
   * @param props The link and the share along it.
   * @returns The reader, at `t` seconds of the action: the lowest face.
   * @throws {Error} As `prepareAt`, for the link's faces.
   */
  export function prepareUnder(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<
      IAutoMovieMotionHumanFrame.IUnderProps,
      "link" | "share" | "entity"
    >,
  ): (t: number) => NonNullable<IAutoMovieMotionFrameTargetSegment["face"]> {
    return prepareHumanReferenceUnderFace(context, props);
  }

  /**
   * Read a prop's surface where a body bears on it: the surface's frame, its
   * +Y out of the material, and its finite outline in that frame, at a second
   * of the action.
   *
   * Use it to lay a law's geometry on a surface's own extent, such as the
   * stride a slope's deck leaves or where a seat's front edge lies; a surface
   * keeps its outline while its frame follows the prop's displayed
   * articulation. For a point a part touches, plant or place it with the
   * commands that own the contact instead. Inputs: `prop`, the prop's subject;
   * `site`, the surface's affordance id. The outline is the affordance's own outline, else the
   * convex hull of its extent, else the rectangle of its width and depth
   * (centred, or running back from a seat's front edge), scaled by the site's
   * frame. Skill and seed change nothing here.
   *
   * Modeled on Godot `CollisionShape3D` reading a shape's outline in its node's frame.
   *
   * @param context The action's context.
   * @param props The prop and its surface.
   * @returns The reader, at `t` seconds of the action: the surface, or null
   *   where the prop has no such surface or the surface states no extent (a
   *   point-only site).
   * @throws {Error} When the performance has no prop of that subject.
   */
  export function prepareFace(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IFaceProps, "prop" | "site">,
  ): (t: number) => IAutoMovieMotionHumanFrame.IFace | null {
    const read: ReturnType<typeof prepareHumanReferenceFace> = prepareHumanReferenceFace(context, props);
    return (t: number): IAutoMovieMotionHumanFrame.IFace | null => {
      const face: ReturnType<typeof read> = read(t);
      if (!face.success) requireHumanValidation(face);
      return face.value;
    };
  }

  /**
   * Read the displayed material face and the findings from its articulation.
   * A prop without a finite face returns a successful null. An unavailable
   * pose returns the site's findings and no face for contact.
   *
   * @param context The action's context.
   * @param props The prop and its surface.
   * @returns The checked face reader at action seconds.
   * @throws {Error} When the performance has no prop of that subject.
   */
  export function prepareFaceResult(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IFaceProps, "prop" | "site">,
  ): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanFrame.IFace | null, IAutoMovieMotionError, null> {
    return prepareHumanReferenceFace(context, props);
  }

  /**
   * A frame target's world frame, read at a second of the action.
   *
   * Use it wherever a command aims at, lands on or holds to something: a goal's
   * target, a warp's landing, a look's point. For the frame's motion as well (a
   * give riding a moving body, a release's velocity), use `prepareSample`; for a goal
   * held in another moving frame, `prepareRelative`. The second is seconds since the
   * action's start; `delay` reads another performer that many seconds earlier
   * (a reaction time), the acting performer never. Skill and seed change
   * nothing here. The frames follow the engine's rigid-transform composition
   * (`AutoMovieEngineMotionFrame`); a reflection is the Householder reflection
   * made proper.
   *
   * @param context The action's context.
   * @param props The target and the reaction delay.
   * @returns The reader, at `t` seconds of the action: the frame, world metres.
   * @throws {Error} `affordance` (axis `target.prop`) for
   *   a held prop no hand of the performer holds at its entry, `parameter`
   *   (axis `target.side`) for a place on the body (`carry`, `hang`, `clasp`,
   *   `behindHead`, `chinOnFists`, `aboveKnee`, `presented`, `shoulder`) with
   *   no side and (axis
   *   `target.limb`) for a leg at any of them but `hang`, `participant` (axis
   *   `target.prop`) for a worn prop nobody wears at the second, and
   *   `affordance` (axis `target.site`) for a worn prop's site it lacks.
   *   A share outside [0, 1], a nonpositive ring radius, a coincident aim or a
   *   roll guide parallel to the aim within the angle refinement also refuses.
   *   A lap with no horizontal direction from hips to knees refuses with `base`.
   * @throws {Error} When the target names an entity, a link or a site the
   *   performance does not have.
   */
  export function prepareAt(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IAt, "target" | "delay">,
  ): (t: number) => IAutoMovieRigidTransform {
    return prepareReferenceFrameAt(context, props);
  }

  /** Read the same target and return its located finding at the requested second. */
  export function prepareAtResult(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IAt, "target" | "delay">,
  ): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    return prepareExternalHumanFrame(context, props.target, props.delay).atResult;
  }

  /**
   * A frame target's world frame, with its velocity, angular velocity and
   * acceleration, read at a second of the action.
   *
   * The acting performer's root on a carrier uses the carrier's supplied frame
   * and rates at the requested action second. Fixed world-axis offsets and
   * fixed world mirrors carry those rates through the engine's composition.
   * The engine takes central differences at its plan step for timed target
   * values or where rates are unavailable, with second-order error for smooth
   * motion. Use this for a command that moves with its frame, such as a grip
   * released at speed. For the frame alone, `prepareAt` is cheaper. Skill and
   * seed change nothing here.
   *
   * @param context The action's context.
   * @param props The target and the reaction delay.
   * @returns The reader, at `t` seconds of the action: world metres, metres per
   *   second, radians per second and metres per second squared.
   * @throws {Error} As {@link prepareAt}.
   * @throws {Error} As {@link prepareAt}.
   */
  export function prepareSample(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IAt, "target" | "delay">,
  ): (t: number) => IAutoMovieMotionFrameSample {
    return framePrepareSample(context, props);
  }

  /** Read the frame and rates, retaining the finding if the target cannot be sampled. */
  export function prepareSampleResult(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IAt, "target" | "delay">,
  ): (t: number) => IAutoMovieResult<IAutoMovieMotionFrameSample, IAutoMovieMotionError, null> {
    return prepareExternalHumanFrame(context, props.target, props.delay).sampleResult;
  }

  /**
   * A frame target expressed in another target's frame, read at a second: for a law
   * that must hold a path in a moving frame, such as a stroke in the shoulder's
   * frame while the root travels.
   *
   * Use it to state a goal in another frame; for a moving frame's rate, use
   * `prepareSample`, and for a fixed offset from a frame, an `offset` target read by
   * `prepareAt`. Both targets are read at the same second on the same posture so far.
   * Skill and seed change nothing here.
   *
   * @param context The action's context.
   * @param props The target and the frame it is expressed in.
   * @returns The reader, at `t` seconds of the action: the target's frame
   *   relative to `in`, metres.
   * @throws {Error} As {@link prepareAt}.
   * @throws {Error} As {@link prepareAt}.
   */
  export function prepareRelative(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IRelative, "target" | "in">,
  ): (t: number) => IAutoMovieRigidTransform {
    return prepareRelativeReferenceFrame(context, props);
  }

  /**
   * Where a ray first meets a body's skin, read at a second of the action, as a
   * frame: its origin the hit point, its +Y the skin's outward normal there,
   * its +Z the ray's direction made square to that normal (the way a hand
   * arriving along the ray would lie), and +X completing a right-handed frame.
   *
   * Use it to lay a hand, a cheek or a held thing on a body's surface where no
   * named region sits: a palm resting on the trunk beside the navel, a hand
   * flat on a partner's back. For a named region, use a `site` target; for a
   * point along a limb, a `segment` target. The ray reads the acting
   * performer's own posture so far, or another performer as `prepareAt` reads them (a
   * reaction `delay` earlier; a modifier sees their stages before its own).
   * `links` limits it to those links' colliders, so a hand reaching the trunk
   * does not stop on an arm in the way. The colliders are the body's own
   * profile shapes, met by sphere tracing on their signed distance (Hart
   * 1996), to a hundredth of a millimetre. Skill and seed
   * change nothing here.
   *
   * @param context The action's context.
   * @param props The performer, the ray's length (`distance`, 1 m when
   *   absent), the links and the delay.
   * @returns The reader, of a ray and its second: the frame, world metres.
   * @throws {Error} `parameter` (axis `direction`) for a
   *   zero direction or (axis `distance`) a length that is not positive, and
   *   `reach` (axis `direction`) when the ray passes the body within its length
   *   (fix: aim the ray at the body from outside it, or lengthen it).
   * @throws {Error} When the entity is no performer of the action.
   */
  export function prepareHit(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<
      IAutoMovieMotionHumanFrame.IHit,
      "entity" | "distance" | "links" | "delay"
    >,
  ): (
    ray: Pick<
      IAutoMovieMotionHumanFrame.IHit,
      "from" | "direction" | "time"
    >,
  ) => IAutoMovieRigidTransform {
    const hit: ReturnType<typeof prepareHumanReferenceBodyHit> = prepareHitResult(context, props);
    return (ray: Parameters<typeof hit>[0]): IAutoMovieRigidTransform =>
      requireHumanValidation(hit(ray));
  }

  /** Read the body frame hit by the ray, returning a finding for an invalid ray or a miss. */
  export function prepareHitResult(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<
      IAutoMovieMotionHumanFrame.IHit,
      "entity" | "distance" | "links" | "delay"
    >,
  ): ReturnType<typeof prepareHumanReferenceBodyHit> {
    return prepareHumanReferenceBodyHit(context, props);
  }

  /**
   * Convert a screenplay target (`IAutoMovieMotionTarget`) to a frame target.
   *
   * Another person's region becomes that performer's site, the performer's own
   * region its own site, a prop its affordance site or, with no point, its
   * root, and a world point a world frame there: in world axes, or yawed to the
   * performer's entry heading with `facing` `entry`.
   *
   * Use it only to carry a screenplay's target (`IAutoMovieMotionTarget`) into
   * the commands; a law writing its own target names the frame target directly.
   * Skill and seed change nothing here.
   *
   * @param context The action's context, whose entry heading `entry` reads.
   * @param props The screenplay target and the facing.
   * @returns The frame target.
   * @throws {Error} `parameter` (axis `target`) for a
   *   target that names nothing to read (`none`).
   */
  export function of(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IOf,
  ): IAutoMovieMotionFrameTarget {
    return requireHumanValidation(ofResult(context, props));
  }

  /** Resolve a screenplay reference or return the finding when it has no place. */
  export function ofResult(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IOf,
  ): ReturnType<typeof resolveHumanReferenceTarget> {
    return resolveHumanReferenceTarget(context, props);
  }

  /**
   * Read the near and far sill frames of an opening.
   *
   * The frames sit at the opening's height where its centreline meets the
   * obstacle footprint. Their +Z points through the opening away from entry.
   * A missing obstacle returns a participant failure. A missing, ambiguous
   * or misplaced opening returns an affordance failure.
   */
  export function doorway(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IDoorwayProps,
  ): IAutoMovieMotionHumanFrame.IDoorwayResult {
    return readHumanFrameDoorway(context, props);
  }

  /**
   * Test whether a world point is on the prop's named top at an action second.
   *
   * The surface defaults to `surface`. Its +Y must meet the film angle
   * refinement from world up. The point must meet the position refinement
   * from the plane and lie within the declared footprint, including its edge.
   * A missing prop or surface answers false. An unstated width or depth is
   * unbounded when the surface supplies no outline or extent.
   */
  export function prepareOnTop(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IOnTopProps,
  ): (query: IAutoMovieMotionHumanFrame.IOnTopQuery) => boolean {
    return prepareHumanOnTop(context, props);
  }

  /** Read the board's displayed sole frames at one action-local second. */
  export function binding(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IBindingProps,
  ): IAutoMovieMotionHumanFrame.IBindingResult {
    return frameBinding(context, props);
  }

  /**
   * Prepare the board's sole frames for reads at action-local seconds.
   *
   * At entry, assign `frontBinding` and `rearBinding` to the feet by the
   * smaller total squared horizontal distance from their ankles. Ties put
   * the left foot in front. The chosen sites follow the board.
   * A missing board returns a participant failure. A missing binding site
   * returns an affordance failure. Use `prepareBoardEdge` for snow contact;
   * stock boards leave the corresponding bite angle undefined.
   */
  export function prepareBinding(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFrame.IBindingProps, "board">,
  ): (t: number) => IAutoMovieMotionHumanFrame.IBindingResult {
    return prepareReferenceBoardBindings(context, props);
  }

  /**
   * Test whether the chosen board edge is lower and within 2 cm of the snow.
   *
   * The query takes an action-local second and the world snow elevation.
   * Missing edge sites or a missing board answer false. This is the board
   * ride's edge test from `sceneWinter.ts` at
   * eb9a001caed3a263b994c92a27c0cd49d8ac988f.
   */
  export function prepareBoardEdge(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IBoardEdgeProps,
  ): (query: IAutoMovieMotionHumanFrame.IBoardEdgeQuery) => boolean {
    return prepareReferenceBoardEdge(context, props);
  }

  /**
   * Read a grip frame on a prop's named bar at an action-local second.
   *
   * Name the bar with a site target. Its declared length runs along the site's
   * +X. The result's +Z follows the bar from low to high, or along the site's
   * +X on a level bar. Its +Y faces the entry root square to the bar, using the
   * site's +Y if the root lies on the axis.
   * An omitted height uses the midpoint. Heights within the film's position
   * refinement of an end snap to it. On a level bar they use its midpoint.
   * A missing bar returns an affordance failure. A height beyond its ends
   * returns a reach failure with the available world heights in metres.
   */
  export function bar(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IBarProps,
  ): IAutoMovieMotionHumanFrame.IPlaceResult {
    return readHumanFrameBar(context, props);
  }

  /**
   * Read a point on the wall's finite `face` in front of the displayed toe.
   *
   * Height is relative to the requested foot's entry plant, or the other
   * foot's plant if the requested foot is free. The entry root supplies the
   * height reference when both feet are free. The along offset follows the wall
   * in the entry heading's direction, or along world up crossed with the
   * outward normal for a head-on approach. Both inputs are in metres.
   * The resulting +Y points out of the face and +Z points up it.
   * A missing wall or face returns a participant or affordance failure.
   * A point outside the face returns a reach failure on `height`.
   */
  export function wall(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IWallProps,
  ): IAutoMovieMotionHumanFrame.IPlaceResult {
    return readHumanFrameWall(context, props);
  }

  /**
   * Read a level heel placement along the entry heading.
   *
   * With no landing prop, the heel lies on the world floor beyond the solid's
   * far extent. For a gap, each prop must have one fixed, level rectangular top
   * square to the heading. The heel is placed beyond the far deck's near edge,
   * with room left for the foot and a margin to either side.
   * Clearance defaults to 0.1 m. The result gives a failure for missing props,
   * unusable crossing geometry or insufficient landing room.
   */
  export function beyond(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFrame.IBeyondProps,
  ): IAutoMovieMotionHumanFrame.IPlaceResult {
    return readHumanFrameBeyond(context, props);
  }
}
