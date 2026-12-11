import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedJointAngles,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  IHumanBendCarried as ICarried,
} from "../internal/bend-search/IHumanBendCarried";
import type { IHumanBendFixed as IFixed } from "../internal/bend-search/IHumanBendFixed";
import type { IHumanBendGoal as IGoal } from "../internal/bend-search/IHumanBendGoal";
import type { IHumanBendMoment as IMoment } from "../internal/bend-search/IHumanBendMoment";
import type { IHumanBendPlaced as IPlaced } from "../internal/bend-search/IHumanBendPlaced";
import {
  prepareHumanBendFittedStrain,
} from "../internal/bend-search/prepareHumanBendFittedStrain";
import {
  prepareHumanBendForearmLevel,
} from "../internal/bend-search/prepareHumanBendForearmLevel";
import {
  prepareHumanBendHintStrain,
} from "../internal/bend-search/prepareHumanBendHintStrain";
import { prepareHumanBendLevel } from "../internal/bend-search/prepareHumanBendLevel";
import { prepareHumanBendSolve } from "../internal/bend-search/prepareHumanBendSolve";
import { prepareHumanBendSolveAt } from "../internal/bend-search/prepareHumanBendSolveAt";
import {
  prepareHumanBendSolveKeys,
} from "../internal/bend-search/prepareHumanBendSolveKeys";
import { prepareHumanBendTurn } from "../internal/bend-search/prepareHumanBendTurn";
import { readHumanBendHanging } from "../internal/bend-search/readHumanBendHanging";
import { bendCrossed } from "../internal/bend/bendCrossed";
import { bendPrepareArm } from "../internal/bend/bendPrepareArm";
import { bendPrepareHang } from "../internal/bend/bendPrepareHang";
import { bendPrepareKnee } from "../internal/bend/bendPrepareKnee";
import { bendPreparePlacedElbows } from "../internal/bend/bendPreparePlacedElbows";

/**
 * Bend hints: the world point an elbow or a knee bends toward, from a named
 * preset or from the least-strain search over the places a hand goal leaves.
 *
 * A limb goal places the wrist or the ankle and leaves one freedom, the turn of
 * the middle joint about the line from the limb's root to its end. The hint
 * fixes it. An elbow's hint is a point beside the shoulder, stated in upper-arm
 * lengths outward, upward and forward of the shoulder's rest place and carried
 * by the posture's root rotation, so it follows a turned and a leaned trunk. A
 * knee's hint is a point one metre ahead of the knee's rest place along the
 * foot's heading, so the knee bends over the foot (Perry and Burnfield, Gait
 * Analysis, 2nd ed.).
 *
 * Use a preset (`arm`, `hang`) where the action names how the elbow stands,
 * `solve` where the hand goal alone should choose (the place of least joint
 * strain the ranges of motion and the trunk allow), and `level` or
 * `forearmLevel` where the action holds a segment level. A law passes its own
 * shares only where its action bends the limb another way, with the reason in
 * a comment.
 */
export namespace AutoMovieMotionHumanBend {
  /**
   * Place elbows on the two-bone circles of the hands' current goals, toward
   * directions in the chest frame. A wrist outside its reach keeps its hint.
   *
   * @param body The performer.
   * @param arms The arms and their requested directions, in read order.
   * @param surface The hand surface stated by the goals.
   * @returns A posture reader that replaces the eligible elbow hints.
   */
  export function preparePlacedElbows(
    body: IAutoMovieMotionHumanBody,
    arms: readonly IPlacedElbow[],
    surface: IAutoMovieMotionHumanHand.Surface,
  ): (posture: IAutoMovieMotionHumanPosture) => IAutoMovieMotionHumanPosture {
    return bendPreparePlacedElbows(body, arms, surface);
  }

  /** An arm and the chest-local direction of its placed elbow. */
  export interface IPlacedElbow {
    /** The arm. */
    side: AutoMovieHumanSide;

    /** The chest-local direction the elbow bends toward. */
    direction: IAutoMovieVector3;
  }

