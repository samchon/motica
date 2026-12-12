import type { IHumanFootworkPrefix } from "./IHumanFootworkPrefix";
import {
  AutoMovieEngineAnkleDorsiflexion,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionEvent,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanPathError } from "../action-preparation/prepareHumanPathError";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareSolveHumanPostureReach } from "../body-kinematics/prepareSolveHumanPostureReach";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HUMAN_FOOT_RELAX_PASSES } from "../foot-support/HUMAN_FOOT_RELAX_PASSES";
import { HUMAN_FOOT_SOCKETS } from "../foot-support/HUMAN_FOOT_SOCKETS";
import { humanFootHeading } from "../foot-support/humanFootHeading";
import { humanFootHeadingPitch } from "../foot-support/humanFootHeadingPitch";
import { humanFootRoll } from "../foot-support/humanFootRoll";
import { prepareHumanFootLowest } from "../foot-support/prepareHumanFootLowest";
import { prepareHumanFootRotation } from "../foot-support/prepareHumanFootRotation";
import { prepareHumanFootSwing } from "../foot-support/prepareHumanFootSwing";
import { preparePelvisReachHeight } from "../foot-support/preparePelvisReachHeight";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareHumanLegArc } from "../limb-chain-placement/prepareHumanLegArc";
import { PREPARE_WALK_REACH_SWING_EASE } from "../locomotion/PREPARE_WALK_REACH_SWING_EASE";
import { WALK_LEG_ANKLE } from "../locomotion/WALK_LEG_ANKLE";
import { WALK_REACH_FADE } from "../locomotion/WALK_REACH_FADE";
import { WALK_REACH_SHORT_KNEE } from "../locomotion/WALK_REACH_SHORT_KNEE";
import { prepareWalkLegLean } from "../locomotion/prepareWalkLegLean";
import { prepareWalkReachShort } from "../locomotion/prepareWalkReachShort";
import {
  prepareLiveHumanLegGoal as prepareHumanLegGoal,
} from "../pool-transitions/prepareLiveHumanLegGoal";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { SIDES } from "../reference-frames/SIDES";
import {
  prepareExternalHumanFrame,
} from "../reference-frames/prepareExternalHumanFrame";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { placeHumanKeys } from "./placeHumanKeys";
import { prepareHumanKeyReader } from "./prepareHumanKeyReader";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanRootTrack } from "./prepareHumanRootTrack";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare authored footfalls and the pelvis that carries their leg tracks.
 *
 * Use DanceFootwork's sole rise and minimum-jerk travel (Flash and Hogan
 * 1985). Fit each swing's reach, clearance and unloaded pitch against the
 * prepared pelvis before fitting its knee poles (ozz-animation 744eb9d,
 * include/ozz/animation/runtime/ik_two_bone_job.h).
 * Hold each landing in its support frame until the foot leaves.
 */
