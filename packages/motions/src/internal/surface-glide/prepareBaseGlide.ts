import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMotionPath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineMotionVehicle,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3 as Vector,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSpeedProfile,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { contact as humanSupportFrameContact } from "../carrier-support/human-support-frame/contact";
import { readSupportObservation } from "../carrier-support/readSupportObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareLiveHumanLegGoal as prepareHumanLegGoal } from "../pool-transitions/prepareLiveHumanLegGoal";
import { FORWARD } from "../reference-frames/FORWARD";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { SIDES } from "../reference-frames/SIDES";
import { UP } from "../reference-frames/UP";
import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import { SURFACE_GLIDE_ACQUIRE } from "./SURFACE_GLIDE_ACQUIRE";
import { SURFACE_GLIDE_BRAKE } from "./SURFACE_GLIDE_BRAKE";
import { ACROSS } from "./prepareBaseGlide-operations/ACROSS";
import type { IStroke } from "./prepareBaseGlide-operations/IStroke";
import { firstFrame } from "./prepareBaseGlide-operations/firstFrame";
import { midpoint } from "./prepareBaseGlide-operations/midpoint";
import { parameter } from "./prepareBaseGlide-operations/parameter";
import { placed } from "./prepareBaseGlide-operations/placed";

/**
 * Prepare the board or bilateral runner stance from the declared contacts.
 *
 * The carrier posture and runner offsets follow the shared surface glide.
 * Curvature comes from the engine's arc-length path, and the lean uses its
 * motorcycle balance law (JoltPhysics 7f019b7,
 * Jolt/Physics/Vehicle/MotorcycleController.cpp, MIT).
 */
export function prepareBaseGlide<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IGlide<Instant>,
): GlideResult {
  const read: IGlideStage<GlideResult> = readHumanValidation(context, () => prepareGlide(context, props));
  return read.success ? read.value : read;
}

type GlideResult = IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  (IAutoMovieMotionHumanPreparedPart & { end: number }) | null
>;
type IGlideStage<T> = IAutoMovieResult<T, IAutoMovieMotionError, null>;

