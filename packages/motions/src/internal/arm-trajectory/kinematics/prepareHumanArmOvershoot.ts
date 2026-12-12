import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanShapeFramingFramed } from "../../pose-clearance/IHumanShapeFramingFramed";
import { prepareHumanShapeFramingBeyond } from "../../pose-clearance/prepareHumanShapeFramingBeyond";
import type { IHumanArmOvershootRoom } from "./IHumanArmOvershootRoom";
import type { IHumanArmOvershootRoomShape } from "./IHumanArmOvershootRoomShape";
import { prepareHumanArmOvershootRoom } from "./prepareHumanArmOvershootRoom";

/**
 * How far a forearm lies inside the room it needs, as degrees of upper arm
 * turn, the unit a range of motion overshoot has: varying elbow and wrist
 * candidates read against one unchanged room. The lists, their placed geometry,
 * body measurements and goal metadata must remain unchanged until the caller
 * releases the reader.
 * Parameter body: The body, for the forearm's radius and the upper arm's length.
 * Parameter side: The arm.
 * Parameter others: Placed colliders the wrist has no goal on (another body's);
 * none when absent.
 * Parameter goal: Whether the wrist is where a goal put it, which excuses its own
 * depth in the trunk's shapes; a carried arm between its ends has none.
 * Parameter rests: Placed colliders of another body the goal lays the hand on (the
 * partner's segment a palm rests on); none when absent.
 * Returns: The reader at the trunk's placed colliders, the world point the other
 * arm's goal will put its wrist at, while that arm is still to be fitted (the
 * plane keeps that arm's room only when it lies on this arm's side; absent, the
 * room is kept unless the other arm's colliders are among the trunk's), and the
 * world point the goal hints the elbow toward, which the elbow may follow across
 * the median plane by up to the forearm's radius beyond it, none when absent. It
 * gives the reader of the degrees at an elbow and a wrist, world metres: 0 when
 * the forearm clears every shape and the elbow keeps its side.
 */
export function prepareHumanArmOvershoot(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  others: readonly IAutoMovieMotionHumanColliders.IFramed[] = [],
  goal: boolean = true,
  rests: readonly IAutoMovieMotionHumanColliders.IPlaced[] = [],
): (
  shapes: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  rival?: IAutoMovieVector3,
  hint?: IAutoMovieVector3,
) => (elbow: IAutoMovieVector3, wrist: IAutoMovieVector3) => number {
  const roomOf: ReturnType<typeof prepareHumanArmOvershootRoom> =
    prepareHumanArmOvershootRoom(others, rests, side);
  const radius: number = body.measure.forearmRadius;
  const upperArm: number = body.measure.upperArm;
  const samples: ISample[] = Array.from(
    { length: SAMPLES },
    (_: unknown, i: number): ISample => {
      const s: number = i / SAMPLES;
      return {
        s,

        // The skin may press its depth (`AutoMovieEngineFilmTolerance.SELF`)
        // into a surface anywhere along the forearm, as the contact verdicts
        // allow, and no deeper.
        needed: Math.max(
          radius * (1 - s),
          radius - AutoMovieEngineFilmTolerance.SELF,
        ),
      };
    },
  );
  return (
    shapes: readonly IAutoMovieMotionHumanColliders.IPlaced[],
    rival?: IAutoMovieVector3,
    hint?: IAutoMovieVector3,
  ): ((elbow: IAutoMovieVector3, wrist: IAutoMovieVector3) => number) =>
    prepareCandidates(
      radius,
      upperArm,
      samples,
      goal,
      roomOf(shapes),
      rival,
      hint,
    );
}

/**
 * One sample of a forearm's axis.
 */
interface ISample {
  /**
   * Its share of the way from the elbow to the wrist.
   */
  s: number;

  /**
   * The clearance it needs, metres.
   */
  needed: number;
}

/**
 * Candidates read against one unchanged room. A hinged fit reads every
 * candidate: the near shapes and the axis samples are the call's own, and the
 * room's distance readers are prepared once, one a shape in the room's order.
 */