export function prepareHumanFootwork<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IFootwork<Instant>,
  entered: IAutoMovieMotionHumanPreparedPart,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IHumanFootworkPrefix | null> {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const { phases, on }: IAutoMovieMotionHumanBase.IFootwork<Instant> = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  const total: number = phases.end;
  if (start < 0 || end <= start || total < end)
    return parameter("end", end, "the footwork window must open before it ends within the action", "put the footwork's start and end in order within the phases");
  if (!entry.feet.left.planted || !entry.feet.right.planted)
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: entry.base.kind,
      reason: "footwork needs both feet on their entry supports",
      fix: "plant both feet before opening the footwork",
    }, context.offset + start, entry.posture.root);

  function enteredTracks(through: number): IAutoMovieMotionHumanPreparedTrack[] {
    return entered.tracks.map((track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack =>
      through >= track.end ? track : { ...track, end: through },
    );
  }
  const entryAt: IHumanFootworkPrefix | null = start === 0 ? null : { ...entered, tracks: enteredTracks(start), end: start };
  const footfalls: ReturnType<typeof resolveSteps<Instant>> = resolveSteps(props, start, end);
  if (!footfalls.success) return { ...footfalls, value: entryAt };
  const steps: readonly IStep[] = footfalls.value;
  const sinking: ReturnType<typeof resolveSink<Instant>> = resolveSink(props, start, end);
  if (!sinking.success) return { ...sinking, value: entryAt };
  const sink: readonly AutoMovieEngineMotionKeyCurve.IKey[] = sinking.value;
  const depthReader: ReturnType<typeof prepareHumanKeyReader> =
    prepareHumanKeyReader({ type: "scalar", keys: sink }, context);
  if (!depthReader.success) return { ...depthReader, value: entryAt };
  const depthAt: (t: number) => readonly number[] = depthReader.value;
  // A signed share of the way from the feet's centre to the right ankle
  // (positive) or the left (negative), keyed and eased like the sink.
  const shifting: ReturnType<typeof resolveWeight<Instant>> = resolveWeight(props, start, end);
  if (!shifting.success) return withContactWarnings({ ...shifting, value: entryAt }, depthReader);
  const weight: readonly AutoMovieEngineMotionKeyCurve.IKey[] = shifting.value;
  const shareReader: ReturnType<typeof prepareHumanKeyReader> =
    prepareHumanKeyReader({ type: "scalar", keys: weight }, context);
  if (!shareReader.success) return withContactWarnings({ ...shareReader, value: entryAt }, depthReader);
  const shareAt: (t: number) => readonly number[] = shareReader.value;
  const times: readonly number[] = [...new Set([
    start, end,
    ...sink.map((key: AutoMovieEngineMotionKeyCurve.IKey): number => key.time),
    ...weight.map((key: AutoMovieEngineMotionKeyCurve.IKey): number => key.time),
    ...steps.flatMap((step: IStep): number[] =>
      step.slide ? [step.start, step.end] : [step.start, step.middle, step.end],
    ),
  ])].sort((a: number, b: number): number => a - b);
  const support: IAutoMovieMotionFrameTarget | undefined =
    on === undefined ? undefined : { type: "root", entity: on };
  const frame: ReturnType<typeof prepareExternalHumanFrame> | undefined =
    support === undefined
      ? undefined
      : prepareExternalHumanFrame(context, support);
  const frames: Map<number, IAutoMovieRigidTransform> = new Map();
  const warnings: IAutoMovieMotionError[] = [...(depthReader.warnings ?? []), ...(shareReader.warnings ?? [])];
  for (const time of times) {
    const sampled: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = frame === undefined
      ? { success: true, value: WORLD }
      : frame.at(time);
    if (!sampled.success) return withContactWarnings({ ...sampled, value: entryAt }, { warnings });
    warnings.push(...(sampled.warnings ?? []));
    frames.set(time, sampled.value);
  }
  const opening: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(frames.get(start)!);
  const root: IAutoMovieRigidTransform = opening({
    position: entry.posture.root,
    rotation: humanPostureHeading(entry.posture),
  });
  const yaw: number = humanFootHeading(root.rotation);
  const standing: Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement> = {
    left: inFrame(opening, entry.feet.left),
    right: inFrame(opening, entry.feet.right),
  };
  const swings: boolean = steps.some((step: IStep): boolean => !step.slide);
  const lift: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.lift === undefined && swings
      ? AutoMovieMotionHumanDefaults.number(context, { key: "step.clearance" })
      : undefined;
  const clearance: number = props.lift ?? lift?.value ?? 0;
  if (clearance < 0 || (clearance === 0 && swings))
    return { ...parameter("lift", clearance, "a swing needs positive sole clearance", "give the swing positive clearance or author a slide"), value: entryAt };

  const left: ReturnType<typeof prepareFoot> = prepareFoot("left");
  if (!left.success) return withContactWarnings({ ...left, value: entryAt }, { warnings });
  const right: ReturnType<typeof prepareFoot> = prepareFoot("right");
  if (!right.success) return withContactWarnings({ ...right, value: entryAt }, { warnings });
  const feet: Record<AutoMovieHumanSide, IFoot> = { left: left.value, right: right.value };
  const hips: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    root.rotation,
    body.rest[AutoMovieEngineBoneIndex.hips]!,
  );
  const standingHips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    root.position,
    hips,
  );
  const centre: IAutoMovieVector3 = feetCentre(standing.left, standing.right);
  const reach: ReturnType<typeof preparePelvisReachHeight> = preparePelvisReachHeight(
    body,
  );
  const hipJoints: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const hipOffsets: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    hipJoints(WORLD.position, root.rotation, entry.posture.joints.hips);
  const length: number = body.measure.thigh + body.measure.shank;
  const limit: number = AutoMovieEngineAnkleDorsiflexion.unloaded;
  const landingLean: ReturnType<typeof prepareWalkLegLean> = prepareWalkLegLean(
    body,
  );
  const shortening: ReturnType<typeof prepareWalkReachShort> = prepareWalkReachShort(
    body,
  );
  const boundaries: Map<number, ISwingBoundary[]> = new Map();
  for (const side of SIDES)
    for (const move of feet[side].moves) {
      if (move.slide) continue;
      registerSwingBoundary(move, move.start, move.from);
      registerSwingBoundary(move, move.end, move.to);
    }
  const window: IWindow = {
    start,
    end: total,
    ...(support === undefined ? {} : { input: INPUT }),
  };
  const errors: IAutoMovieMotionError[] = [];
  const position: AutoMovieEngineMotionKeyCurve.IVectorKey[] = [];
  for (const [index, time] of times.entries()) {
    const key: ReturnType<typeof rootKey> = rootKey(time, index);
    if (!key.success) {
      if (position.length < 2)
        return withContactWarnings({ ...key, value: entryAt }, { warnings });
      errors.push(...key.errors);
      const last: AutoMovieEngineMotionKeyCurve.IVectorKey = position[position.length - 1]!;
      window.end = last.time;
      position[position.length - 1] = { type: "stop", time: last.time, value: last.value };
      break;
    }
    position.push(key.value);
  }
  const rootTrack: ReturnType<typeof prepareHumanRootTrack> = prepareHumanRootTrack(
    {
      ...window,
      position,
      rotation: [{ type: "stop", time: start, value: root.rotation }],
    },
  );
  const rootAt: (time: number) => IAutoMovieVector3 =
    prepareReadPreparedVector(rootTrack.position);
  const stance: IAutoMovieMotionHumanPreparedContact["support"] =
    on === undefined ? { kind: "ground" } : { kind: "prop", subject: on };
  const legs: IAutoMovieMotionHumanPreparedLimb[] = [];
  let through: number = window.end;
  for (const side of SIDES) {
    const leg: ReturnType<typeof prepareLeg> = prepareLeg(side);
    if (!leg.success) errors.push(...leg.errors);
    warnings.push(...(leg.warnings ?? []));
    through = Math.min(through, leg.value?.end ?? start);
    if (leg.value !== null) legs.push(leg.value);
  }
  const notices: Pick<ReturnType<typeof prepareLeg>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (errors.length > 0 && through <= start) return { success: false, value: entryAt, errors, ...notices };
  const { ends: _ends, ...openingPart }: IAutoMovieMotionHumanPreparedPart = entered;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    ...openingPart,
    tracks: [...enteredTracks(through), { ...rootTrack, end: through }, ...legs.map((leg: IAutoMovieMotionHumanPreparedLimb): IAutoMovieMotionHumanPreparedLimb => ({ ...leg, end: through }))],
    inputs: support === undefined ? entered.inputs : [...entered.inputs, { name: INPUT, target: support }],
    contacts: [
      ...entered.contacts.flatMap((contact: IAutoMovieMotionHumanPreparedContact): IAutoMovieMotionHumanPreparedContact[] =>
        contact.part !== "leftFoot" && contact.part !== "rightFoot" ? [contact]
          : start === 0 ? [] : [{ ...contact, end: start / through }],
      ),
      ...SIDES.flatMap((side: AutoMovieHumanSide): IAutoMovieMotionHumanPreparedContact[] => contactWindows(feet[side].moves, side, start, through, stance)),
    ],
    events: steps.filter((step: IStep): boolean => step.end <= through).map((step: IStep): IAutoMovieMotionEvent => ({ name: `footfall${step.index + 1}`, time: step.end })),
    defaults: lift === undefined ? entered.defaults : [...entered.defaults, lift.use],
    ...(errors.length === 0 ? { ends: entry.base } : {}),
  });
  return errors.length === 0 ? { success: true, value, ...notices } : { success: false, errors, value: { ...value, end: through }, ...notices };

  function atEntry(side: AutoMovieHumanSide, placement: IAutoMovieMotionHumanFoot.IPlacement): boolean {
    return AutoMovieEngineVector3.distance(placement.ankle, standing[side].ankle) <= AutoMovieEngineFilmTolerance.RIGID;
  }

  function rootKey(time: number, index: number): IAutoMovieResult<AutoMovieEngineMotionKeyCurve.IVectorKey, IAutoMovieMotionError, null> {
    const left: IAutoMovieMotionHumanFoot.IPlacement = feet.left.at(time);
    const right: IAutoMovieMotionHumanFoot.IPlacement = feet.right.at(time);
    const resting: IAutoMovieVector3 = feetCentre(left, right);
    const share: number = shareAt(time)[0]!;
    const requested: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      standingHips,
      AutoMovieEngineVector3.subtract(resting, centre),
    );
    requested.x += (share * (right.ankle.x - left.ankle.x)) / 2;
    requested.z += (share * (right.ankle.z - left.ankle.z)) / 2;
    const depth: number = depthAt(time)[0]!;
    requested.y -= depth;
    // The entry posture stands at `standingHips` over the entry placements,
    // so while both feet still rest there and the hips stay centred, that
    // height less the sink is within reach and needs no near-straight cap.
    const height: number = time === start
      ? standingHips.y
      : share === 0 && atEntry("left", left) && atEntry("right", right)
        ? requested.y
        : reach(requested, yaw, {
            left: left.ankle,
            right: right.ankle,
          });
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      { ...requested, y: height },
      hips,
    );
    const unreachable: ReturnType<typeof admitReach> = admitReach("left", time, point, left.ankle) ?? admitReach("right", time, point, right.ankle);
    if (unreachable !== undefined) return unreachable;
    const boundariesAtTime: readonly ISwingBoundary[] | undefined = boundaries.get(
      time,
    );
    const fitted: ReturnType<typeof fitContactHeight> =
      boundariesAtTime === undefined
        ? { success: true as const, value: point.y }
        : fitContactHeight(point, left, right, boundariesAtTime, depth, time);
    if (!fitted.success) return fitted;
    return { success: true, value: {
      type: index === 0 || index === times.length - 1 ? "stop" : "pass",
      time,
      value: { ...point, y: fitted.value },
    } };
  }

  function registerSwingBoundary(move: IMove, time: number, foot: IAutoMovieMotionHumanFoot.IPlacement): void {
    if (time === start) return;
    const { heading, pitch }: ReturnType<typeof humanFootHeadingPitch> =
      humanFootHeadingPitch(foot.rotation);
    const offset: IAutoMovieVector3 = hipOffsets[move.side];
    const lean: ReturnType<typeof landingLean> = landingLean(heading);
    const boundary: ISwingBoundary = {
      step: move.index,
      dorsiflexion: (point: IAutoMovieVector3): number =>
        pitch + lean(AutoMovieEngineVector3.add(point, offset), foot.ankle),
    };
    const previous: ISwingBoundary[] | undefined = boundaries.get(time);
    if (previous === undefined) boundaries.set(time, [boundary]);
    else previous.push(boundary);
  }

  // The swing must reach the exact footfall from within the unloaded range.
  // Use the vertical room beneath the walking knee's minimum flexion. Each
  // planted ankle bounds the same pelvis height.
  function fitContactHeight(
    point: IAutoMovieVector3,
    left: IAutoMovieMotionHumanFoot.IPlacement,
    right: IAutoMovieMotionHumanFoot.IPlacement,
    edges: readonly ISwingBoundary[],
    depth: number,
    time: number,
  ): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const inside: number = limit - WALK_LEG_ANKLE;
    function dorsal(y: number): number {
      const at: IAutoMovieVector3 = { ...point, y };
      return Math.max(
        ...edges.map((key: ISwingBoundary): number => key.dorsiflexion(at)),
      );
    }
    if (dorsal(point.y) <= inside) return { success: true, value: point.y };
    const drop: number = Math.max(
      shortening(AutoMovieEngineVector3.add(point, hipOffsets.left), left.ankle),
      shortening(
        AutoMovieEngineVector3.add(point, hipOffsets.right),
        right.ankle,
      ),
    );
    const highest: number = depth > 0 ? point.y : point.y - Math.min(0, drop);
    const least: number = dorsal(highest);
    if (least > limit) {
      const at: IAutoMovieVector3 = { ...point, y: highest };
      const failed: ISwingBoundary = edges.reduce(
        (worst: ISwingBoundary, key: ISwingBoundary): ISwingBoundary =>
          key.dorsiflexion(at) > worst.dorsiflexion(at) ? key : worst,
      );
      return refuseHumanMotion({
        kind: "reach",
        axis: `steps[${failed.step}].target`,
        value: least,
        feasible: { kind: "range", minimum: 0, maximum: limit, unit: "deg" },
        reason: `the swing boundary needs ${least.toFixed(1)} degrees of unloaded ankle flexion at ${time} s with the other foot in place`,
        fix: "reduce the slope or sink, or bring the footfalls nearer",
      }, context.offset + time, AutoMovieEngineRigidTransform.preparePoint(frames.get(time)!)(at));
    }
    const value: number = least >= inside
      ? highest
      : AutoMovieEngineMath.bracketedRoot(
          (y: number): number => dorsal(y) - inside,
          point.y,
          highest,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        );
    return { success: true, value };
  }

  function admitReach(side: AutoMovieHumanSide, time: number, point: IAutoMovieVector3, ankle: IAutoMovieVector3, supportFrame: IAutoMovieRigidTransform = frames.get(time)!): ReturnType<typeof refuseHumanMotion> | undefined {
    const distance: number = AutoMovieEngineVector3.distance(
      AutoMovieEngineVector3.add(point, hipOffsets[side]),
      ankle,
    );
    if (distance <= length + AutoMovieEngineFilmTolerance.REFINEMENT) return undefined;
    const move: IMove | undefined = feet[side].moves.find(
      (move: IMove): boolean => move.start <= time && time <= move.end,
    );
    return refuseHumanMotion({
      kind: "reach",
      axis: move === undefined ? "steps" : `steps[${move.index}].target`,
      value: distance,
      feasible: { kind: "range", minimum: 0, maximum: length, unit: "m" },
      reason: `the ${side} ankle is ${distance.toFixed(3)} m from its hip at ${time} s`,
      fix: "bring the footfall nearer or lower the hips",
    }, context.offset + time, AutoMovieEngineRigidTransform.preparePoint(supportFrame)(ankle));
  }


  function prepareLeg(side: AutoMovieHumanSide): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedLimb | null> {
    const { moves }: IFoot = feet[side];
    const goal: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
      body,
      side,
    );
    const offset: IAutoMovieVector3 = hipOffsets[side];
    const swing: ReturnType<typeof prepareSwingPath> | undefined =
      moves.some((move: IMove): boolean => !move.slide)
        ? prepareSwingPath(
            body,
            side,
            entry.posture.joints[`${side}Toes`]?.[0] ?? 0,
            shortening,
            (time: number): IAutoMovieVector3 =>
              AutoMovieEngineVector3.add(rootAt(time), offset),
          )
        : undefined;
    const keys: IHumanLimbKey[] = [key(start, "stop", standing[side])];
    let nextRootKey: number = 1;
    let finding: IAutoMovieResult.IFailure<unknown, IAutoMovieMotionError> | undefined;
    let held: IAutoMovieMotionHumanFoot.IPlacement = standing[side];
    for (const move of moves) {
      if (move.start >= window.end) break;
      holdThrough(move.start, move.from);
      if (keys[keys.length - 1]!.time < move.start)
        keys.push(key(move.start, "stop", move.from));
      const stop: number = Math.min(move.end, window.end);
      held = move.to;
      if (!move.slide) {
        const path: (time: number) => IAutoMovieRigidTransform = swing!(move);
        const placed: ReturnType<typeof placeSwingKeys> = placeSwingKeys(move, path, stop);
        if (!placed.success) finding = {
          ...placed,
          errors: placed.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => {
            const time: number = typeof error.value === "number" ? error.value : move.start;
            const observed: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = frame === undefined
              ? { success: true, value: WORLD }
              : frame.at(time);
            warnings.push(...(observed.warnings ?? []));
            if (!observed.success) errors.push(...observed.errors);
            const point: IAutoMovieVector3 | undefined = observed.success
              ? AutoMovieEngineRigidTransform.preparePoint(observed.value)(path(time).position)
              : undefined;
            return { ...error, location: { ...error.location, filmTime: context.offset + time, ...(point === undefined ? {} : { point }) } };
          }),
        };
        const knots: readonly number[] = placed.value ?? [];
        for (const time of placed.success ? knots.slice(1, -1) : knots.slice(1)) {
          const { position, rotation }: IAutoMovieRigidTransform = path(time);
          // The authored grid includes the middle knot. Refinement adds
          // interior seconds to a single swing, never to both feet.
          const sampled: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = times.includes(time)
            ? { success: true, value: frames.get(time)! }
            : frame === undefined ? { success: true, value: WORLD } : frame.at(time);
          if (!sampled.success) {
            finding = finding === undefined ? sampled : { ...finding, errors: [...finding.errors, ...sampled.errors] };
            break;
          }
          warnings.push(...(sampled.warnings ?? []));
          const unreachable: ReturnType<typeof admitReach> = admitReach(side, time, rootAt(time), position, sampled.value);
          if (unreachable !== undefined) {
            finding ??= unreachable;
            break;
          }
          keys.push(key(time, "pass", { ankle: position, rotation }, sampled.value));
        }
        if (finding !== undefined) break;
        if (stop < move.end) {
          const final: IAutoMovieRigidTransform = path(stop);
          held = { ankle: final.position, rotation: final.rotation };
        }
      } else if (stop < move.end) held = move.travel((stop - move.start) / (move.end - move.start));
      keys.push(key(stop, "stop", held));
    }
    if (finding === undefined) holdThrough(Math.min(end, window.end), held);
    if (finding !== undefined && keys.at(-1)!.time <= start) return { ...finding, value: null };
    const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      ...window,
      end: finding === undefined ? window.end : keys.at(-1)!.time,
      body,
      limb: side === "left" ? "leftLeg" : "rightLeg",
      command: "AutoMovieMotionHumanBase.footwork",
      ...(context.work === undefined ? {} : { work: context.work }),
      keys,
    });
    if (finding === undefined) return fitted;
    return withContactWarnings({ ...finding, value: fitted.value,
      errors: fitted.success ? finding.errors : [...finding.errors, ...fitted.errors],
    }, fitted);

    // Fit the knee as the pelvis moves over an unchanged held ankle.
    function holdThrough(time: number, foot: IAutoMovieMotionHumanFoot.IPlacement): void {
      const last: number = keys[keys.length - 1]!.time;
      for (; nextRootKey < times.length && times[nextRootKey]! <= time; ++nextRootKey) {
        const held: number = times[nextRootKey]!;
        if (last < held) keys.push(key(held, "stop", foot));
      }
    }

    function key(time: number, type: IHumanLimbKey["type"], foot: IAutoMovieMotionHumanFoot.IPlacement, supportFrame: IAutoMovieRigidTransform = frames.get(time)!): IHumanLimbKey {
      const point: IAutoMovieVector3 = rootAt(time);
      const world: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(supportFrame)(
        { position: point, rotation: root.rotation },
      );
      const pose: IAutoMoviePose = {
        ...entry.pose,
        root: AutoMovieEngineTransform.of(world.position, world.rotation),
      };
      return {
        time,
        type,
        pose,
        goal: {
          ...goal({ root: point, yaw }, foot, false),
          rotation: foot.rotation,
          reach: "exact",
        },
        ...(support === undefined ? {} : { frame: supportFrame }),
      };
    }
  }

  function prepareFoot(side: AutoMovieHumanSide): IAutoMovieResult<IFoot, IAutoMovieMotionError, null> {
    const own: readonly IStep[] = steps.filter(
      (step: IStep): boolean => step.side === side,
    );
    if (own.length === 0) return { success: true, value: { moves: [], at: (): IAutoMovieMotionHumanFoot.IPlacement => standing[side] } };
    const toes: number = entry.posture.joints[`${side}Toes`]?.[0] ?? 0;
    const points: ReadonlySet<IStep["point"]> = new Set(
      own.map((step: IStep): IStep["point"] => step.point),
    );
    const offsets: ReadonlyMap<IStep["point"], IAutoMovieVector3> = new Map(
      [...points].map((point: IStep["point"]): [IStep["point"], IAutoMovieVector3] =>
        [point, prepareHumanFootOffset(body, side, point)(toes)],
      ),
    );
    const lowest: ReturnType<typeof prepareHumanFootLowest> | undefined =
      own.some((step: IStep): boolean => step.slide)
        ? prepareHumanFootLowest(body, side)
        : undefined;
    let previous: IAutoMovieMotionHumanFoot.IPlacement = standing[side];
    const moves: IMove[] = [];
    for (const step of own) {
      const placed: ReturnType<ReturnType<typeof prepareExternalHumanFrame>["at"]> = prepareExternalHumanFrame(context, step.target).at(step.end);
      if (!placed.success) return placed;
      warnings.push(...(placed.warnings ?? []));
      const target: IAutoMovieRigidTransform = placed.value;
      const local: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(frames.get(step.end)!)(target);
      const next: IAutoMovieMotionHumanFoot.IPlacement = {
        ankle: AutoMovieEngineVector3.subtract(local.position, AutoMovieEngineQuaternion.rotateVector(local.rotation, offsets.get(step.point)!)),
        rotation: local.rotation,
      };
      if (step.slide) {
        const change: number = lowest!(next) - lowest!(previous);
        if (Math.abs(change) > AutoMovieEngineFilmTolerance.RIGID)
          return parameter(
            `steps[${step.index}].target`, change,
            "a slide must end with its sole at the same height in its support frame",
            "give a target on the same surface or use a swing",
          );
      }
      const travel: IMove["travel"] = step.slide
        ? prepareSlide(previous, next)
        : prepareHumanFootSwing(body, side, previous, next, clearance);
      const move: IMove = { ...step, from: previous, to: next, travel };
      previous = next;
      moves.push(move);
    }
    const firstAfter: (time: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      moves.length,
      (i: number): number => moves[i]!.end,
    );
    const final: IAutoMovieMotionHumanFoot.IPlacement = previous;
    const value: IFoot = {
      moves,
      at: (time: number): IAutoMovieMotionHumanFoot.IPlacement => {
        const next: IMove | undefined = moves[firstAfter(time)];
        if (next === undefined) return final;
        if (time <= next.start) return next.from;
        return next.travel((time - next.start) / (next.end - next.start));
      },
    };
    return { success: true, value };
  }
}

