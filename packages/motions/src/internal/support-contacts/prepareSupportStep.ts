import {
  AutoMovieEngineAnkleDorsiflexion,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareSupportTrajectoryFootHeading } from "../body-kinematics/prepareSupportTrajectoryFootHeading";
import { CRAWL_LIFT } from "../floor-support/crawl/CRAWL_LIFT";
import { prepareShankTilt } from "../foot-support/prepareShankTilt";
import type { ISupportStepKey } from "../locomotion/ISupportStepKey";
import type { ISupportStepped } from "../locomotion/ISupportStepped";
import { SUPPORT_STEP_DORSAL_MARGIN } from "../locomotion/SUPPORT_STEP_DORSAL_MARGIN";
import type { ICrossing } from "./ICrossing";
import type { IFoot } from "./IFoot";
import { type ISupportContactPlaced } from "./ISupportContactPlaced";
import { type ISupportContactPoint } from "./ISupportContactPoint";
import type { ISupportStepFixed } from "./ISupportStepFixed";
import type { ISupportStepProps } from "./ISupportStepProps";
import { type SupportContactPlace } from "./SupportContactPlace";
import type { SupportFloorLaid } from "./SupportFloorLaid";
import type { SupportKeySolve } from "./SupportKeySolve";
import { footOf } from "./footOf";
import { heelTarget } from "./heelTarget";
import { prepareSupportContactPoints } from "./prepareSupportContactPoints";
import { prepareSupportContactSwing } from "./prepareSupportContactSwing";
import { prepareSupportTrajectorySwings } from "./prepareSupportTrajectorySwings";
import { supportContactOnFloor } from "./supportContactOnFloor";
import { up } from "./up";

type IStepResult = IAutoMovieResult<ISupportStepped, IAutoMovieMotionError, null>;

/**
 * The keys of one step: the stepping limbs let go and swing while the rest
 * bear, then set down (a contact broken, then made: Escande, Kheddar and
 * Miossec 2013). A trajectory routes a foot over its waypoints, one lift key per
 * waypoint, the lift's two thirds of the move shared evenly among the
 * stretches. A foot stepping across the floor with no trajectory lifts clear before
 * it travels and sets down from above its new place: one lift key over its old
 * place and one over its new, each a stepping limb's rise (`CrawlData.LIFT`) up, so
 * its sole leaves and meets the floor vertically and never travels within the
 * floor band. Its heel leaves first, risen as far as keeps the ankle within a
 * weightless ankle's dorsiflexion, and comes down above where the set-down key
 * lays it, so the foot does not turn on the floor; a foot stepping to a named
 * floor place comes down over that place, its heel levelled beneath the raised
 * toe, and the set-down is solved from there. A swing that only rose over the
 * middle of the step carried the sole across the floor at lift-off and set-down
 * (the staged clinch's 1.3 m/s skates). Any other step keeps the single
 * mid-step lift. A body its kept supports seat on its seat, with no foot
 * bearing, turns toward the arriving stance's heading over the lift keys, by
 * each key's ratio of the step, as it swivels on its seat.
 * Parameter fixed: The plan's body, forms, solver and route.
 * Returns: The step's keys, by its limbs, places and clock.
 */