function prepareCandidates(
  radius: number,
  upperArm: number,
  samples: readonly ISample[],
  goal: boolean,
  room: IHumanArmOvershootRoom,
  rival: IAutoMovieVector3 | undefined,
  hint: IAutoMovieVector3 | undefined,
): (elbow: IAutoMovieVector3, wrist: IAutoMovieVector3) => number {
  // The elbow's side: it goes no farther across the chest's median plane
  // than its goal asks, by the wrist or by the elbow's own hint, so a hand
  // sent across the body takes its elbow as far as the goal asks and no
  // farther, and a hand on its own side keeps its elbow there unless the
  // hint asks it across (a hand put ahead of its own shoulder, with a
  // partner too close to clear, had its elbow fitted 61 mm across). An
  // elbow is at its hint while its flesh covers the hint's place, so its
  // axis may lie a forearm's radius beyond it: an arm wrestle hints its
  // elbow onto the midline, where the place the elbow's circle offers
  // nearest the hint lies a few millimetres across.
  // While the other arm is still to come, the plane also stands in for that
  // arm's room, by the forearm's radius; only then, since an arm fitted,
  // hanging or resting has its own colliders among the shapes, and only
  // while the goal it will be fitted to (`rival`) lies on this arm's side:
  // an arm wrestle's elbow on the midline ahead of the sternum, its other
  // hand on its own side, was lifted 50 mm off its place by the margin.
  const centre: IAutoMovieVector3 | undefined = room.chest?.pose.position;
  const out: IAutoMovieVector3 = room.out;
  const kept: number =
    centre !== undefined &&
    !room.present &&
    (rival === undefined || own(rival, centre, out) > -radius)
      ? radius
      : 0;
  const hinted: number =
    centre === undefined || hint === undefined
      ? Infinity
      : own(hint, centre, out) - radius;
  const pressed: number = radius - AutoMovieEngineFilmTolerance.SELF;
  const shapes: readonly IShapeReader[] = room.shapes.map(
    (shape: IHumanArmOvershootRoomShape): IShapeReader => ({
      shape,
      distance: AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape.shape)(
        shape.pose,
      ),
      beyond: prepareHumanShapeFramingBeyond(shape.framed),
    }),
  );
  return (elbow: IAutoMovieVector3, wrist: IAutoMovieVector3): number => {
    let depth: number =
      centre === undefined
        ? 0
        : Math.max(
            0,
            Math.min(kept, own(wrist, centre, out), hinted) -
              own(elbow, centre, out),
          );

    // A shape whose bounding sphere the forearm's axis stays a radius from
    // cannot be within a radius of any axis point, so it is not sampled.
    const near: IShapeReader[] = shapes.filter(
      ({ shape }: IShapeReader): boolean => {
        const bound: IHumanShapeFramingFramed = shape.framed;

        // The cheap point-to-segment distance decides where it clears the
        // bound by more than `MARGIN` either way; the exact query decides the
        // rest, so the choice is the exact query's.
        if (bound.faces === undefined) return true;
        const gap: number =
          along(elbow, wrist, bound.centre) - bound.radius - radius;
        if (gap > MARGIN) return false;
        return !(
          gap >= -MARGIN &&
          AutoMovieEngineMath.closestPointsBetweenSegments(
            elbow,
            wrist,
            bound.centre,
            bound.centre,
          ).distance -
            bound.radius >=
            radius
        );
      },
    );
    if (near.length === 0) return degrees(depth, upperArm);

    // The goal may put the wrist inside a shape or against a support.
    // Both constraints use the same signed distance at the wrist.
    let grazing: number = 0;
    let resting: number = 0;
    if (goal)
      for (const { shape, distance, beyond } of near) {
        const mayGraze: boolean = !shape.free && !beyond(wrist, MARGIN);
        const mayRest: boolean = shape.rest && !beyond(wrist, pressed + MARGIN);
        if (!mayGraze && !mayRest) continue;
        const clearance: number = distance(wrist, wrist);
        if (mayGraze) grazing = Math.min(grazing, clearance);
        if (mayRest) resting = Math.min(resting, clearance - pressed);
      }

    const dx: number = wrist.x - elbow.x;
    const dy: number = wrist.y - elbow.y;
    const dz: number = wrist.z - elbow.z;
    for (const { s, needed } of samples) {
      const point: IAutoMovieVector3 = {
        x: elbow.x + dx * s,
        y: elbow.y + dy * s,
        z: elbow.z + dz * s,
      };
      for (const { shape, distance, beyond } of near) {
        // A shape that cannot ask more than the depth already found leaves
        // the greatest as it is: the needed clearance less the least the
        // distance can be, `grazing` only lowering it.
        if (beyond(point, needed - depth + MARGIN)) continue;
        depth = Math.max(
          depth,
          needed +
            (shape.rest ? resting * s : shape.free ? 0 : grazing * s) -
            distance(point, point),
        );
      }
    }
    return degrees(depth, upperArm);
  };
}

/**
 * A shape of the room and its distance reader.
 */
interface IShapeReader {
  /**
   * The shape.
   */
  shape: IHumanArmOvershootRoomShape;

  /**
   * Its distance to a segment.
   */
  distance: AutoMovieEnginePhysics.SegmentDistance;

  /**
   * Whether a point lies beyond a bound outside its framed shape.
   */
  beyond: (p: IAutoMovieVector3, bound: number) => boolean;
}

/**
 * A point's signed offset from the chest's median plane toward the arm's side,
 * metres.
 */
function own(
  p: IAutoMovieVector3,
  centre: IAutoMovieVector3,
  out: IAutoMovieVector3,
): number {
  return (
    (p.x - centre.x) * out.x +
    (p.y - centre.y) * out.y +
    (p.z - centre.z) * out.z
  );
}

/**
 * A depth as degrees of turn at the shoulder, over the upper arm's length.
 */
function degrees(metres: number, upperArm: number): number {
  return ((metres / upperArm) * 180) / Math.PI;
}

/**
 * A point's distance from a segment, metres, by the clamped projection.
 */
function along(
  a: IAutoMovieVector3,
  b: IAutoMovieVector3,
  p: IAutoMovieVector3,
): number {
  const ex: number = b.x - a.x;
  const ey: number = b.y - a.y;
  const ez: number = b.z - a.z;
  const length: number = ex * ex + ey * ey + ez * ez;
  const t: number =
    length > 0
      ? Math.min(
          1,
          Math.max(
            0,
            ((p.x - a.x) * ex + (p.y - a.y) * ey + (p.z - a.z) * ez) / length,
          ),
        )
      : 0;
  return Math.hypot(
    p.x - (a.x + ex * t),
    p.y - (a.y + ey * t),
    p.z - (a.z + ez * t),
  );
}

/**
 * How far, metres, a bound must clear what it is compared with before a query
 * is spared: far above the rounding of a body-scale distance, far below
 * anything a forearm's room reads.
 */
const MARGIN: number = 1e-9;

/**
 * The intervals a forearm's axis is sampled in, from the elbow to short of the
 * wrist.
 */
const SAMPLES: number = 8;