function prepareGlide<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IGlide<Instant>,
): GlideResult {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const { on, phases }: IAutoMovieMotionHumanBase.IGlide<Instant> = props;
  const crouch: IGlideStage<number> = admitHumanNumericRange("crouch", props.crouch ?? 30, {
    kind: "range", minimum: 0, maximum: 110, unit: "deg",
  });
  if (!crouch.success) return crouch;
  const { thigh, shank }: typeof body.measure = body.measure;
  const radians: number = crouch.value * AutoMovieEngineQuaternion.DEG2RAD;
  const chord: number = Math.hypot(
    thigh + shank * Math.cos(radians),
    shank * Math.sin(radians),
  );
  const { rotation: _entryTurn, ...start }: IAutoMovieMotionHumanPosture = entry.posture;
  const root: IAutoMovieRigidTransform = {
    position: start.root,
    rotation: humanPostureHeading(start),
  };
  const legs: Record<AutoMovieHumanSide, ReturnType<typeof prepareHumanLegGoal>> = {
    left: prepareHumanLegGoal(body, "left"),
    right: prepareHumanLegGoal(body, "right"),
  };
  const hipJoints: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const hips: ReturnType<typeof hipJoints> = hipJoints(
    start.root,
    root.rotation,
    start.joints.hips,
  );
  const lean: ReturnType<typeof AutoMovieEngineMotionVehicle.prepareLean> =
    AutoMovieEngineMotionVehicle.prepareLean(undefined);
  const roll: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle(FORWARD);
  if (!entry.feet.left.planted || !entry.feet.right.planted)
    return refuseHumanMotion({
      kind: "base",
      performer: context.subject,
      axis: "base",
      value: "unplanted foot",
      reason: "glide needs two entry plants to establish the stance",
      fix: "enter the glide on its two bearing contacts",
    }, context.offset, root.position);

  return on.type === "deck" ? deck(on) : runners(on);

  function deck(deck: Extract<typeof on, { type: "deck" }>): GlideResult {
    const left: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(context, deck.feet.left);
    const right: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(context, deck.feet.right);
    const firstLeft: ReturnType<typeof left.atResult> = left.atResult(0);
    if (!firstLeft.success) return firstLeft;
    const firstRight: ReturnType<typeof right.atResult> = right.atResult(0);
    if (!firstRight.success) return withContactWarnings(firstRight, firstLeft);
    const leftStart: IAutoMovieRigidTransform = firstLeft.value;
    const rightStart: IAutoMovieRigidTransform = firstRight.value;
    const opening: IAutoMovieRigidTransform = midpoint(leftStart, rightStart);
    const footOffsets: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
      left: soleOffset("left"),
      right: soleOffset("right"),
    };
    const leftFoot: IAutoMovieMotionHumanFoot.IPlacement = placed(
      leftStart,
      footOffsets.left,
    );
    const rightFoot: IAutoMovieMotionHumanFoot.IPlacement = placed(
      rightStart,
      footOffsets.right,
    );
    const lowered: IGlideStage<number> = stanceDrop(leftFoot, rightFoot);
    if (!lowered.success) return withContactWarnings(lowered, firstLeft, firstRight);
    const bind: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
      AutoMovieEngineRigidTransform.prepareRelative(opening);
    const local: IAutoMovieRigidTransform = bind({
      ...root,
      position: { ...root.position, y: root.position.y - lowered.value },
    });
    let tow: { frame: ReturnType<typeof prepareExternalHumanFrame>; acceleration: number } | undefined;
    if (deck.pull !== undefined) {
      const force: IGlideStage<number> = admitHumanNumericRange("on.pull.newtons", deck.pull.newtons, {
        kind: "range", minimum: 0, maximum: Number.MAX_VALUE, unit: "N",
      });
      if (!force.success) return withContactWarnings(force, firstLeft, firstRight, lowered);
      tow = {
        frame: prepareExternalHumanFrame(context, deck.pull.toward),
        acceleration: force.value / body.profile.mass,
      };
    }
    const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
      end: phases.end,
      events: [],
      contacts: SIDES.map(
        (side): IAutoMovieMotionHumanContactWindow => ({
          part: `${side}Foot`,
          kind: "plant",
          start: 0,
          end: 1,
          socket: footOffsets[side],
          support: {
            kind: "prop",
            subject: deck.feet[side].entity ?? context.subject,
            point: deck.feet[side].site,
            carries: false,
          },
        }),
      ),
      base: { kind: "standing" },
      posture: (t: number): IAutoMovieMotionHumanPosture => {
        const a: IAutoMovieMotionFrameSample | null = readSupportObservation(context, left.sample(t));
        const b: IAutoMovieMotionFrameSample | null = readSupportObservation(context, right.sample(t));
        if (a === null || b === null) return entry.posture;
        const frame: IAutoMovieRigidTransform = midpoint(
          a.transform,
          b.transform,
        );
        const carried: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(frame)(
          local,
        );
        const lateral: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          frame.rotation,
          ACROSS,
        );
        const acceleration: IAutoMovieVector3 = Vector.scale(
          Vector.add(a.acceleration, b.acceleration),
          0.5,
        );
        const towing: IAutoMovieRigidTransform | null = tow === undefined || tow.acceleration === 0
          ? null : readSupportObservation(context, tow.frame.atResult(t));
        const pull: number = tow === undefined || towing === null
          ? 0
          : Vector.dot(lateral, Vector.normalize(Vector.subtract(towing.position, carried.position))) * tow.acceleration;
        const bank: number = Math.atan2(
          Vector.dot(lateral, acceleration) - pull,
          AutoMovieEngineGravity.STANDARD,
        );
        return posture(
          carried.position,
          AutoMovieEngineQuaternion.multiply(
            carried.rotation,
            roll((-bank * 180) / Math.PI),
          ),
          placed(a.transform, footOffsets.left),
          placed(b.transform, footOffsets.right),
        );
      },
    });
    return withContactWarnings({ success: true, value }, firstLeft, firstRight, lowered);
  }

  function runners(route: Exclude<typeof on, { type: "deck" }>): GlideResult {
    const from: number = phases.time(route.start);
    const to: number = phases.time(route.end);
    if (from < 0 || to <= from || to > phases.end)
      return parameter(context, "on.end", to, "give the glide an ordered window within the phases");
    const capped: IGlideStage<number> = admitHumanNumericRange("on.speed", route.speed, {
      kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "m/s",
    });
    if (!capped.success) return capped;
    const speed: number = capped.value;
    const single: AutoMovieHumanSide | undefined = route.type === "edge"
      ? route.on
      : undefined;
    const left: IGlideStage<IAutoMovieRigidTransform> = runnerSite(route.feet.left, "left");
    if (!left.success) return left;
    const right: IGlideStage<IAutoMovieRigidTransform> = runnerSite(route.feet.right, "right");
    if (!right.success) return right;
    const leftSite: IAutoMovieRigidTransform = left.value;
    const rightSite: IAutoMovieRigidTransform = right.value;
    const leftContact: IAutoMovieRigidTransform = onFoot(leftSite, "left");
    const rightContact: IAutoMovieRigidTransform = onFoot(rightSite, "right");
    const startCentre: IAutoMovieVector3 = Vector.scale(
      Vector.add(leftContact.position, rightContact.position),
      0.5,
    );
    const pathResult: ReturnType<typeof AutoMovieEngineMotionPath.prepare> = AutoMovieEngineMotionPath.prepare({
      points: [startCentre, ...route.path],
    });
    const pathWarnings: IAutoMovieMotionError[] = (pathResult.warnings ?? []).map(locatePath);
    if (!pathResult.success)
      return {
        success: false,
        value: null,
        errors: pathResult.errors.map(locatePath),
        ...(pathWarnings.length === 0 ? {} : { warnings: pathWarnings }),
      };
    if (pathResult.value === null)
      throw new Error("An admitted glide path must provide its course.");
    const path: AutoMovieEngineMotionPath.IPrepared = pathResult.value;
    const span: number = to - from;
    const average: number = path.length / span;
    if (average > speed || (route.stop === true && average >= speed))
      return retainPathWarnings(refuseHumanMotion({
        kind: "parameter",
        performer: context.subject,
        axis: "on.speed",
        value: speed,
        feasible: { kind: "range", minimum: average, maximum: null, unit: "m/s" },
        reason: "the speed cap gives too little time for the path and its requested stop",
        fix: "allow more time or raise the speed cap",
      }, context.offset + from, root.position));
    const strokesResult: IGlideStage<readonly IStroke[]> = prepareStrokes(route, from, to, single);
    if (!strokesResult.success) return retainPathWarnings(strokesResult);
    const strokes: readonly IStroke[] = strokesResult.value;
    const lowered: IGlideStage<number> = stanceDrop(entry.feet.left, entry.feet.right);
    if (!lowered.success) return retainPathWarnings(lowered);
    const drop: number = lowered.value;
    const brake: number = route.stop === true
      ? Math.min(
          SURFACE_GLIDE_BRAKE * span,
          2 * (span - path.length / speed),
        )
      : 0;
    const cruise: number = path.length / (span - brake / 2);
    const planned: ReturnType<typeof AutoMovieEngineMotionTrajectory.speedProfile> = AutoMovieEngineMotionTrajectory.speedProfile(
      {
        start: from,
        speed: cruise,
        ...(brake === 0 ? {} : { deceleration: cruise / brake }),
        stretches: [
          { kind: "seconds", duration: span - brake, speed: cruise },
          ...(brake === 0 ? [] : [{ kind: "seconds" as const, duration: brake, speed: 0 }]),
        ],
      },
    );
    const locate = (source: IAutoMovieMotionTrajectory.IError): IAutoMovieMotionError =>
      toHumanMotionError({
        kind: "parameter",
        axis: "on.speed",
        value: source.value,
        feasible: source.feasible,
        reason: source.reason,
        fix: source.fix,
        source,
      }, context.offset + from, root.position, source.severity);
    const notices: IAutoMovieMotionError[] = [
      ...pathWarnings,
      ...(planned.warnings ?? []).map(locate),
    ];
    const warnings: Pick<GlideResult, "warnings"> = notices.length === 0 ? {} : { warnings: notices };
    const trajectory: IAutoMovieSpeedProfile.IProfile | null = planned.value;
    if (trajectory === null) {
      if (planned.success) throw new Error("An admitted glide must provide a speed profile.");
      return { success: false, value: null, errors: planned.errors.map(locate), ...warnings };
    }
    const end: number = planned.success ? phases.end : trajectory.end;
    if (!planned.success && end <= from)
      return { success: false, value: null, errors: planned.errors.map(locate), ...warnings };
    const support: Record<AutoMovieHumanSide, IAutoMovieMotionHumanContactWindow["support"]> = {
      left: humanSupportFrameContact(context, "leftFoot"),
      right: humanSupportFrameContact(context, "rightFoot"),
    };
    const first: AutoMovieEngineMotionPath.ISample = path.at(0);
    const inPath: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
      AutoMovieEngineRigidTransform.prepareRelative(firstFrame(first));
    const localRoot: IAutoMovieRigidTransform = inPath(root);
    const localLeft: IAutoMovieRigidTransform = inPath(leftContact);
    const localRight: IAutoMovieRigidTransform = inPath(rightContact);
    const fromLeft: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
      AutoMovieEngineRigidTransform.prepareRelative(leftSite);
    const fromRight: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
      AutoMovieEngineRigidTransform.prepareRelative(rightSite);
    const leftAnkle: IAutoMovieRigidTransform = fromLeft(ORIGIN);
    const rightAnkle: IAutoMovieRigidTransform = fromRight(ORIGIN);
    const offsets: Record<AutoMovieHumanSide, IAutoMovieRigidTransform> = {
      left: leftAnkle,
      right: rightAnkle,
    };
    const socket: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
      left: leftSite.position,
      right: rightSite.position,
    };
    const minJerk: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
      AutoMovieEngineMotionSampling.prepareMinimumJerk();
    const acquireRate: number = 1 / (SURFACE_GLIDE_ACQUIRE * span);
    const brakeStart: number = to - brake;
    const brakeRate: number = brake === 0 ? 0 : 1 / brake;
    const lift: number = 0.2 * body.measure.footLength;
    const push: number = body.measure.hipHalfWidth;
    const strokeAt: Record<AutoMovieHumanSide, readonly IStroke[]> = {
      left: strokes.filter((stroke): boolean => stroke.side === "left"),
      right: strokes.filter((stroke): boolean => stroke.side === "right"),
    };
    const events: readonly IAutoMovieMotionEvent[] = strokes.map(
      (stroke, index): IAutoMovieMotionEvent => ({
        name: `push${index + 1}`,
        time: stroke.start,
      }),
    );
    const sample: AutoMovieEngineMotionPath.IPrepared["at"] = path.at;
    const contacts = SIDES.flatMap(windows);
    const part = prepareHumanPlan({
      end,
      events: planned.success ? events : events.filter((event) => event.time < end),
      contacts: planned.success ? contacts : contacts.flatMap((contact) => {
        const start = (contact.start * phases.end) / end;
        const stop = Math.min((contact.end * phases.end) / end, 1);
        return stop > start ? [{ ...contact, start, end: stop }] : [];
      }),
      base: { kind: "standing" },
      physicalWindow: null,
      posture: (t: number): IAutoMovieMotionHumanPosture => {
        if (t <= from) return start;
        const state: IAutoMovieSpeedProfile.IState = trajectory.at(t);
        const path: AutoMovieEngineMotionPath.ISample = sample(Math.min(state.distance, trajectory.length));
        const frame: IAutoMovieRigidTransform = firstFrame(path);
        const carry: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
          AutoMovieEngineRigidTransform.prepareCompose(frame);
        const settle: number = minJerk.share((t - from) * acquireRate);
        const upright: number = minJerk.share((t - brakeStart) * brakeRate);
        const lowered: IAutoMovieRigidTransform = carry({
          ...localRoot,
          position: Vector.addScaled(localRoot.position, UP, -drop * settle * (1 - upright)),
        });
        const lateral: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(frame.rotation, ACROSS);
        const bank: number = lean({ speed: state.speed, curvature: Vector.dot(path.curvature, lateral) });
        return posture(
          lowered.position,
          AutoMovieEngineQuaternion.multiply(lowered.rotation, roll(-bank)),
          foot("left", localLeft),
          foot("right", localRight),
        );

        function foot(side: AutoMovieHumanSide, local: IAutoMovieRigidTransform): IAutoMovieMotionHumanFoot.IPlacement {
          const stroke: IStroke | undefined = strokeAt[side].find(({ start, end }): boolean => start <= t && t < end);
          const outward: number = stroke === undefined ? 0 : minJerk.share((t - stroke.start) * stroke.outRate) *
            (1 - minJerk.share((t - stroke.middle) * stroke.returnRate));
          const raised: number = stroke === undefined || t < stroke.middle ? 0
            : lift * Math.sin(Math.PI * minJerk.share((t - stroke.middle) * stroke.returnRate));
          const height: number = single === undefined || single === side ? raised : lift * settle * (1 - upright);
          const rider: IAutoMovieRigidTransform = carry({
            ...local,
            position: {
              x: local.position.x + (side === "left" ? push : -push) * outward,
              y: local.position.y + height,
              z: local.position.z - push * outward,
            },
          });
          const ankle: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(rider)(offsets[side]);
          return { ankle: ankle.position, rotation: ankle.rotation };
        }
      },
    });
    return planned.success
      ? { success: true, value: part, ...warnings }
      : { success: false, value: { ...part, end }, errors: planned.errors.map(locate), ...warnings };

    function locatePath(source: AutoMovieEngineMotionPath.IError): IAutoMovieMotionError {
      const index: string | undefined = /^\$input\.points\[(\d+)\]/u.exec(source.path)?.[1];
      return toHumanMotionError({
        kind: "parameter",
        performer: context.subject,
        axis: index === undefined || Number(index) === 0 ? "on.path" : `on.path[${Number(index) - 1}]`,
        value: source.value,
        feasible: source.feasible,
        reason: source.reason,
        fix: source.fix,
        source,
      }, source.location?.filmTime ?? context.offset + from, source.location?.point ?? root.position, source.severity);
    }

    function retainPathWarnings(
      failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
    ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
      return pathWarnings.length === 0 ? failure : {
        ...failure,
        warnings: [...pathWarnings, ...(failure.warnings ?? [])],
      };
    }

    function windows(side: AutoMovieHumanSide): IAutoMovieMotionHumanContactWindow[] {
      const part = `${side}Foot` as const;
      const window: IAutoMovieMotionHumanContactWindow = {
        part,
        kind: "bear",
        start: 0,
        end: 1,
        support: support[side],
        socket: socket[side],
      };
      const windows: IAutoMovieMotionHumanContactWindow[] = [];
      if (from > 0) windows.push({ ...window, kind: "plant", end: from / phases.end });
      if (single === undefined || single === side) {
        let bearing: number = from;
        for (const stroke of strokeAt[side]) {
          windows.push({
            ...window,
            start: bearing / phases.end,
            end: stroke.middle / phases.end,
          });
          bearing = stroke.end;
        }
        const limit: number = route.stop === true ? to : phases.end;
        if (bearing < limit)
          windows.push({ ...window, start: bearing / phases.end, end: limit / phases.end });
      }
      if (route.stop === true)
        windows.push({ ...window, kind: "plant", start: to / phases.end });
      return windows;
    }
  }

  function prepareStrokes(
    route: Exclude<typeof on, { type: "deck" }>,
    from: number,
    to: number,
    single: AutoMovieHumanSide | undefined,
  ): IGlideStage<readonly IStroke[]> {
    let previous: number = from;
    const strokes: IStroke[] = [];
    for (const [i, stroke] of (route.strokes ?? []).entries()) {
      const start: number = phases.time(stroke.start);
      const end: number = phases.time(stroke.end);
      if (previous > start || start >= end || end > to || single !== undefined)
        return parameter(context, `on.strokes[${i}]`, start, "order the strokes inside the glide and leave both sides available");
      previous = end;
      const middle: number = (start + end) / 2;
      strokes.push({ side: stroke.side, start, middle, end, outRate: 1 / (middle - start), returnRate: 1 / (end - middle) });
    }
    return { success: true, value: strokes };
  }

  function runnerSite(site: IAutoMovieMotionFrameTargetSite, side: AutoMovieHumanSide): IGlideStage<IAutoMovieRigidTransform> {
    const subject: string = site.entity ?? context.subject;
    const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
    const material: IAutoMovieAffordance | undefined = reader?.prop.affordances?.find(
      ({ id }): boolean => id === site.site,
    );
    const worn: IAutoMovieMotionHumanPropReader["prop"]["worn"] = reader?.prop.worn;
    if (material === undefined || worn?.subject !== context.subject || worn.bone !== `${side}Foot`)
      return refuseHumanMotion({
        kind: "affordance",
        performer: context.subject,
        axis: `on.feet.${side}`,
        value: site,
        reason: "the contact must be a declared site of a runner worn on this foot",
        fix: "name a site of the runner attached to that foot",
      }, context.offset, root.position);
    const value: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(worn.offset)({
      position: material.frame.translation,
      rotation: material.frame.rotation,
    });
    return { success: true, value };
  }

  function onFoot(site: IAutoMovieRigidTransform, side: AutoMovieHumanSide): IAutoMovieRigidTransform {
    const { ankle, rotation } = entry.feet[side];
    return AutoMovieEngineRigidTransform.prepareCompose({ position: ankle, rotation })(
      site,
    );
  }

  function stanceDrop(left: IAutoMovieMotionHumanFoot.IPlacement, right: IAutoMovieMotionHumanFoot.IPlacement): IGlideStage<number> {
    const a: IGlideStage<number> = dropFor(hips.left, left);
    if (!a.success) return a;
    const b: IGlideStage<number> = dropFor(hips.right, right);
    if (!b.success) return b;
    return { success: true, value: Math.max(a.value, b.value) };

    function dropFor(hip: IAutoMovieVector3, { ankle }: IAutoMovieMotionHumanFoot.IPlacement): IGlideStage<number> {
      const across: number = Math.hypot(hip.x - ankle.x, hip.z - ankle.z);
      if (across > chord + AutoMovieEngineFilmTolerance.REFINEMENT)
        return refuseHumanMotion({
          kind: "reach",
          performer: context.subject,
          axis: "on.feet",
          value: across,
          feasible: { kind: "range", minimum: 0, maximum: chord, unit: "m" },
          reason: "the runner or deck contact is too far from its hip for the requested crouch",
          fix: "bring the feet nearer the hips or crouch less",
        }, context.offset, ankle);
      return { success: true, value: Math.max(
        0,
        hip.y - ankle.y - Math.sqrt(Math.max(0, chord * chord - across * across)),
      ) };
    }
  }

  function soleOffset(side: AutoMovieHumanSide): IAutoMovieVector3 {
    return prepareHumanFootOffset(body, side, "sole")(
      start.joints[`${side}Toes`]?.[0],
    );
  }

  function posture(
    root: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    left: IAutoMovieMotionHumanFoot.IPlacement,
    right: IAutoMovieMotionHumanFoot.IPlacement,
  ): IAutoMovieMotionHumanPosture {
    const angles = humanPostureHeadingAngles(rotation);
    const placement = { root, yaw: angles.yaw };
    function goal(side: AutoMovieHumanSide, foot: IAutoMovieMotionHumanFoot.IPlacement): IAutoMovieHumanLimbGoal {
      return { ...legs[side](placement, foot, false), rotation: foot.rotation };
    }
    return {
      ...start,
      ...angles,
      root,
      limbs: { leftLeg: goal("left", left), rightLeg: goal("right", right) },
    };
  }
}
