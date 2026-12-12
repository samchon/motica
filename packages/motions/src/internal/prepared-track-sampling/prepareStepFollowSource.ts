import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { walkClear } from "../locomotion/walkClear";
import { retimeHumanPart } from "../prepared-motion-travel/retimeHumanPart";
import { admitStepGround } from "../prepared-tracks/prepare-step-footwork/admitStepGround";
import type { IFollowSource } from "../secondary-follow/IFollowSource";
import type { IFollowWindow } from "../secondary-follow/IFollowWindow";
import type { IPreparedStepFollow } from "../secondary-follow/IPreparedStepFollow";
import { WALK_FOOT_EVENT } from "../walk-step-schedule/WALK_FOOT_EVENT";
import { prepareReadPreparedRotation } from "./prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "./prepareReadPreparedVector";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Certify source tracks without depending on how the source was selected. */
export function prepareStepFollowSource(
  context: IAutoMovieMotionHumanActionContext,
  props: Omit<IFollowWindow, "partner" | "anchor"> & { anchor: string },
  placed: IFollowSource,
  subject: string,
  body: () => IAutoMovieMotionHumanBody,
): IAutoMovieResult<IPreparedStepFollow, IAutoMovieMotionError, null> {
  const { anchor } = props;
  const filmStart: number = context.offset + props.start;
  const filmEnd: number = props.end === undefined
    ? placed.end
    : context.offset + props.end;
  const start: number = props.start + props.delay;
  const end: number = (props.end ?? filmEnd - context.offset) + props.delay;
  const span: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("end", end, {
    kind: "range", minimum: start, maximum: null, unit: "s", open: "minimum",
  });
  if (!span.success) return span;
  if (placed.subject !== subject || filmStart < placed.entryTime || filmEnd > placed.end)
    return refuseHumanMotion({
      kind: "participant",
      axis: "anchor",
      value: anchor,
      reason: `${anchor} places ${placed.subject} from ${placed.entryTime} to ${placed.end} film s, and ${subject} is needed from ${filmStart} to ${filmEnd} film s`,
      fix: "name the partner's earlier action that plays throughout the following window",
    });
  const grounded: ReturnType<typeof admitStepGround> = admitStepGround(context);
  if (!grounded.success) return grounded;
  const { motion }: IFollowSource = placed;
  const active: readonly IAutoMovieMotionHumanPreparedTrack[] =
    motion.tracks.filter(({ start, end }): boolean =>
      placed.offset + start < filmEnd && placed.offset + end > filmStart,
    );
  const root = active.filter((track) => track.type === "root").at(-1);
  const feet: readonly IAutoMovieMotionHumanPreparedContact[] =
    motion.contacts.filter(({ part, start, end }): boolean =>
      (part === "leftFoot" || part === "rightFoot") &&
      placed.offset + start * motion.end <= filmEnd &&
      placed.offset + end * motion.end > filmStart,
    );
  function refuse(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "base",
      axis: "anchor",
      value: anchor,
      reason: `${anchor} cannot carry ${context.subject}'s following stance: ${reason}`,
      fix: "use fixed ground support or a complete native straight walk with a matching entry",
    });
  }
  if (
    root?.type !== "root" || placed.offset + root.start > filmStart ||
    placed.offset + root.end < filmEnd ||
    root.blend === "add" || root.input !== undefined ||
    root.mask !== undefined || root.weight !== undefined || motion.physical || motion.overlay ||
    context.carrier !== undefined || motion.limits.length > 0 ||
    active.some((track): boolean =>
      track.type === "posture" || track.type === "goals" ||
      (track.type === "aim" && track.chain.some(({ bone }): boolean =>
        ["trunk", "leftLeg", "rightLeg"].includes(motionHumanChannel(bone)),
      )) ||
      (track.type === "level" && ["trunk", "leftLeg", "rightLeg"].includes(motionHumanChannel(track.bone))) ||
      (track.type === "joint" && motionHumanChannel(track.bone) === "trunk" &&
        (track.angles.times.length !== 1 || track.blend !== "replace" ||
          track.weight !== undefined || track.mask !== undefined ||
          placed.offset + track.start > filmStart || placed.offset + track.end < filmEnd)),
    )
  )
    return refuse("the root and bearing channels are not a fixed world-space schedule");
  if (feet.some(({ support, kind, material, inHand }): boolean =>
    support.kind !== "ground" || (support.height ?? 0) !== 0 ||
    kind !== "plant" || material !== undefined || inHand !== undefined,
  ))
    return refuse("the foot plants are not on the level world floor");
  const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
  for (const side of sides) {
    const support = AutoMovieMotionHumanEntry.support(context, `${side}Foot`);
    if (support?.support.kind !== "ground" || (support.support.height ?? 0) !== 0)
      return refuse("the follower needs two plants on the level world floor");
  }
  const legs = active.filter(
    (track) => track.type === "limb" && (track.limb === "leftLeg" || track.limb === "rightLeg"),
  );
  if (root.position.times.length === 1 && root.rotation.times.length === 1) {
    if (props.end === undefined && filmEnd < context.offset + props.holdEnd)
      return refuse("the stationary action does not cover the linked hold");
    if (legs.length !== 0 || active.some((track): boolean =>
      track.type === "joint" && motionHumanChannel(track.bone).endsWith("Leg") &&
      (track.angles.times.length !== 1 || track.weight !== undefined || track.mask !== undefined),
    ) || sides.some((side): boolean => !feet.some((contact): boolean =>
      contact.part === `${side}Foot` &&
      placed.offset + contact.start * motion.end <= filmStart &&
      placed.offset + contact.end * motion.end >= filmEnd,
    )))
      return refuse("the stationary root does not have two fixed foot plants for the window");
    return { success: true, value: { events: [], place: (): ReturnType<IPreparedStepFollow["place"]> => ({ success: true, value: prepareHumanPart({}) }) } };
  }
  function refuseWindow(lastPlant: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: props.holdEnd,
      feasible: { kind: "range", minimum: lastPlant, maximum: null, unit: "s" },
      reason: `the delayed follow ends at ${lastPlant} action s`,
      fix: "keep the contact through the final delayed foot plant",
    });
  }
  if (props.source === undefined && end > props.holdEnd) return refuseWindow(end);
  if (placed.offset + root.start !== filmStart ||
      placed.offset + motion.end !== filmEnd ||
      motion.ends?.kind !== "standing" || body() !== context.body)
    return refuse("walking needs the same prepared body and the complete uncut gait");

  const swings: readonly IAutoMovieMotionEvent[] = motion.events
    .filter(({ name, time }): boolean => WALK_FOOT_EVENT.test(name) &&
      time >= root.start && time <= motion.end)
    .sort((a, b): number => a.time - b.time);
  if (swings.length < 4 || swings.length % 2 !== 0 || swings[0]!.time !== root.start)
    return refuse("a complete sequence of walking toe-offs and heel strikes is required");
  if (props.source !== undefined) {
    const lastPlant: number = placed.offset + swings.at(-1)!.time + props.delay - context.offset;
    if (lastPlant > props.holdEnd) return refuseWindow(lastPlant);
  }

  const readRoot = prepareReadPreparedVector(root.position);
  const first: IAutoMovieVector3 = readRoot(root.start);
  const last: IAutoMovieVector3 = readRoot(motion.end);
  const heading: IAutoMovieQuaternion = humanPostureHeading(
    context.entry.posture,
  );
  const forward: IAutoMovieVector3 = AutoMovieEngineVector3.fromHeading(
    context.entry.posture.yaw,
  );
  const { REFINEMENT, REFINEMENT_ANGLE } = AutoMovieEngineFilmTolerance;
  const angle: number = REFINEMENT_ANGLE * AutoMovieEngineQuaternion.DEG2RAD;
  const readRotation = prepareReadPreparedRotation(root.rotation);
  if (root.rotation.coefficients.some((value): boolean => value !== 0) ||
      root.rotation.times.some((time): boolean =>
        AutoMovieEngineQuaternion.angle(heading, readRotation(time)) > angle,
      ))
    return refuse("the walk changes heading or differs from the follower's entry heading");
  let progress: number = 0;
  for (let i: number = 0; i < swings.length; i += 2) {
    const lift: IAutoMovieMotionEvent = swings[i]!;
    const land: IAutoMovieMotionEvent = swings[i + 1]!;
    if (!lift.name.includes("ToeOff") || land.name.replace(/(?:Heel|Forefoot)Strike/, "ToeOff") !== lift.name ||
        lift.time >= land.time || (i > 0 && swings[i - 2]!.name.startsWith(lift.name.slice(0, lift.name.indexOf("ToeOff")))))
      return refuse("the foot events do not alternate through a complete walking step");
    const displaced: IAutoMovieVector3 = AutoMovieEngineVector3.horizontal(
      AutoMovieEngineVector3.subtract(readRoot(land.time), first),
    );
    const along: number = AutoMovieEngineVector3.dot(forward, displaced);
    if (along < progress - REFINEMENT ||
        AutoMovieEngineVector3.length(AutoMovieEngineVector3.cross(forward, displaced)) > REFINEMENT)
      return refuse("the heel strikes do not advance on a straight path");
    progress = along;
  }
  if (progress <= REFINEMENT || root.position.times.at(-1)! > swings.at(-1)!.time)
    return refuse("the root does not settle at the last heel strike");
  const across: IAutoMovieVector3 = { x: forward.z, y: 0, z: -forward.x };
  const stance: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    context.entry.feet.left.ankle,
    context.entry.feet.right.ankle,
  );
  const halfStance: number = Math.abs(AutoMovieEngineVector3.dot(across, stance)) / 2;
  const { times, degree, coefficients } = root.position;
  const powers: number = degree + 1;
  const centre: number = AutoMovieEngineVector3.dot(across, first);
  // The triangle inequality in unit segment time bounds the entire sway.
  for (let i: number = 0; i + 1 < times.length; ++i) {
    const x: number = i * 3 * powers;
    const z: number = x + 2 * powers;
    const span: number = times[i + 1]! - times[i]!;
    let lateral: number = Math.abs(
      across.x * coefficients[x]! + across.z * coefficients[z]! - centre,
    );
    for (let p: number = 1; p <= degree; ++p)
      lateral += Math.abs(
        across.x * coefficients[x + p]! + across.z * coefficients[z + p]!,
      ) * span ** p;
    if (lateral > halfStance + REFINEMENT)
      return refuse("the root leaves its straight walking corridor between heel strikes");
  }
  const shift: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    context.entry.posture.root,
    first,
  );
  if (Math.abs(shift.y) > REFINEMENT)
    return refuse("the entry root height differs from the walk's opening root height");

  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [root];
  if (legs.length !== sides.length)
    return refuse("the walk needs one native world-space track for each leg");
  for (const side of sides) {
    const leg = legs.find(
      (track) => track.type === "limb" && track.limb === `${side}Leg`,
    );
    const toe = active.filter((track) => track.type === "joint" && track.bone === `${side}Toes`).at(
      -1,
    );
    if (leg?.type !== "limb" || leg.on !== undefined || leg.input !== undefined ||
        leg.inputFollow !== undefined || leg.weight !== undefined || leg.mask !== undefined ||
        leg.start !== root.start || leg.end !== motion.end ||
        toe?.type !== "joint" || toe.blend === "add" || toe.start !== root.start ||
        toe.end !== motion.end || toe.weight !== undefined || toe.mask !== undefined ||
        !feet.some(({ part, end }): boolean => part === `${side}Foot` && end === 1))
      return refuse(`the ${side} foot lacks a full native gait track and final plant`);
    if (active.slice(active.indexOf(leg) + 1).some((track): boolean =>
      track.type === "joint" && track !== toe && motionHumanChannel(track.bone) === leg.limb,
    ))
      return refuse(`another joint track overwrites the ${side} leg`);
    const entered = context.entry.feet[side];
    const ankle: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      prepareReadPreparedVector(leg.position)(root.start),
      shift,
    );
    if (AutoMovieEngineVector3.distance(entered.ankle, ankle) > REFINEMENT ||
        AutoMovieEngineQuaternion.angle(entered.rotation, prepareReadPreparedRotation(leg.rotation)(root.start)) > angle)
      return refuse(`the ${side} foot does not enter on the corresponding footprint`);
    tracks.push(leg, toe);
  }
  const clear: ReturnType<typeof walkClear> = walkClear({
    ...context,
    params: { to: AutoMovieEngineVector3.add(last, shift) },
  });
  if (!clear.success) return clear;

  const rootStart: number = root.start;
  return { success: true, value: { events: swings, place } };

  function place(): ReturnType<IPreparedStepFollow["place"]> {
    const moved: ReturnType<typeof retimeHumanPart> = retimeHumanPart(
      prepareHumanPart({
        tracks,
        events: swings,
        contacts: feet,
        ends: { kind: "standing" },
      }),
      {
        offset: start - rootStart,
        scale: 1,
        sourceEnd: motion.end,
        targetEnd: props.actionEnd,
      },
    );
    if (!moved.success) return moved;
    const placedPart: IAutoMovieMotionHumanPreparedPart = moved.value;
    const delta: readonly number[] = [shift.x, shift.y, shift.z];
    const value: IAutoMovieMotionHumanPreparedPart = {
      ...placedPart,
      tracks: placedPart.tracks.map((track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack => {
        if (track.type !== "root" && track.type !== "limb") return { ...track, start, end: props.actionEnd };
        const powers: number = track.position.degree + 1;
        // A constant translation changes the constant coefficient of each axis.
        return {
          ...track,
          start,
          end: props.actionEnd,
          position: {
            ...track.position,
            coefficients: track.position.coefficients.map((value: number, i: number): number =>
              i % powers === 0 ? value + delta[(i / powers) % 3]! : value,
            ),
          },
        };
      }),
      contacts: placedPart.contacts.map((contact: IAutoMovieMotionHumanPreparedContact, i: number): IAutoMovieMotionHumanPreparedContact => ({
        ...contact,
        start: Math.max(start / props.actionEnd, contact.start),
        end: feet[i]!.end === 1 ? 1 : contact.end,
      })),
    };
    return { ...moved, value };
  }
}
