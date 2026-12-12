import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedHold,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareRotation } from "../hand-placement/human-hand/prepareRotation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { portableHumanPropSphere } from "../prop-contact/portableHumanPropSphere";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";
import { measureCustodyJuggle } from "../prop-custody/measureCustodyJuggle";
import { SIDES } from "../reference-frames/SIDES";
import { UP } from "../reference-frames/UP";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";
import type { IHumanBeneathLimbKey } from "./IHumanBeneathLimbKey";
import type { IBall } from "./prepare-custody-juggle/IBall";
import type { IBeat } from "./prepare-custody-juggle/IBeat";
import type { IHand } from "./prepare-custody-juggle/IHand";
import { refuse } from "./prepare-custody-juggle/refuse";
import { prepareHumanBeneathLimbTrack } from "./prepareHumanBeneathLimbTrack";

/** Bind the periodic schedule to the balls, palms and ballistic releases. */
export function prepareCustodyJuggle<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IJuggle<Instant>,
  velocity: (origin: IAutoMovieVector3, aim: IAutoMovieVector3, seconds: number) => IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const lead: AutoMovieHumanSide = props.lead ?? "right";
  const measured: ReturnType<typeof measureCustodyJuggle> = measureCustodyJuggle(context, props, lead);
  if (!measured.success) return measured;
  const schedule: typeof measured.value = measured.value;
  const warnings: IAutoMovieMotionError[] = [...(measured.warnings ?? [])];
  function decline(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return warnings.length === 0
      ? failure
      : { ...failure, warnings: [...warnings, ...(failure.warnings ?? [])] };
  }
  if (props.props.length !== schedule.props || new Set(props.props).size !== schedule.props)
    return decline(refuse("props", props.props.length, `the pattern needs ${schedule.props} distinct props`, "stage that many props", context.offset));
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.end;
  if (start + schedule.duration > end)
    return decline(refuse("phases", end, "the last juggling event falls after the action ends", "lengthen the action through the last catch", context.offset + end));

  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body, ["leftHand", "rightHand"])(
    entry.pose,
  );
  const live = prepareHumanFramePoint({
    origin: entry.posture.root,
    yaw: entry.posture.yaw,
  });
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.prepareAxisAngle(UP)(entry.posture.yaw),
    { x: 0, y: 0, z: 1 },
  );
  const scale: number = body.measure.stature;
  const hands: Record<AutoMovieHumanSide, IHand> = {
    left: hand("left"),
    right: hand("right"),
  };
  const instants: readonly IBeat[] = schedule.beats.map((beat) => ({
    beat,
    release: start + beat.release,
    caught: beat.catch === undefined ? undefined : start + beat.catch,
  }));
  for (const { beat, release, caught } of instants) {
    if (release !== 0) key(hands[beat.from], release, hands[beat.from].release);
    if (caught !== undefined) key(hands[beat.to], caught, hands[beat.to].catch);
  }
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  type HandFrame = (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
  const tracks: IAutoMovieMotionHumanPreparedLimb[] = [];
  const left: ReturnType<typeof prepareHandRead> = prepareHandRead("left");
  const right: ReturnType<typeof prepareHandRead> = prepareHandRead("right");
  warnings.push(...(left.warnings ?? []), ...(right.warnings ?? []));
  if (!left.success || !right.success) return {
    success: false,
    value: null,
    errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
    warnings,
  };
  const displayed: Record<AutoMovieHumanSide, HandFrame> = { left: left.value, right: right.value };
  const balls: (IBall | undefined)[] = props.props.map(() => undefined);
  const events: IAutoMovieMotionEvent[] = [];
  const launches: IAutoMovieMotionPropLaunch[] = [];
  const contacts: IAutoMovieMotionHumanPreparedContact[] = [];
  const holds: IAutoMovieMotionHumanPreparedHold[] = [];
  const intervals: Record<AutoMovieHumanSide, [number, number][]> = {
    left: [],
    right: [],
  };

  for (const [index, { beat, release, caught }] of instants.entries()) {
    const from: IHand = hands[beat.from];
    const to: IHand = hands[beat.to];
    const known: IBall | undefined = balls[beat.prop];
    const opened: ReturnType<typeof initial> = known === undefined
      ? initial(beat.prop, beat.from)
      : { success: true, value: known };
    if (!opened.success) return decline(opened);
    warnings.push(...(opened.warnings ?? []));
    const ball: IBall = opened.value;
    balls[beat.prop] = ball;
    const air: number = beat.catch === undefined
      ? Math.sqrt(8 * beat.height / AutoMovieEngineGravity.STANDARD)
      : beat.catch - beat.release;
    const releaseFrame: ReturnType<HandFrame> = displayed[beat.from](release);
    if (!releaseFrame.success) return decline(releaseFrame);
    warnings.push(...(releaseFrame.warnings ?? []));
    const released: IAutoMovieRigidTransform = releaseFrame.value;
    const centre: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(released)(
        ball.centreFromWrist,
      );
    const catchFrame: ReturnType<HandFrame> = caught === undefined
      ? { success: true, value: { position: to.catch, rotation: to.rotation } }
      : displayed[beat.to](caught);
    if (!catchFrame.success) return decline(catchFrame);
    warnings.push(...(catchFrame.warnings ?? []));
    const receiving: IAutoMovieRigidTransform = catchFrame.value;
    const target: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(receiving)(
        AutoMovieEngineVector3.add(
          to.palm,
          AutoMovieEngineVector3.scale(to.normal, ball.sphere.radius),
        ),
      );
    const propOffset: IAutoMovieVector3 =
      AutoMovieEngineQuaternion.rotateVector(ball.rotation, ball.sphere.centre);
    const launch: IAutoMovieMotionPropLaunch = {
      prop: ball.name,
      time: release,
      point: AutoMovieEngineVector3.subtract(centre, propOffset),
      velocity: velocity(centre, target, air),
      rotation: ball.rotation,
      aim: { point: target, duration: air },
      sphere: ball.sphere,
      touching: [beat.from],
    };
    events.push({ name: `throw${index + 1}`, time: release });
    launches.push(launch);
    const heldSince: number = ball.released ? ball.heldSince : from.until;
    intervals[beat.from].push([heldSince, release]);
    from.until = release;
    if (release > heldSince)
      contacts.push(humanCustodyGrip(beat.from, ball.name, heldSince / end, release / end));
    ball.released = true;
    if (caught === undefined) {
      delete ball.caughtBy;
      continue;
    }
    events.push({ name: `catch${index + 1}`, time: caught });
    holds.push({
      prop: ball.name,
      side: beat.to,
      start: caught / end,
      caught: {
        launch,
        handContactStart: context.offset + Math.max(release, caught - schedule.beat / 4),
        matches(frame: IAutoMovieRigidTransform): boolean {
          const origin: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
            target,
            propOffset,
          );
          return AutoMovieEngineVector3.distance(frame.position, origin) <= AutoMovieEngineFilmTolerance.SITE;
        },
      },
    });
    ball.heldSince = caught;
    ball.caughtBy = beat.to;
    ball.centreFromWrist = AutoMovieEngineRigidTransform.prepareLocalPoint(receiving)(target);
  }

  // A finite run may leave some balls in hand. A cascade with more balls
  // than hands must declare enough terminal drops to close with one per hand.
  for (const ball of balls) {
    if (ball?.caughtBy === undefined) continue;
    const { caughtBy, heldSince, name } = ball;
    intervals[caughtBy].push([heldSince, end]);
    if (heldSince < end)
      contacts.push(humanCustodyGrip(caughtBy, name, heldSince / end, 1));
  }
  for (const side of SIDES) {
    const spans: readonly [number, number][] = intervals[side].sort(
      (a, b) => a[0] - b[0],
    );
    let vacant: number = 0;
    for (const [from, to] of spans) {
      if (from < vacant)
        return decline(refuse("drops", props.drops, `the ${side} hand is occupied at ${from} s`, "drop a terminal throw or change the pattern length", context.offset + from));
      vacant = to;
    }
  }

  const margin: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "reach.margin" });
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks,
    contacts,
    holds,
    launches,
    defaults: [margin.use],
    events: events.sort((a, b) => a.time - b.time),
    flights: launches.length,
  });
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };

  function prepareHandRead(
    side: AutoMovieHumanSide,
  ): IAutoMovieResult<HandFrame, IAutoMovieMotionError, null> {
    const wrist: ReturnType<typeof prepareHumanPostureLinkFrame> =
      prepareHumanPostureLinkFrame(body, `${side}Hand`);
    const keys: IHumanBeneathLimbKey[] = hands[side].keys;
    if (keys.length === 1) return {
      success: true,
      value: (t: number): ReturnType<HandFrame> => {
        const posed: ReturnType<typeof beneath> = beneath(t);
        return posed.success ? { ...posed, value: wrist(posed.value) } : posed;
      },
    };
    const fitted: ReturnType<ReturnType<typeof prepareHumanBeneathLimbTrack>> =
      prepareHumanBeneathLimbTrack(context, {
        limb: `${side}Arm`, start: 0, end, command: "Custody.juggle",
      })(keys.sort((a: IHumanBeneathLimbKey, b: IHumanBeneathLimbKey): number => a.time - b.time));
    if (!fitted.success) return fitted;
    tracks.push(fitted.value);
    const lay: ReturnType<typeof prepareLayPreparedLimb> =
      prepareLayPreparedLimb(body, fitted.value);
    return {
      ...fitted,
      value: (t: number): ReturnType<HandFrame> => {
        const posed: ReturnType<typeof beneath> = beneath(t);
        return posed.success ? { ...posed, value: wrist(lay(t, [], posed.value)) } : posed;
      },
    };
  }

  function hand(side: AutoMovieHumanSide): IHand {
    const bone = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
    const { point: palm, normal } = humanHandPrepareOffset(body, side, "palm")();
    const rotation: IAutoMovieQuaternion = prepareRotation(side)({
      fingers: forward,
      palm: UP,
    });
    const offset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      palm,
    );
    // Stock juggle's provisional shoulder-width slots and 20% inward/outward
    // split (exercise/internal/juggle.ts). Both palms work at one height.
    const x: number = (side === "left" ? 1 : -1) * 0.11 * scale;
    const place = (out: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.subtract(
        live({ x: x * out, y: 0.58 * scale, z: 0.22 * scale }),
        offset,
      );
    return {
      wrist: { position: bone.worldPosition, rotation: bone.worldRotation },
      palm,
      normal,
      rotation,
      release: place(0.8),
      catch: place(1.2),
      bend: live({ x: x * 2, y: 0.48 * scale, z: 0.08 * scale }),
      keys: [
        {
          type: "stop",
          time: 0,
          point: bone.worldPosition,
          rotation: bone.worldRotation,
        },
      ],
      until: 0,
    };
  }

  function key(hand: IHand, time: number, point: IAutoMovieVector3): void {
    hand.keys.push({
      type: "stop",
      time,
      point,
      rotation: hand.rotation,
      bend: hand.bend,
    });
  }

  function initial(
    index: number,
    side: AutoMovieHumanSide,
  ): IAutoMovieResult<IBall, IAutoMovieMotionError, null> {
    const name: string = props.props[index]!;
    const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, name);
    if (!binding.success) return binding;
    const reader: IAutoMovieMotionHumanPropReader = binding.value;
    const holder = reader.holderAt?.(entry.time);
    const sphere = portableHumanPropSphere(reader.prop);
    if (sphere === undefined || (
      entry.holds[side] !== name &&
      (holder?.subject !== context.subject || holder.side !== side)
    ))
      return refuseHumanMotion({
        kind: "affordance", axis: `props[${index}]`, value: name,
        reason: `${name} must be a portable sphere staged in the ${side} hand`,
        fix: "give the throwing hand a sphere for this first-release slot",
      }, entry.time);
    const frame: IAutoMovieRigidTransform = reader.frame(entry.time);
    return { success: true, value: {
      name,
      rotation: frame.rotation,
      sphere: { radius: sphere.radius, centre: sphere.transform.position },
      centreFromWrist: AutoMovieEngineRigidTransform.prepareLocalPoint(hands[side].wrist)(
        AutoMovieEngineRigidTransform.preparePoint(frame)(
          sphere.transform.position,
        ),
      ),
      heldSince: 0,
      released: false,
    } };
  }
}