  /**
   * Fold both arms across the chest: where each palm lies on the other upper
   * arm, and the elbow each arm bends toward, set together for a body.
   *
   * Use it for folded arms at rest, waiting or listening: reach each hand to
   * its `palm` target with its `elbow` as the arm's pole
   * (`AutoMovieMotionHumanReach.both`), and close each hand on the other upper
   * arm with `AutoMovieMotionHumanHand.close` opened over it. Each palm lies on
   * the front of the other upper arm, fingers round its outside, the right
   * palm lower toward the left elbow and the left palm as far up the right
   * upper arm, so the right forearm lies over the left, in front of it, as
   * folded arms stack them. Each upper arm hangs forward by the least hang of
   * at least 20° whose forearms clear the trunk by the forearm's radius and
   * the skin's give, the right one farther by the least more that keeps the
   * forearms a diameter apart less that give, neither more than 0.9 of the
   * upper arm ahead (a design: no study measures folded arms; provisional).
   * Each elbow is placed in closed form on its two-bone circle, by the law of
   * cosines and the turn toward a pole, as ozz-animation's two-bone job
   * places a limb (`ik_two_bone_job.cc`, 744eb9d99f60, MIT), the two arms
   * placed in turn until neither elbow moves by more than the film's
   * refinement, a millimetre.
   *
   * Result: per side, the palm's place (`palm`, +Y the skin's outward
   * normal, +Z along the fingers) and the elbow (`elbow`), both on the
   * `chest` link so they ride the trunk, read on the body's quiet stance. No
   * refusal; skill and seed change nothing here.
   *
   * @param context The action's context.
   * @returns Each arm's palm place and elbow pole.
   */
  export function crossed(
    context: IAutoMovieMotionHumanActionContext,
  ): Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionHumanBend.ICrossedArm>> {
    return bendCrossed(context);
  }

  /** The elbow presets of `IAutoMovieMotionHumanBend.Arm`, as data. */
  export const ARMS: readonly IAutoMovieMotionHumanBend.Arm[] = [
    "hang",
    "tucked",
    "behind",
    "front",
    "folded",
    "forward",
    "akimbo",
    "raised",
  ];

  /**
   * The elbow presets, in upper-arm lengths from the shoulder's rest place
   * (provisional shares, each the value its first user was captured with):
   *
   * - `hang`: down, a little out and behind, as an unloaded arm hangs; the
   *   default of every reach;
   * - `tucked`: down and close to the flank, a hand in a pocket or a fist drawn
   *   back;
   * - `behind`: down and back, the hands met behind the body;
   * - `front`: down and slightly forward, the hands met in front of the body;
   * - `folded`: down and forward, a forearm laid across the body;
   * - `forward`: ahead of the shoulder and down, a hand at the chin or a guard;
   * - `akimbo`: out wide at waist height, a hand on the hip;
   * - `raised`: out wide above the shoulder, a hand behind the head.
   */
  export const ARM: Readonly<
    Record<IAutoMovieMotionHumanBend.Arm, IAutoMovieMotionHumanBend.IShares>
  > = {
    hang: { out: 0.4, up: -1, forward: -0.5 },
    tucked: { out: 0.35, up: -1, forward: -0.3 },
    behind: { out: 0.35, up: -0.9, forward: -0.4 },
    front: { out: 0.3, up: -0.9, forward: 0.1 },
    folded: { out: 0.3, up: -0.9, forward: 0.3 },
    forward: { out: 0.1, up: -0.8, forward: 0.6 },
    akimbo: { out: 0.9, up: -0.4, forward: -0.1 },
    raised: { out: 0.9, up: 0.5, forward: 0.3 },
  };

  /**
   * An elbow's bend hint from a preset.
   *
   * Closed form: the shoulder's rest place plus the shares times the upper
   * arm's length (outward mirrored by side), rotated by the posture's heading
   * and carried to its root. Pure.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param body The body.
   * @param side The arm.
   * @param preset A named preset or the shares themselves; `hang` when absent.
   * @param out Extra outward share of the upper arm, for a wider elbow than the
   *   preset's; 0 when absent.
   * @returns The reader, of the root and the heading that carry the trunk, a
   *   pitch and a roll left out counting as 0: the world point, metres.
   */
  export function prepareArm(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
    preset: IAutoMovieMotionHumanBend.Arm | IAutoMovieMotionHumanBend.IShares = "hang",
    out: number = 0,
  ): (posture: ICarried) => IAutoMovieVector3 {
    return bendPrepareArm(body, side, preset, out);
  }

  /**
   * The hint of an unloaded arm: `arm` with the `hang` preset, widened by a
   * share.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param body The body.
   * @param side The arm.
   * @param out Extra outward share of the upper arm; 0 when absent.
   * @returns The reader, of the root and the heading that carry the trunk: the
   *   world point, metres.
   */
  export function prepareHang(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
    out: number = 0,
  ): (posture: ICarried) => IAutoMovieVector3 {
    return bendPrepareHang(body, side, out);
  }

  /**
   * A knee's bend hint: one metre ahead of the knee's rest place along a
   * heading, opened away from the midline by a splay. Pure.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param body The body.
   * @param side The leg.
   * @param splay Degrees the knee opens away from the midline past the
   *   heading; 0 when absent.
   * @returns The reader, of the root and the heading that carry the knee's rest
   *   place and where the foot points, degrees about +Y, the posture's heading
   *   when absent: the world point, metres.
   */
  export function prepareKnee(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
    splay: number = 0,
  ): (
    posture: Pick<IAutoMovieMotionHumanPosture, "root" | "yaw">,
    heading?: number,
  ) => IAutoMovieVector3 {
    return bendPrepareKnee(body, side, splay);
  }