/** Refine the swing and identify its limiting ankle channel on refusal. */
function placeSwingKeys(
  move: IMove,
  path: (time: number) => IAutoMovieRigidTransform,
  stop: number,
): ReturnType<typeof placeHumanKeys> {
  const errorAt: ReturnType<typeof prepareHumanPathError> = prepareHumanPathError(
    path,
  );
  let latestTimes: readonly number[] = [];
  let latestError: ((time: number) => number) | undefined;
  const placed: ReturnType<typeof placeHumanKeys> = placeHumanKeys({
      times: move.middle < stop ? [move.start, move.middle, stop] : [move.start, stop],
      error: (times: readonly number[]): ((time: number) => number) => {
        const read: ReturnType<typeof errorAt> = errorAt(times);
        if (times.at(-1) === stop) {
          latestTimes = times;
          latestError = read;
        }
        return read;
      },
    });
  if (placed.success || latestError === undefined) return placed;
  return { ...placed, errors: placed.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => {
    if (
      error.kind !== "parameter" ||
      error.axis !== "to" ||
      typeof error.value !== "number"
    ) return error;
    const time: number = error.value;
    const missed: number = latestError!(time);
    const positionOnly: ReturnType<typeof prepareHumanPathError> =
      prepareHumanPathError(
        (t: number): IAutoMovieRigidTransform => ({
          position: path(t).position,
          rotation: WORLD.rotation,
        }),
      );
    const positionError: number = positionOnly(latestTimes)(time);
    const component: string = positionError >= missed ? "position" : "rotation";
    const axis: string = `steps[${move.index}].target`;
    return {
      ...error,
      path: axis,
      axis,
      reason: `${error.reason} (${move.side} ankle ${component} at ${time.toFixed(6)} action s, ${missed.toFixed(6)} of its bound)`,
    };
  }) };
}