export function prepareSupportStep(
  fixed: ISupportStepFixed,
): (props: ISupportStepProps) => IStepResult {
  const { body, form, solve, heels, record, trajectory } = fixed;
  const headingLeft: ReturnType<typeof prepareSupportTrajectoryFootHeading> =
    prepareSupportTrajectoryFootHeading(body, "left");
  const headingRight: ReturnType<typeof prepareSupportTrajectoryFootHeading> =
    prepareSupportTrajectoryFootHeading(body, "right");
  const leftFoot: IFoot = footOf(body, "left");
  const rightFoot: IFoot = footOf(body, "right");
  const tilt: ReturnType<typeof prepareShankTilt> = prepareShankTilt(body);
  const bonesOf: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  return (props: ISupportStepProps): IStepResult => {
    const { kept, added, stance } = props;
    // The floor places so far, which the places of the key before and of the
    // arriving stance read.
    let laid: SupportFloorLaid = props.laid;
    let oldPlace: SupportContactPlace = props.old(laid);
    let place: SupportContactPlace = props.located(laid);
    const crossings: ICrossing[] = props.moved.map(
      (contact: ISupportContactPlaced): ICrossing => {
        const previous: ISupportContactPlaced = props.from(contact);
        const waypoints: readonly IAutoMovieVector3[] =
          trajectory?.via?.(previous, contact) ?? [];
        const old: IAutoMovieVector3 | null = oldPlace(previous);
        const onto: IAutoMovieVector3 | null = place(contact);
        const foot: IFoot | undefined =
          contact.part === "leftFoot"
            ? leftFoot
            : contact.part === "rightFoot"
              ? rightFoot
              : undefined;
        return {
          contact,
          previous,
          waypoints,
          old,
          onto,
          foot,
          swing: prepareSupportContactSwing(form, contact, CRAWL_LIFT),
          // A foot stepping across the floor with no trajectory clears it at
          // both ends, whether its new place is named on the floor (a crutch
          // walk's footfall) or left to the set-down's solve.
          cleared:
            waypoints.length === 0 &&
            foot !== undefined &&
            old !== null &&
            supportContactOnFloor(old) &&
            (onto === null || supportContactOnFloor(onto)),
        };
      },
    );
    const cleared: readonly ICrossing[] = crossings.filter(
      (crossing: ICrossing): boolean => crossing.cleared,
    );
    // When a foot climbs from the floor with both hands and the other knee
    // already bearing on the raised surface, keep that fitted support pose as
    // the starting preference. Rebuilding the previous stance's half-kneel can
    // move the knee away from its placed target before the swing is solved.
    const single: ICrossing | undefined =
      crossings.length === 1 ? crossings[0] : undefined;
    const raisedFromTripod: boolean =
      single?.foot !== undefined &&
      single.old !== null &&
      supportContactOnFloor(single.old) &&
      single.onto !== null &&
      !supportContactOnFloor(single.onto) &&
      kept.length === 3 &&
      kept.every(
        (contact: ISupportContactPlaced): boolean =>
          !supportContactOnFloor(oldPlace(contact)),
      ) &&
      kept.filter(({ part }): boolean => part.endsWith("Hand")).length === 2 &&
      kept.some(({ part }): boolean => part.endsWith("Knee"));
    const steps: number = Math.max(
      cleared.length > 0 ? 2 : 1,
      ...crossings.map(
        (crossing: ICrossing): number => crossing.waypoints.length,
      ),
    );
    const interval: number =
      steps === 1 ? props.move / 3 : (2 * props.move) / (3 * (steps + 1));
    const warnings: IAutoMovieMotionError[] = [];
    // A stepping foot's trajectory keeps the heading it leaves with (turned out
    // from the body's), read once from the key it leaves.
    const first: IAutoMovieMotionHumanPosture = props.before;
    const left: number = headingLeft(first);
    const right: number = headingRight(first);
    // A body the step's kept supports seat on its seat, and carry on no foot,
    // turns toward the arriving stance's heading over the lift keys, by each
    // key's ratio of the step: turning about its seat keeps its centre of mass
    // over the base that bears, which is all the held body below asks of a
    // single support. A car's trailing leg comes in as the pelvis swivels on the
    // seat (Komaris et al. 2020, International Biomechanics 7:9); held at the
    // leaving heading, a seated hip cannot carry the foot across a half-turned
    // pelvis onto its rest. A body on its hands and knees is not seated: its
    // base turns only by stepping.
    const seatedOn: boolean =
      kept.some(
        (contact: ISupportContactPlaced): boolean => contact.part === "seat",
      ) &&
      !kept.some(
        (contact: ISupportContactPlaced): boolean =>
          contact.part === "leftFoot" || contact.part === "rightFoot",
      );
    const swivel: number = seatedOn
      ? AutoMovieEngineMath.wrapDegrees(
          props.arriving(first, place).yaw - first.yaw,
        )
      : 0;
    function turned(
      posture: IAutoMovieMotionHumanPosture,
      l: number,
    ): IAutoMovieMotionHumanPosture {
      return swivel === 0
        ? posture
        : { ...posture, yaw: first.yaw + (swivel * (l + 1)) / (steps + 1) };
    }
    // A stance that names its shoulders' height holds both shoulder joints
    // there in the step's lift keys, the body hanging on its hands.
    const height: number | undefined = stance.shoulders;
    const shoulders: IAutoMovieMotionHumanBodyFitTypes.ITarget[] =
      height === undefined
        ? []
        : (["leftUpperArm", "rightUpperArm"] as const).map(
            (
              bone: AutoMovieHumanoidBone,
            ): IAutoMovieMotionHumanBodyFitTypes.ITarget => ({
              bone,
              goal: { x: 0, y: height, z: 0 },
              axes: ["y"],
            }),
          );
    const route: ReturnType<typeof prepareSupportTrajectorySwings> =
      prepareSupportTrajectorySwings(
        (foot: AutoMovieHumanSide): number => (foot === "left" ? left : right),
        crossings,
        steps,
        oldPlace,
        place,
      );
    const union: ISupportContactPlaced[] = [...kept, ...added];
    function setDown(
      from: IAutoMovieMotionHumanPosture,
    ): ReturnType<SupportKeySolve> {
      return solve(
        props.arriving(from, place),
        from,
        union,
        place,
        `bear${props.index}`,
        heels(union, place),
        false,
        stance.prefer !== undefined,
        undefined,
        props.time + interval * (steps + 1),
      );
    }
    // The set-down key, solved once the first lift is known, places each
    // cleared foot's new end that no place names.
    const unnamed: number = crossings.findIndex(
      (crossing: ICrossing): boolean =>
        crossing.cleared && crossing.onto === null,
    );
    const ends: ReturnType<typeof prepareSupportContactPoints> =
      prepareSupportContactPoints(
        body,
        cleared.map(
          ({ contact }: ICrossing): ISupportContactPoint => ({
            contact,
            at: null,
          }),
        ),
      );
    // A cleared foot's heel over its old place leaves first, as the forefoot
    // rocker lifts it: risen as far as keeps its ankle within a weightless
    // ankle's dorsiflexion over the shank the foot stood on.
    function heelLeaving(
      foot: IFoot,
      toe: IAutoMovieVector3,
      start: IAutoMovieMotionHumanPosture,
    ): IAutoMovieMotionHumanBodyFitTypes.ITarget {
      const bones: IAutoMovieResolvedBones = bonesOf(resolve(start).pose);
      const heel: IAutoMovieVector3 = foot.heel(bones[foot.heelIndex]!);
      const facing: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
        x: toe.x - heel.x,
        y: 0,
        z: toe.z - heel.z,
      });
      const lean: number = tilt(
        bones[foot.hipIndex]!.worldPosition,
        bones[foot.ankleIndex]!.worldPosition,
        facing,
      );
      const excess: number = Math.max(
        0,
        lean -
          (AutoMovieEngineAnkleDorsiflexion.unloaded -
            SUPPORT_STEP_DORSAL_MARGIN),
      );
      return heelTarget(
        foot,
        heel,
        CRAWL_LIFT +
          Math.hypot(toe.x - heel.x, toe.z - heel.z) *
            Math.sin(excess * AutoMovieEngineQuaternion.DEG2RAD),
      );
    }
    // Over its new place the heel is above where the set-down key lays it, so
    // the foot lowers onto its place without turning there.
    function heelArriving(
      foot: IFoot,
      landed: IAutoMovieMotionHumanPosture,
    ): IAutoMovieMotionHumanBodyFitTypes.ITarget {
      const bones: IAutoMovieResolvedBones = bonesOf(resolve(landed).pose);
      return heelTarget(foot, foot.heel(bones[foot.heelIndex]!), CRAWL_LIFT);
    }
    const keys: ISupportStepKey[] = [];
    let time: number = props.time;
    let landed: IAutoMovieMotionHumanPosture | undefined;
    let above: readonly IAutoMovieVector3[] = [];
    let start: IAutoMovieMotionHumanPosture = first;
    for (let l: number = 0; l < steps; l++) {
      const lift: string =
        l === 0 ? `lift${props.index}` : `lift${props.index}Via${l + 1}`;
      time += interval;
      // The lift shifts the body onto the supports it keeps. Until the
      // stepping limb sets down those supports alone bear, so each later
      // key of the swing prefers the body as the key before it bore and
      // only the stepping limb travels: in single support the centre of
      // mass stays over the base of support that bears (Winter 1995, Gait
      // Posture 3:193). Preferring a stance's own posture mid-swing swung
      // the trunk back toward the middle in the air (f-small's wall step,
      // 0.11 m of eye out and back within 0.1 s).
      const preferred: IAutoMovieMotionHumanPosture = turned(
        l === 0 && !raisedFromTripod ? props.leaving(start, oldPlace) : start,
        l,
      );
      if (l === 1 && unnamed !== -1) {
        const set: ReturnType<SupportKeySolve> = setDown(start);
        warnings.push(...(set.warnings ?? []));
        if (!set.success) return { ...set, ...(warnings.length === 0 ? {} : { warnings }) };
        landed = set.value;
        above = ends(set.value).map(up);
      }
      let n: number = 0;
      const swings: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [];
      for (let p: number = 0; p < crossings.length; ++p) {
        const { old, onto, foot, waypoints, ...crossing }: ICrossing =
          crossings[p]!;
        // Over each cleared foot's new end, in the order of `cleared`. A named
        // place is its own new end; the set-down is then solved from the lift
        // over it, which already stands nearest to it.
        const over: IAutoMovieVector3 | undefined =
          waypoints.length > 0
            ? waypoints[Math.min(l, waypoints.length - 1)]
            : !crossing.cleared
              ? undefined
              : l === 0
                ? up(old!)
                : onto !== null
                  ? up(onto)
                  : above[n];
        if (crossing.cleared) ++n;
        const top: IAutoMovieMotionHumanBodyFitTypes.ITarget | null =
          crossing.swing(old, onto, over);
        if (top === null) continue;
        swings.push(top);
        if (foot === undefined) continue;
        // Over a named place no set-down is solved yet to lay the heel
        // above, so it is levelled beneath the raised toe instead.
        const set: boolean =
          landed !== undefined && (l > 1 || unnamed <= p);
        // The toe joint's elevation alone leaves the ankle free to point the
        // heel into the floor; level the rigid hindfoot beneath the raised
        // toe.
        swings.push(
          crossing.cleared && l === 0
            ? heelLeaving(foot, old!, start)
            : crossing.cleared && set
              ? heelArriving(foot, landed!)
              : foot.level(top.goal),
        );
      }
      const fitted: ReturnType<SupportKeySolve> = solve(
        preferred,
        start,
        kept,
        oldPlace,
        lift,
        [...heels(kept, oldPlace), ...shoulders, ...swings],
        false,
        false,
        undefined,
        time,
      );
      warnings.push(...(fitted.warnings ?? []));
      if (!fitted.success) return { ...fitted, ...(warnings.length === 0 ? {} : { warnings }) };
      const posture: IAutoMovieMotionHumanPosture = fitted.value;
      keys.push({
        posture,
        time,
        name: lift,
        contacts: kept,
        located: props.old,
        legs: route(l),
      });
      start = posture;
      laid = record(laid, posture, kept);
      oldPlace = props.old(laid);
      place = props.located(laid);
    }
    time += interval;
    const fitted: ReturnType<SupportKeySolve> = landed === undefined
      ? setDown(start)
      : { success: true, value: landed };
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) return { ...fitted, ...(warnings.length === 0 ? {} : { warnings }) };
    const posture: IAutoMovieMotionHumanPosture = fitted.value;
    keys.push({
      posture,
      time,
      name: `bear${props.index}`,
      contacts: union,
      located: props.located,
      legs: route(steps),
    });
    const value: ISupportStepped = {
      keys,
      laid: record(laid, posture, union),
      time: time + props.move / 3,
    };
    return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