  /**
   * The elbow place of least joint strain for a hand goal.
   *
   * A wrist's place leaves the elbow free on a circle about the line from the
   * shoulder to the wrist. The search bounds strain over swivel intervals
   * and refines eligible places. A place is allowed when the shoulder and the
   * elbow stay inside their ranges of motion and both arm segments clear the
   * trunk and the legs. Strain is the sum, over the shoulder's flexion,
   * abduction and twist, of the squared distance from the angle an unloaded
   * hanging arm has, each divided by half that axis's range. A hand rotation
   * adds the forearm's twist and the wrist's bend the rotation needs, each
   * squared and divided by half its range (weights 1, provisional). A place
   * whose forearm twist, wrist flexion or wrist deviation would come within the
   * search's reserve of the end of its range ranks behind every place that
   * makes the rotation, by the degrees left unmade.
   *
   * @param props The body, the arm and the `fallback`.
   * @returns The reader, of the posture or its trunk, the wrist's place and the
   *   hand's rotation: the elbow's place, world metres, usable as a bend hint;
   *   the `fallback` preset's hint when no place is allowed.
   *   A failed result reports `reach` on `elbow`, when the wrist is
   *   farther from the shoulder than the arm is long or no place on the circle
   *   is allowed, and no `fallback` is given.
   */
  export function prepareSolve(
    props: Required<IFixed>,
  ): PresetReader;
  export function prepareSolve(
    props: IFixed,
  ): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
  export function prepareSolve(
    props: IFixed,
  ): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    return prepareHumanBendSolve(props, prepareArm);
  }

  /** A requested preset supplies an elbow when there is no exact solution. */
  export type PresetReader = (moment: IMoment) =>
    IAutoMovieResult.ISuccess<IAutoMovieVector3, IAutoMovieMotionError>;

  /** A fixed posture's wrist reader with an explicit preset. */
  export type PlacedPresetReader = (goal: IGoal) =>
    IAutoMovieResult.ISuccess<IAutoMovieVector3, IAutoMovieMotionError>;

  /** One authored wrist and posture on the action clock. */
  export interface ISolveKey extends IMoment {
    /** Seconds from the action's start. */
    readonly time: number;
  }

  /**
   * Fit fixed wrist keys with the same strain, clearance and ROM as
   * `prepareSolve`. Consecutive keys on the same placed posture and trunk
   * share one prepared arm and collider sweep. Use `prepareSolve` for a
   * wrist or posture still live.
   *
   * @param props The body, the arm and the fallback.
   * @param keys Fixed requests in finite, strictly increasing action seconds.
   * @returns A reader of the stored hint in world metres at an exact key, or
   *   undefined elsewhere. Reading a key does not fit or interpolate it.
   *   A failed result reports `parameter` for non-increasing key times, or `reach` on `elbow` for a key without an
   *   allowed hint or fallback.
   */
  export function prepareSolveKeys(
    props: IFixed,
    keys: readonly ISolveKey[],
  ): ReturnType<typeof prepareHumanBendSolveKeys> {
    return prepareHumanBendSolveKeys(props, keys, prepareArm);
  }

  /**
   * Prepare a fixed posture for several wrist goals on the same arm.
   *
   * The shoulder, arm chain and placed body colliders are shared by the
   * goals. Each goal uses `prepareSolve`'s strain and admission on its own
   * wrist circle. Use this stage when testing candidate wrists or rotations
   * at an authored key, then keep the admitted hint with that key.
   *
   * @param props The body, the arm and the `fallback`.
   * @returns The stage of the posture or its trunk, then the reader of a wrist
   *   place and optional hand rotation. The hint is in world metres.
   *   A failed result reports `reach` on `elbow` when reading a goal
   *   without an admissible place or a fallback.
   */
  export function prepareSolveAt(
    props: Required<IFixed>,
  ): (placed: IPlaced) => PlacedPresetReader;
  export function prepareSolveAt(
    props: IFixed,
  ): (placed: IPlaced) => (goal: IGoal) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
  export function prepareSolveAt(
    props: IFixed,
  ): (placed: IPlaced) => (goal: IGoal) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    return prepareHumanBendSolveAt(props, prepareArm);
  }

  /**
   * The elbow place that holds the upper arm level for a hand goal: on the
   * circle the wrist's place leaves the elbow, the allowed place whose height
   * is nearest the shoulder's, as a salute, a toast and a shading hand hold the
   * arm. Where two places are as near, the one of less strain.
   *
   * @param props The body, the arm and the `fallback`.
   * @returns The reader, of the posture or its trunk, the wrist's place and the
   *   hand's rotation: the elbow's place, world metres, usable as a bend hint.
   *   A failed result reports `reach` on `elbow`, offering the
   *   `natural` elbow, when the wrist is out of reach or no place on the
   *   circle is allowed, and no `fallback` is given.
   */
  export function prepareLevel(
    props: Required<IFixed>,
  ): PresetReader;
  export function prepareLevel(
    props: IFixed,
  ): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
  export function prepareLevel(
    props: IFixed,
  ): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    return prepareHumanBendLevel(props, prepareArm);
  }

  /**
   * The elbow place that holds the forearm level for a hand goal: on the
   * circle the wrist's place leaves the elbow, the allowed place whose height
   * is nearest the wrist's, as a sculler draws the handles past the trunk with
   * the forearms level with them and the elbows out (Nolte, Rowing Faster, 2nd
   * ed., 2011, sculling technique). A level forearm leaves the elbow two
   * places, out to the arm's side or tucked across toward the body; where two
   * places are as near, the one farther out to the arm's own side.
   *
   * @param props The body, the arm and the `fallback`.
   * @returns The reader, of the posture or its trunk, the wrist's place and the
   *   hand's rotation: the elbow's place, world metres, usable as a bend hint.
   *   A failed result reports `reach` on `elbow`, offering the
   *   `natural` elbow, when the wrist is out of reach or no place on the
   *   circle is allowed, and no `fallback` is given.
   */
  export function prepareForearmLevel(
    props: Required<IFixed>,
  ): PresetReader;
  export function prepareForearmLevel(
    props: IFixed,
  ): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
  export function prepareForearmLevel(
    props: IFixed,
  ): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    return prepareHumanBendForearmLevel(props, prepareArm);
  }

  /**
   * The strain of a hand goal with its elbow toward a given point: the key
   * `solve` minimises.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param props The body and the arm.
   * @returns The reader, of the posture or its trunk, the wrist's place and the
   *   hand's rotation, and of the point the elbow bends toward, world metres:
   *   the strain, unitless; `Infinity` when the wrist is out of reach or that
   *   elbow place is not allowed.
   */
  export function prepareStrain(
    props: Omit<IFixed, "fallback">,
  ): (moment: IMoment, bend: IAutoMovieVector3) => number {
    return prepareHumanBendHintStrain(props);
  }

  /**
   * An elbow place turned about the line from the shoulder to the wrist.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param props The body and the arm.
   * @returns The stage of the posture or its trunk and the wrist's place, which
   *   returns the reader of the elbow's place, world metres, and the turn,
   *   degrees, counter-clockwise seen from the wrist looking at the shoulder:
   *   the turned place, world metres, at the same distance from the line; the
   *   place itself when the rig has no such arm or the elbow lies on the line.
   */
  export function prepareTurn(
    props: Omit<IFixed, "fallback">,
  ): (
    moment: IMoment,
  ) => (elbow: IAutoMovieVector3, degrees: number) => IAutoMovieVector3 {
    return prepareHumanBendTurn(props);
  }

  /**
   * The strain `solve` ranks elbow places by, for a limb fit that takes its
   * elbow's hint from its own swivel sweep: the fit's legal candidate of least
   * strain is the place `solve` would take, read on the fit's own chain.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param props The body, the arm and the hand's world rotation, when its turn
   *   counts as strain.
   * @returns The strain of a candidate from its upper arm's bone-local rotation
   *   and its lower arm's local and world rotations, or null when the rig has
   *   no arm chain.
   */
  export function strainOf(
    props: IAutoMovieMotionHumanHand.IStrainOfProps,
  ):
    | ((
        upper: IAutoMovieQuaternion,
        lower: IAutoMovieQuaternion,
        lowerWorld: IAutoMovieQuaternion,
      ) => number)
    | null {
    return prepareHumanBendFittedStrain(props);
  }

  /**
   * The shoulder angles of a body's unloaded hanging arm, the angles the strain
   * `solve` minimises is measured from: the wrist under the relaxed elbow, the
   * elbow on the `hang` preset's side of an upright trunk at the origin. A body
   * reads it once per side (`IAutoMovieMotionHumanBody.hanging`).
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param body The body.
   * @param side The arm.
   * @returns The clinical angles, degrees, or null when the rig has no arm
   *   chain.
   */
  export function hanging(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
  ): IAutoMovieResolvedJointAngles | null {
    return readHumanBendHanging(body, side, prepareArm);
  }
}