/** Prepare the same minimum-jerk slide for the pelvis keys and the leg. */
function prepareSlide(
  from: IAutoMovieMotionHumanFoot.IPlacement,
  to: IAutoMovieMotionHumanFoot.IPlacement,
): IMove["travel"] {
  const arc: IMove["travel"] = prepareHumanLegArc(from, to, 0);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  return (u: number): IAutoMovieMotionHumanFoot.IPlacement => arc(share(u));
}

/**
 * Read the swing's position and unloaded pitch during path preparation.
 *
 * Use the walking shank geometry and reserve its ankle range margin. Re-read
 * the range as the ankle rises, following the bounded forefoot corrections
 * in `prepareHumanFootRelax`. A search over the entire sole radius can jump
 * to a distant height as the knee reaches full extension. The walking
 * contact fade joins the corrections to the authored footfalls. Preserve the
 * scheduled sole socket as the foot pitches, as the stance anchor in
 * `prepareWalkReachSwing` does at toe-off.
 * Raise a free ankle into the walking knee's reach before measuring its
 * shank lean. Use the same height bound as the pelvis fit at swing
 * boundaries, and fade any extra reach used by the exact contact poses.
 * A near-straight arrival can use its available horizontal reach to open
 * the ankle before a heel rise would bend the knee and close it further.
 */
