import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineAffordanceValidation,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanSlot } from "../../authoring/AutoMovieMotionHumanSlot";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanGripOnAt } from "../grasp/prepareHumanGripOnAt";
import { verifyHumanDrivenGripKeys } from "../object-articulation/admitHumanDrivenGripKeys";
import {
  prepareHumanObjectAffordance,
} from "../object-articulation/prepareHumanObjectAffordance";
import { readHumanObjectArticulation } from "../object-articulation/readHumanObjectArticulation";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import type { IStation } from "./prepare-human-grip-fixed-hinge-drive-profile/IStation";
import type { IWindow } from "./prepare-human-grip-fixed-hinge-drive-profile/IWindow";
import { hingeTarget } from "./prepare-human-grip-fixed-hinge-drive-profile/hingeTarget";
import { readProp } from "./prepare-human-grip-fixed-hinge-drive-profile/readProp";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Stage a rest-to-rest swing on a fixed hinge and bind the grip to its live site.
 * The limited hinge and its rigid child handle follow the structure of the
 * robosuite door rig, `824ac14cefcfb7ec125fe5eb2e0bad7364466154`,
 * `robosuite/models/assets/objects/door.xml`. Like the quintic mode in ROS 2
 * Joint Trajectory Controller, `0d3fc520831d10d4c1d16784e7378c2a0bf7b10f`,
 * the two stationary boundary states determine the degree-five segment.
 */