function prepareSwingPath(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  toes: number,
  shortening: ReturnType<typeof prepareWalkReachShort>,
  hipAt: (time: number) => IAutoMovieVector3,
): (move: IMove) => (time: number) => IAutoMovieRigidTransform {
  const leanOf: ReturnType<typeof prepareWalkLegLean> = prepareWalkLegLean(
    body,
  );
  const lowest: ReturnType<typeof prepareHumanFootLowest> = prepareHumanFootLowest(
    body,
    side,
  );
  const soles: readonly ReturnType<ReturnType<typeof prepareHumanFootPoint>>[] =
    HUMAN_FOOT_SOCKETS.map((socket) =>
      prepareHumanFootPoint(body, side, socket)(toes),
    );
  const limit: number = AutoMovieEngineAnkleDorsiflexion.unloaded - WALK_LEG_ANKLE;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const round: (a: number, b: number) => number =
    AutoMovieEngineMotionSampling.prepareSmoothMinimum(1);
  const reachBlend: number = AutoMovieEngineFilmTolerance.REFINEMENT;
  const roundRise: (a: number, b: number) => number =
    AutoMovieEngineMotionSampling.prepareSmoothMinimum(reachBlend);
  const { thigh, shank }: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const reachAt: ReturnType<typeof prepareSolveHumanPostureReach> =
    prepareSolveHumanPostureReach(body);
  const reach: ReturnType<typeof reachAt> = reachAt(WALK_REACH_SHORT_KNEE);
  const bentReach: number =
    reachAt(WALK_REACH_SHORT_KNEE + PREPARE_WALK_REACH_SWING_EASE).limit;
  const straightSlack: number = thigh + shank - reach.limit;
  const terminalSlack: number = reach.limit - bentReach;
  // A half-sine lift starts at speed, while the footfall keys are at rest.
  // Near a straight knee the sole-height correction amplifies that initial
  // rise into a steep change of pitch. Join the authored travel with zero
  // rate at each contact and its original rate at the end of the reach fade.
  const startTravel: (u: number) => number =
    AutoMovieEngineMath.prepareCubicHermiteValue(
      0,
      0,
      WALK_REACH_FADE,
      1,
      WALK_REACH_FADE,
    );
  return (move: IMove) => {
    const span: number = move.end - move.start;
    const from: IAutoMovieRigidTransform = {
      position: move.from.ankle,
      rotation: move.from.rotation,
    };
    const to: IAutoMovieRigidTransform = {
      position: move.to.ankle,
      rotation: move.to.rotation,
    };
    const startHip: IAutoMovieVector3 = hipAt(move.start);
    const endHip: IAutoMovieVector3 = hipAt(move.end);
    const opening: number = headroom(startHip, move.from);
    const closing: number = headroom(endHip, move.to);
    const startAllowance: number = Math.max(
      0,
      shortening(startHip, from.position) + reachBlend,
    );
    const endAllowance: number = Math.max(
      0,
      shortening(endHip, to.position) + reachBlend,
    );
    const openWidth: number = Math.min(WALK_LEG_ANKLE, Math.max(0, opening));
    const closeWidth: number = Math.min(WALK_LEG_ANKLE, Math.max(0, closing));
    const startSocket: (foot: IAutoMovieMotionHumanFoot.IPlacement) => IAutoMovieVector3 = anchorAt(
      move.from,
    );
    const endSocket: (foot: IAutoMovieMotionHumanFoot.IPlacement) => IAutoMovieVector3 = anchorAt(
      move.to,
    );
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      to.rotation,
      { x: 0, y: 0, z: 1 },
    );
    const retreating: boolean =
      (to.position.x - from.position.x) * forward.x +
      (to.position.z - from.position.z) * forward.z < 0;
    // A retreating ankle follows the walking terminal extension band. Its
    // larger bend slack starts the normal earlier while the ankle is still
    // free, before the short interval where pitch and sole lift reinforce.
    const kneeSlack: number = retreating ? terminalSlack : straightSlack;
    return (time: number): IAutoMovieRigidTransform => {
      if (time === move.start) return from;
      if (time === move.end) return to;
      const u: number = (time - move.start) / span;
      const travel: number =
        u < WALK_REACH_FADE
          ? startTravel(u / WALK_REACH_FADE)
          : u > 1 - WALK_REACH_FADE
            ? 1 - startTravel((1 - u) / WALK_REACH_FADE)
            : u;
      const authored: IAutoMovieMotionHumanFoot.IPlacement = move.travel(
        travel,
      );
      const { heading, pitch }: ReturnType<typeof humanFootHeadingPitch> =
        humanFootHeadingPitch(authored.rotation);
      const hip: IAutoMovieVector3 = hipAt(time);
      const lean: ReturnType<typeof leanOf> = leanOf(heading);
      const departure: number = 1 - share(Math.min(1, u / WALK_REACH_FADE));
      const arrival: number = 1 - share(Math.min(1, (1 - u) / WALK_REACH_FADE));
      const allowance: number = startAllowance * departure + endAllowance * arrival;
      const ceiling: number =
        limit - Math.min(0, opening) * departure - Math.min(0, closing) * arrival;
      // Round the onset of the range correction so it has a continuous
      // rate. Narrow the blend to the available room at each exact socket.
      const width: number =
        WALK_LEG_ANKLE -
        (WALK_LEG_ANKLE - openWidth) * departure -
        (WALK_LEG_ANKLE - closeWidth) * arrival;
      function pitchAt(ankle: IAutoMovieVector3): number {
        const allowed: number = ceiling - lean(hip, ankle);
        const gap: number = allowed - pitch;
        return Math.abs(gap) >= width
          ? Math.min(allowed, pitch)
          : pitch + width * round(0, gap / width);
      }
      // Lowering a hip and raising its free ankle close the same vertical
      // gap. The blend starts at zero lift with zero slope, including when
      // a contact used all of the walking knee's reach.
      function raiseIntoReach(ankle: IAutoMovieVector3): IAutoMovieVector3 {
        const excess: number = shortening(hip, ankle) - allowance;
        const rise: number = -roundRise(0, -excess);
        return rise > 0 ? { ...ankle, y: ankle.y + rise } : ankle;
      }
      let position: IAutoMovieVector3 = raiseIntoReach(authored.ankle);
      const normal: IAutoMovieVector3 = arrivalNormal();
      const foot: IAutoMovieMotionHumanFoot.IPlacement =
        normal === authored.ankle ? authored : { ...authored, ankle: normal };
      if (normal !== authored.ankle) position = raiseIntoReach(normal);
      let rangedPitch: number = pitchAt(position);
      if (rangedPitch === pitch) return { position, rotation: foot.rotation };
      const turn: ReturnType<typeof prepareHumanFootRotation> =
        prepareHumanFootRotation(heading, humanFootRoll(foot.rotation));
      const target: number = lowest(foot);
      const anchor: number = u < 0.5 ? departure : arrival;
      const socket: typeof startSocket = u < 0.5 ? startSocket : endSocket;
      const scheduled: IAutoMovieVector3 | undefined = anchor === 0
        ? undefined
        : socket(foot);
      let rotation: IAutoMovieRigidTransform["rotation"] = foot.rotation;
      for (let pass: number = 0; pass < HUMAN_FOOT_RELAX_PASSES; ++pass) {
        rotation = rangedPitch === pitch ? foot.rotation : turn(rangedPitch);
        const ranged: IAutoMovieMotionHumanFoot.IPlacement = {
          ankle: foot.ankle,
          rotation,
        };
        position = { ...foot.ankle, y: foot.ankle.y + Math.max(0, target - lowest(ranged)) };
        if (scheduled !== undefined) {
          const reached: IAutoMovieVector3 = socket(ranged);
          position.x += (scheduled.x - reached.x) * anchor;
          position.z += (scheduled.z - reached.z) * anchor;
        }
        position = raiseIntoReach(position);
        if (pass + 1 < HUMAN_FOOT_RELAX_PASSES) rangedPitch = pitchAt(position);
      }
      return { position, rotation };

      function arrivalNormal(): IAutoMovieVector3 {
        const ankle: IAutoMovieVector3 = authored.ankle;
        if (closing >= 0 || arrival === 0) return ankle;
        const slack: number = Math.max(0, -shortening(hip, position));
        const weight: number = arrival * (1 - share(slack / kneeSlack));
        if (weight === 0) return ankle;

        const initialLean: number = lean(hip, position);
        const deficit: number = pitch + initialLean - (ceiling - width);
        const needed: number = Math.abs(deficit) >= width
          ? Math.max(0, deficit)
          : -width * round(0, -deficit / width);
        if (needed === 0) return ankle;
        const x: number = ankle.x - hip.x;
        const z: number = ankle.z - hip.z;
        const radius: number = Math.hypot(x, z);
        const vertical: number = hip.y - position.y - allowance;
        const far: number = Math.sqrt(
          Math.max(0, reach.limitSquared - vertical * vertical),
        );
        if (radius === 0 || far <= radius) return ankle;

        // Move along the outward normal to the reachable horizontal disc.
        // Measure the lean after the same reach lift used for the final pose.
        const span: number = (far - radius) * weight;
        const dx: number = x / radius;
        const dz: number = z / radius;
        const at: (distance: number) => IAutoMovieVector3 =
          (distance: number): IAutoMovieVector3 => ({
            x: ankle.x + dx * distance,
            y: ankle.y,
            z: ankle.z + dz * distance,
          });
        const gain: (distance: number) => number = (distance: number): number =>
          initialLean - lean(hip, raiseIntoReach(at(distance)));
        const available: number = gain(span);
        if (available <= 0) return ankle;

        // Round saturation in angle space. The normal reaches zero
        // continuously when either its range or the needed correction ends.
        const blend: number = (needed * available) / (needed + available);
        const wanted: number = blend * round(needed / blend, available / blend);
        if (wanted >= available) return at(span);
        return at(
          AutoMovieEngineMath.bracketedRoot(
            (distance: number): number => gain(distance) - wanted,
            0,
            span,
            1e-6,
          ),
        );
      }
    };
  };

  function anchorAt(foot: IAutoMovieMotionHumanFoot.IPlacement): (foot: IAutoMovieMotionHumanFoot.IPlacement) => IAutoMovieVector3 {
    let anchor: (typeof soles)[number] = soles[0]!;
    let height: number = anchor(foot).y;
    for (const socket of soles.slice(1)) {
      const y: number = socket(foot).y;
      if (y >= height) continue;
      anchor = socket;
      height = y;
    }
    return anchor;
  }

  function headroom(hip: IAutoMovieVector3, foot: IAutoMovieMotionHumanFoot.IPlacement): number {
    const { heading, pitch }: ReturnType<typeof humanFootHeadingPitch> =
      humanFootHeadingPitch(foot.rotation);
    return limit - pitch - leanOf(heading)(hip, foot.ankle);
  }
}

function resolveSteps<Instant extends string>(
  props: IAutoMovieMotionHumanBase.IFootwork<Instant>,
  start: number,
  end: number,
): IAutoMovieResult<readonly IStep[], IAutoMovieMotionError, null> {
  let previous: number = start;
  const last: Record<AutoMovieHumanSide, number> = {
    left: start,
    right: start,
  };
  let liftedUntil: number = start;
  const value: IStep[] = [];
  for (const [index, step] of props.steps.entries()) {
    const time: number = props.phases.time(step.time);
    const leave: number = step.leave === undefined ? previous : props.phases.time(step.leave);
    const slide: boolean = step.slide === true;
    if (time < previous || time <= leave || end < time)
      return parameter(`steps[${index}].time`, time, "the footfalls must land in order after their departures within the footwork window", "order the footfalls and give the foot time to travel");
    if (leave < last[step.side] || (!slide && leave < liftedUntil))
      return parameter(`steps[${index}].leave`, leave, "the foot leaves before its own last landing or both feet swing at once", "land the previous swing before lifting another foot");
    previous = time;
    last[step.side] = time;
    if (!slide) liftedUntil = time;
    value.push({ index, side: step.side, start: leave, middle: leave + (time - leave) / 2, end: time, slide, target: step.target, point: step.point ?? "ball" });
  }
  return { success: true, value };
}