export function prepareHumanGripFixedHingeDriveProfile<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IDrive<Instant>,
  window: IWindow,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { profile, start, held, end, back, duration }: IWindow = window;
  const film: number = context.offset + held;
  if (profile.type !== "minimum-jerk")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "profile.type",
      value: profile.type,
      feasible: { kind: "alternatives", values: ["minimum-jerk"] },
      reason: "the profiled hinge swing uses a rest-to-rest stroke",
      fix: "use a minimum-jerk profile",
    }, film);
  if (profile.from !== 0 || profile.start < held || profile.end <= profile.start || end < profile.end)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "profile",
      value: profile,
      reason: `relative travel must start at zero and move within the grip window from ${held} s to ${end} s`,
      fix: "start the profile at zero degrees and place its action seconds within the grip window",
    }, film);
  const { target, mechanism, effector }: IAutoMovieMotionHumanGrip.IDrive<Instant> = props;
  if (mechanism.type !== "swing" || mechanism.hinge !== undefined || effector.surface !== "grip")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "profile",
      value: mechanism.type,
      reason: "the profile needs a gripping hand and the handle's own hinge line",
      fix: "use a grip effector and a swing without an explicit hinge frame",
    }, film);
  if (context.carrier !== undefined || (context.beneath?.length ?? 0) > 0)
    return refuseHumanMotion({
      kind: "reach",
      axis: "profile",
      value: target,
      reason: "the profiled grip fits on the entering body throughout its swing",
      fix: "stage the body at the hinge before beginning the drive",
    }, film);
  if (target.type !== "site" || target.entity === undefined || target.entity === context.subject)
    return hingeTarget(target.type, film);
  const subject: string = target.entity;
  const readTarget: ReturnType<typeof readProp> = readProp(context, subject, film);
  if (!readTarget.success) return readTarget;
  const reader: IAutoMovieMotionHumanPropReader = readTarget.value;
  const prop: IAutoMovieMotionHumanProp = reader.prop;
  const sites: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
  const contact: ReturnType<typeof prepareHumanObjectAffordance> =
    prepareHumanObjectAffordance(prop, target.site);
  const handle: IAutoMovieAffordance | undefined = contact.rest;
  const hinge: IAutoMovieAffordance | undefined = sites.find(
    (site: IAutoMovieAffordance): boolean => site.id === handle?.rides,
  );
  if (
    prop.fixed !== true || prop.motion !== undefined || prop.poseAt !== undefined ||
    prop.point !== undefined || prop.soft !== undefined || prop.worn !== undefined ||
    prop.mounted !== undefined || prop.held !== undefined || (prop.tracks?.length ?? 0) !== 0 ||
    (prop.tethers?.length ?? 0) !== 0 ||
    reader.prepareSite === undefined ||
    prop.articulate === undefined || contact.articulated === undefined ||
    handle?.kind !== "handle" || handle.follows !== undefined ||
    hinge?.kind !== "hinge" || hinge.rides !== undefined || hinge.follows !== undefined ||
    hinge.travel === undefined || sites.some(
      (site: IAutoMovieAffordance): boolean => site.follows?.id === hinge.id,
    )
  )
    return hingeTarget(target.site, film);
  const state: Readonly<Record<string, number>> = reader.state?.(context.offset + held) ?? {};
  const base: number | null = AutoMovieEngineAffordanceArticulation.travel(
    sites,
    state,
    hinge.id,
  );
  if (base === null) return hingeTarget(hinge.id, film);
  const { minimum, maximum }: ReturnType<typeof AutoMovieEngineAffordanceValidation.affordanceTravelRange> =
    AutoMovieEngineAffordanceValidation.affordanceTravelRange(hinge);
  const towardMinimum: number = minimum! - base;
  const towardMaximum: number = maximum! - base;
  // A half-turn limits the fit horizon to one swing between household stops.
  // The minimum-jerk share is monotone, so this endpoint bounds the full travel.
  const low: number = Math.max(-180, towardMinimum);
  const high: number = Math.min(180, towardMaximum);
  if (profile.to < low || high < profile.to)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "profile.to",
      value: profile.to,
      feasible: { kind: "range", minimum: low, maximum: high, unit: "deg" },
      reason: `the stroke leaves the supported travel from ${hinge.id}'s current ${base} degrees`,
      fix: "keep the displacement within the feasible swing",
    }, context.offset + profile.end);
  const articulation: string = hinge.id;
  // A relative displacement to an admitted stop can round on subtraction.
  // The physical stop is the absolute angle the prop declared.
  const finish: number = profile.to === towardMinimum
    ? minimum!
    : profile.to === towardMaximum
      ? maximum!
      : base + profile.to;
  const keys: [
    AutoMovieEngineMotionKeyCurve.IStopKey,
    AutoMovieEngineMotionKeyCurve.IStopKey,
    ...AutoMovieEngineMotionKeyCurve.IStopKey[],
  ] = [
    { type: "stop", time: profile.start, value: base },
    { type: "stop", time: profile.end, value: finish },
  ];
  if (held < profile.start) keys.unshift({ type: "stop", time: held, value: base });
  if (profile.end < end) keys.push({ type: "stop", time: end, value: finish });
  const [firstStop, secondStop, ...laterStops] = keys;
  const travel: IAutoMovieMotionHumanPreparedCurve = {
    ...prepareHumanCurve({ type: "scalar", keys }),
    stops: [
      firstStop.value,
      secondStop.value,
      ...laterStops.map(({ value }) => value),
    ],
  };
  const read: (time: number) => number = prepareReadPreparedScalar(travel);
  const root: IAutoMovieRigidTransform = reader.frame(context.offset + held);
  const place: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
    AutoMovieEngineRigidTransform.prepareCompose(root);
  const project: NonNullable<typeof contact.articulated> = contact.articulated;
  const enteredModel: ReturnType<typeof readHumanObjectArticulation> = readHumanObjectArticulation(prop, {
    ...state,
    [articulation]: base,
  });
  const warnings: IAutoMovieMotionError[] = (enteredModel.warnings ?? []).map(
    (source: IAutoMovieArchetypeError): IAutoMovieMotionError => modelFinding(source, film),
  );
  if (!enteredModel.success) return {
    success: false, value: null, errors: enteredModel.errors.map(
      (source: IAutoMovieArchetypeError): IAutoMovieMotionError => modelFinding(source, film),
    ), warnings,
  };
  const initial: NonNullable<typeof enteredModel.value> = enteredModel.value;
  function modelFinding(source: IAutoMovieArchetypeError, at: number): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: source.kind === "parameter" ? "parameter" : "affordance",
      axis: source.axis,
      value: source.value,
      feasible: source.feasible,
      reason: source.reason,
      fix: source.fix,
      source,
    }, source.location?.filmTime ?? at, source.location?.point, source.severity);
  }
  const initialSite: IAutoMovieAffordance | undefined = contact.posed(
    initial.affordances,
  );
  if (initialSite === undefined || initial.shapes === undefined)
    return { ...hingeTarget(target.site, film), warnings };
  function frameOf(site: IAutoMovieAffordance): IAutoMovieRigidTransform {
    return place({
      position: site.frame.translation,
      rotation: site.frame.rotation,
    });
  }
  const first: IAutoMovieRigidTransform = frameOf(initialSite);
  const posed: IAutoMovieMotionHumanPropReader = {
    ...reader,
    prop: { ...prop, affordances: initial.affordances, shapes: initial.shapes },
    frame: (): IAutoMovieRigidTransform => root,
    prepareSite: (): ReturnType<NonNullable<typeof reader.prepareSite>> =>
      (): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => ({ success: true, value: first }),
    // The posed reader holds its site still; it offers no live batch read.
    prepareSites: undefined,
  };
  const side: AutoMovieHumanSide = effector.side;
  const gripContext: IAutoMovieMotionHumanActionContext = {
    ...context,
    prop: (name: string): IAutoMovieMotionHumanPropReader =>
      name === subject ? posed : context.prop(name),
  };
  const grip: ReturnType<typeof prepareHumanGripOnAt> = prepareHumanGripOnAt(
    gripContext, context.body, { subject, affordance: target.site, side, bend: first.position }, film,
  );
  warnings.push(...(grip.warnings ?? []));
  if (!grip.success) return { ...grip, warnings };
  const grasped: ReturnType<typeof grip.value> = grip.value(film);
  warnings.push(...(grasped.warnings ?? []));
  if (!grasped.success) return { ...grasped, warnings };
  const grasp: typeof grasped.value = grasped.value;
  const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(first)(
    {
      position: grasp.goal.point,
      rotation: grasp.goal.rotation!,
    },
  );
  const underlay: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(held);
  warnings.push(...(underlay.warnings ?? []));
  if (!underlay.success) return { ...underlay, warnings };
  const posture: IAutoMovieMotionHumanPosture = underlay.value;
  const entered: IAutoMovieRigidTransform = prepareHumanPostureLinkFrame(context.body, `${side}Hand`)(
    posture,
  );
  const elbow: IAutoMovieVector3 = prepareHumanPostureLinkFrame(context.body, `${side}LowerArm`)(
    posture,
  ).position;
  const input: IAutoMovieMotionHumanPreparedInput = {
    name: `grip.drive.${side}:${subject}:${target.site}`,
    target,
  };
  // The steepest slope of the quintic share is 15/8. Fit and check the arm
  // over angular stations no farther apart than the film's attitude bound.
  const spans: number = Math.max(
    1,
    Math.ceil(
      (15 / 8) * Math.abs(profile.to) / AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
    ),
  );
  const times: readonly number[] = [...new Set([
    held,
    ...Array.from({ length: spans + 1 }, (_: unknown, i: number): number =>
      i === spans ? profile.end : profile.start + ((profile.end - profile.start) * i) / spans,
    ),
    end,
  ])];
  const final: ReturnType<typeof frameAtTravel> = profile.to === 0 ? { success: true as const, value: first } : frameAtTravel(finish, profile.end);
  if (!final.success) return { ...final, warnings };
  const last: IAutoMovieRigidTransform = final.value;
  const { start: strokeStart, end: strokeEnd, to: displacement } = profile;
  function frameAtTravel(value: number, time: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    const errors: IAutoMovieMotionError[] = [];
    const site: IAutoMovieAffordance | undefined = project({
      ...state,
      [articulation]: value,
    }, (finding: IAutoMovieArchetypeError): void => {
      const located: IAutoMovieMotionError = modelFinding(finding, context.offset + time);
      if (finding.severity === "warning") warnings.push(located);
      else errors.push(located);
    });
    if (errors.length > 0) return { success: false, value: null, errors };
    if (site === undefined) return hingeTarget(handle!.id, context.offset + time);
    return { success: true, value: frameOf(site) };
  }
  function station(time: number): IAutoMovieResult<IStation, IAutoMovieMotionError, null> {
    if (time <= strokeStart || displacement === 0) return { success: true, value: { time, frame: first, posture } };
    if (time >= strokeEnd) return { success: true, value: { time, frame: last, posture } };
    const frame: ReturnType<typeof frameAtTravel> = frameAtTravel(read(time), time);
    return frame.success ? { ...frame, value: { time, frame: frame.value, posture } } : frame;
  }
  function heldKey({ time, frame }: IStation): IHumanLimbKey {
    return {
      type: time === held || time === end ? "stop" : "pass",
      time,
      pose: context.entry.pose,
      frame,
      goal: {
        point: wrist.position,
        rotation: wrist.rotation,
        bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(elbow),
        reach: "exact",
        contact: grasp.goal.contact!,
        freedom: { type: "fixed" },
      },
    };
  }
  function entryKey(time: number, frame?: IAutoMovieRigidTransform): IHumanLimbKey {
    const local: IAutoMovieRigidTransform = frame === undefined
      ? entered
      : AutoMovieEngineRigidTransform.prepareRelative(frame)(entered);
    return {
      type: "stop",
      time,
      pose: context.entry.pose,
      ...(frame === undefined ? {} : { frame }),
      goal: {
        point: local.position,
        rotation: local.rotation,
        bend: frame === undefined
          ? elbow
          : AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(elbow),
      },
    };
  }
  const trackProps: Pick<Parameters<typeof prepareHumanLimbTrackResult>[0], "body" | "limb" | "command" | "work"> = {
    body: context.body,
    limb: `${side}Arm`,
    command: "AutoMovieMotionHumanGrip.drive",
    ...(context.work === undefined ? {} : { work: context.work }),
  };
  const keysAt: readonly ReturnType<typeof station>[] = times.map(station);
  const between: readonly ReturnType<typeof station>[] = times.slice(1).map((to: number, i: number): ReturnType<typeof station> => station((times[i]! + to) / 2));
  const stationErrors: readonly IAutoMovieMotionError[] = [...keysAt, ...between].flatMap(
    (sample: ReturnType<typeof station>): readonly IAutoMovieMotionError[] => sample.success ? [] : sample.errors,
  );
  if (stationErrors.length !== 0) return { success: false, value: null, errors: stationErrors, warnings };
  const stations: readonly IStation[] = keysAt.flatMap(
    (sample: ReturnType<typeof station>): readonly IStation[] => sample.success ? [sample.value] : [],
  );
  const approach: IHumanLimbKey[] = [];
  if (start < held) {
    const opening: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> =
      reader.prepareSite(target.site)(context.offset + start);
    warnings.push(...(opening.warnings ?? []));
    if (!opening.success) return { success: false, value: null, errors: opening.errors, warnings };
    approach.push(entryKey(start, opening.value));
  }
  const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    ...trackProps,
    start,
    end: back === undefined ? duration : end,
    input: input.name,
    keys: [
      ...approach,
      ...stations.map(heldKey),
    ],
  });
  warnings.push(...(fitted.warnings ?? []));
  if (!fitted.success) return { ...fitted, warnings };
  const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const checked: ReturnType<typeof verifyHumanDrivenGripKeys> = verifyHumanDrivenGripKeys({
    body: context.body,
    track,
    hand: `${side}Hand`,
    keys: [
      ...stations,
      ...between.flatMap((sample) => sample.success ? [sample.value] : []),
    ],
    point: AutoMovieEngineRigidTransform.prepareLocalPoint(first)(
      grasp.target.point,
    ),
    contact: grasp.goal.contact!,
    rotation: wrist.rotation,
  }, context.offset);
  warnings.push(...(checked.warnings ?? []));
  if (!checked.success) return { ...checked, warnings };
  const arm: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track],
    inputs: [input],
  });
  const release: Instant | undefined = back === undefined
    ? undefined
    : props.holdEnd;
  const returning: IAutoMovieMotionHumanPreparedLimb[] = [];
  if (back !== undefined) {
    // Once the grip releases, another action may move the prop independently.
    const wristAtRelease: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(last)(
      wrist,
    );
    const withdrawn: ReturnType<typeof prepareHumanLimbTrackResult> =
      prepareHumanLimbTrackResult({
        ...trackProps,
        start: end,
        end: back,
        keys: [
          {
            type: "stop",
            time: end,
            pose: context.entry.pose,
            goal: {
              point: wristAtRelease.position,
              rotation: wristAtRelease.rotation,
              bend: elbow,
            },
          },
          entryKey(back),
        ],
      });
    warnings.push(...(withdrawn.warnings ?? []));
    if (!withdrawn.success) return { ...withdrawn, warnings };
    returning.push(withdrawn.value);
  }
  const closure: ReturnType<typeof AutoMovieMotionHumanHand.close<Instant>> = AutoMovieMotionHumanHand.close(
    { ...gripContext, beneath: [arm] },
    {
      phases: props.phases,
      side,
      target,
      start: props.time,
      ...(release === undefined ? {} : { end: release }),
    },
  );
  if (!closure.success)
    return warnings.length === 0 ? closure : { ...closure, warnings: [...warnings, ...(closure.warnings ?? [])] };
  warnings.push(...(closure.warnings ?? []));
  const value: ReturnType<typeof joinHumanParts> = joinHumanParts([
    arm,
    closure.value,
    AutoMovieMotionHumanSlot.claim(context, {
      phases: props.phases,
      entity: subject,
      site: target.site,
      role: "grip",
      side,
      start: props.time,
      end: release ?? "after",
    }),
    prepareHumanPart({
      tracks: returning,
      events: [
        { name: "drive", time: held },
        { name: "driven", time: end },
      ],
      drives: [{ prop: subject, articulation, travel }],
    }),
  ]);
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