function resolveSink<Instant extends string>(
  props: IAutoMovieMotionHumanBase.IFootwork<Instant>,
  start: number,
  end: number,
): IAutoMovieResult<readonly AutoMovieEngineMotionKeyCurve.IKey[], IAutoMovieMotionError, null> {
  let previous: number = start;
  const value: AutoMovieEngineMotionKeyCurve.IKey[] = [{ type: "stop", time: start, value: 0 }];
  for (const [index, sink] of (props.sink ?? []).entries()) {
      const time: number = props.phases.time(sink.time);
      if (time <= previous || end < time)
        return parameter(`sink[${index}].time`, time, "hip sink keys must follow the opening in increasing order", "order the sink keys after the opening and within the footwork");
      if (sink.depth < 0)
        return parameter(`sink[${index}].depth`, sink.depth, "the hip sink depth cannot be negative", "give the depth below standing in metres");
      previous = time;
    value.push({ type: "stop", time, value: sink.depth });
  }
  return { success: true, value };
}

function resolveWeight<Instant extends string>(
  props: IAutoMovieMotionHumanBase.IFootwork<Instant>,
  start: number,
  end: number,
): IAutoMovieResult<readonly AutoMovieEngineMotionKeyCurve.IKey[], IAutoMovieMotionError, null> {
  let previous: number = start;
  const value: AutoMovieEngineMotionKeyCurve.IKey[] = [{ type: "stop", time: start, value: 0 }];
  for (const [index, shift] of (props.weight ?? []).entries()) {
      const time: number = props.phases.time(shift.time);
      if (time <= previous || end < time)
        return parameter(`weight[${index}].time`, time, "weight shift keys must follow the opening in increasing order", "order the weight keys after the opening and within the footwork");
      if (!(shift.share >= 0 && shift.share <= 1))
        return parameter(`weight[${index}].share`, shift.share, "the weight shift is a share from the feet's centre to one ankle", "give a share from 0 to 1");
      previous = time;
    value.push({ type: "stop", time, value: shift.side === "right" ? shift.share : -shift.share });
  }
  return { success: true, value };
}

function contactWindows(
  steps: readonly IStep[],
  side: AutoMovieHumanSide,
  start: number,
  total: number,
  support: IAutoMovieMotionHumanPreparedContact["support"],
): IAutoMovieMotionHumanPreparedContact[] {
  const contacts: IAutoMovieMotionHumanPreparedContact[] = [];
  let from: number = start;
  let held: IStep["point"] | undefined;
  function push(kind: "plant" | "bear", a: number, b: number, socket?: IStep["point"]): void {
    if (a < Math.min(b, total)) contacts.push({ part: `${side}Foot`, kind, start: a / total, end: Math.min(b, total) / total, support, ...(socket === undefined || socket === "sole" ? {} : { socket }) });
  }
  for (const step of steps) {
    push("plant", from, step.start, held);
    if (step.slide) push("bear", step.start, step.end, step.point);
    from = step.end;
    held = step.point;
  }
  push("plant", from, total, held);
  return contacts;
}

function feetCentre(left: IAutoMovieMotionHumanFoot.IPlacement, right: IAutoMovieMotionHumanFoot.IPlacement): IAutoMovieVector3 {
  return {
    x: (left.ankle.x + right.ankle.x) / 2,
    y: Math.min(left.ankle.y, right.ankle.y),
    z: (left.ankle.z + right.ankle.z) / 2,
  };
}

function inFrame(
  relative: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform,
  foot: IAutoMovieMotionHumanFoot.IPlacement,
): IAutoMovieMotionHumanFoot.IPlacement {
  const read: IAutoMovieRigidTransform = relative({
    position: foot.ankle,
    rotation: foot.rotation,
  });
  return { ankle: read.position, rotation: read.rotation };
}

function parameter(axis: string, value: number, reason: string, fix: string): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix,
  });
}

interface ISwingBoundary {
  step: number;
  dorsiflexion(point: IAutoMovieVector3): number;
}

interface IStep {
  index: number;
  side: AutoMovieHumanSide;
  start: number;
  middle: number;
  end: number;
  slide: boolean;
  target: IAutoMovieMotionFrameTarget;
  point: NonNullable<IAutoMovieMotionHumanBase.IFootfall["point"]>;
}

interface IMove extends IStep {
  from: IAutoMovieMotionHumanFoot.IPlacement;
  to: IAutoMovieMotionHumanFoot.IPlacement;
  travel: (u: number) => IAutoMovieMotionHumanFoot.IPlacement;
}

interface IFoot {
  moves: readonly IMove[];
  at: (time: number) => IAutoMovieMotionHumanFoot.IPlacement;
}

interface IWindow {
  start: number;
  end: number;
  input?: string;
}

const INPUT: string = "footwork.support";
const WORLD: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: AutoMovieEngineQuaternion.identity(),
};
