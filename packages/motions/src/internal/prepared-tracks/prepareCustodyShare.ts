import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanHelmetApproach } from "../apparel/overhead/prepareHumanHelmetApproach";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IShareApproach } from "./prepare-custody-share/IShareApproach";
import type { IShareBinding } from "./prepare-custody-share/IShareBinding";
import type { IShareCourse } from "./prepare-custody-share/IShareCourse";
import type { IShareFitKey } from "./prepare-custody-share/IShareFitKey";
import type { IShareHands } from "./prepare-custody-share/IShareHands";
import type { IShareHolder } from "./prepare-custody-share/IShareHolder";
import type { IShareKey } from "./prepare-custody-share/IShareKey";
import type { IShareWornCapture } from "./prepare-custody-share/IShareWornCapture";
import { bindHand } from "./prepare-custody-share/bindHand";
import { holderWindows } from "./prepare-custody-share/holderWindows";
import { pathKeys } from "./prepare-custody-share/pathKeys";
import { handTimes } from "./prepare-custody-share/handTimes";
import { prepareCourse } from "./prepare-custody-share/prepareCourse";
import { prepareHand } from "./prepare-custody-share/prepareHand";
import { prepareShareRecourse } from "./prepare-custody-share/prepareShareRecourse";

/** Prepare the shared load on its complete grip window and return the authored findings. */
export function prepareCustodyShareResult<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IShare<Instant>,
  capture?: IShareWornCapture,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const keyed: ReturnType<typeof pathKeys> = pathKeys(props, context.offset);
  if (!keyed.success) return keyed;
  const path: readonly IShareKey[] = keyed.value;
  const warnings: IAutoMovieMotionError[] = [...(keyed.warnings ?? [])];
  function decline(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return warnings.length === 0
      ? failure
      : { ...failure, warnings: [...warnings, ...(failure.warnings ?? [])] };
  }
  const read: IAutoMovieResult<IAutoMovieMotionHumanPropReader, IAutoMovieMotionError, null> =
    capture === undefined
      ? readHumanPropBinding(context, props.prop)
      : { success: true, value: capture.model };
  if (!read.success) return decline(read);
  warnings.push(...(read.warnings ?? []));
  const model: IAutoMovieMotionHumanPropReader = read.value;
  if (
    model.prop.fixed === true ||
    model.prop.soft !== undefined ||
    model.prop.motion !== undefined ||
    (capture === undefined &&
      (model.prop.worn !== undefined || model.prop.mounted !== undefined))
  )
    return decline(refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "the shared path needs a free rigid prop",
      fix: "name a movable rigid prop with no other placement owner",
    }, context.offset));
  const windows: ReturnType<typeof holderWindows> = holderWindows(
    context,
    props,
    model.prop.affordances ?? [],
    path,
  );
  if (!windows.success) return decline(windows);
  warnings.push(...(windows.warnings ?? []));
  const holders: readonly IShareHolder[] = windows.value;
  const local: readonly IShareHolder[] = holders.filter(
    ({ subject }: IShareHolder): boolean => subject === context.subject,
  );
  if (local.length === 0)
    return decline(refuseHumanMotion({
      kind: "participant",
      axis: "holders",
      value: context.subject,
      reason: "this performer has no hand in the shared hold",
      fix: "name one of this performer's hands or omit share from their act",
    }, context.offset));

  if (capture !== undefined &&
      (path[0]!.time !== capture.capture ||
        holders.length !== 2 ||
        local.length !== 2 ||
        holders.some(({ start, startsHeld, continues }: IShareHolder): boolean =>
          start !== capture.capture || startsHeld || !continues,
        )))
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "holders",
      value: capture.capture,
      reason: "a worn handoff starts its course with both hands closing together",
      fix: "start both retained grips and the rigid course at capture",
    }, context.offset + capture.capture));

  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context, props.phases.end);
  const traced: ReturnType<typeof prepareCourse> = prepareCourse(context, props, path, holders);
  if (!traced.success) return decline(traced);
  warnings.push(...(traced.warnings ?? []));
  const course: IShareCourse = traced.value;
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> | undefined =
    capture === undefined
      ? prepareAssembleHumanPosture(context.body)
      : undefined;
  const still: ReturnType<typeof beneath> | undefined = capture === undefined ? undefined : beneath(0);
  if (still?.success === false) return decline(still);
  warnings.push(...(still?.warnings ?? []));
  const courseKeys: Map<number, IAutoMovieRigidTransform> = new Map();
  function prepareKeys(
    postureAt: typeof beneath,
  ): IAutoMovieResult<IShareHands["at"], IAutoMovieMotionError, null> {
    const keys: Map<number, IShareFitKey> = new Map();
    const findings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const time of instants) {
      const posed: ReturnType<typeof beneath> = still ?? postureAt(time);
      if (still === undefined) findings.push(...(posed.warnings ?? []));
      if (!posed.success) {
        errors.push(...posed.errors);
        continue;
      }
      const posture: IAutoMovieMotionHumanPosture = posed.value;
      let frame: IAutoMovieRigidTransform | undefined = courseKeys.get(time);
      if (frame === undefined) {
        const placed: ReturnType<typeof course.at> = course.at(time, posture);
        findings.push(...(placed.warnings ?? []));
        if (!placed.success) {
          errors.push(...placed.errors);
          continue;
        }
        frame = placed.value;
        courseKeys.set(time, frame);
      }
      keys.set(time, { time, frame, pose: assemble?.(posture).pose ?? context.entry.pose, posture });
    }
    if (errors.length !== 0) return { success: false, value: null, errors, warnings: findings };
    return { success: true, value: (time: number): IShareFitKey => keys.get(time)!, warnings: findings };
  }
  const input: IAutoMovieMotionHumanPreparedInput = {
    name: `custody.share:${props.prop}`,
    target: { type: "root", entity: props.prop },
  };
  const approach: IShareApproach | undefined = capture === undefined
    ? undefined
    : {
        input: {
          name: `custody.share.approach:${props.prop}`,
          target: { type: "world", transform: capture.seated },
        },
        ...prepareHumanHelmetApproach(context, capture.seated, capture.capture),
      };
  const instants: Set<number> = new Set();
  for (const holder of local)
    for (const time of handTimes({ course: course.track, ...(approach === undefined ? {} : { approach }) }, holder))
      instants.add(time);
  const sampled: ReturnType<typeof prepareKeys> = prepareKeys(beneath);
  if (!sampled.success) return decline(sampled);
  warnings.push(...(sampled.warnings ?? []));
  const setup: IShareHands = {
    model,
    course: course.track,
    input,
    at: sampled.value,
    local,
    ...(approach === undefined ? {} : { approach }),
  };
  const attempted: readonly ReturnType<typeof bindHand>[] = local.map(
    (holder: IShareHolder) => {
      const released: boolean = local.some(
        (earlier: IShareHolder): boolean =>
          earlier.side === holder.side && earlier.startsHeld && earlier.end < holder.start,
      );
      return bindHand(
        context, setup, holder,
        released ? undefined : context.entry.holds[holder.side],
      );
    },
  );
  const bindingErrors: readonly IAutoMovieMotionError[] = attempted.flatMap((bound) => bound.success ? [] : bound.errors);
  warnings.push(...attempted.flatMap((bound) => bound.warnings ?? []));
  if (bindingErrors.length !== 0) return { success: false, value: null, errors: bindingErrors, warnings };
  const bindings: readonly IShareBinding[] = attempted.flatMap((bound) => bound.success ? [bound.value] : []);
  function hands(at: IShareHands["at"]): IAutoMovieResult<readonly IAutoMovieMotionHumanPreparedPart[], IAutoMovieMotionError, null> {
    const fitted: readonly ReturnType<typeof prepareHand>[] = local.map(
      (holder: IShareHolder, index: number) => prepareHand(context, props, { ...setup, at }, holder, bindings[index]!),
    );
    const errors: readonly IAutoMovieMotionError[] = fitted.flatMap((hand) => hand.success ? [] : hand.errors);
    const warnings: readonly IAutoMovieMotionError[] = fitted.flatMap((hand) => hand.warnings ?? []);
    return errors.length !== 0
      ? { success: false, value: null, errors, warnings }
      : { success: true, value: fitted.flatMap((hand) => hand.success ? [hand.value] : []), warnings };
  }
  const initial: ReturnType<typeof hands> = hands(setup.at);
  const held: ReturnType<typeof hands> = !initial.success && capture === undefined && initial.errors.every(({ kind }) => kind === "reach")
    ? prepareShareRecourse({ context, props, setup, bindings, hands, prepareKeys, initial })
    : initial;
  const findings: readonly IAutoMovieMotionError[] = [...warnings, ...(held.warnings ?? [])];
  if (!held.success) return { ...held, warnings: findings };
  const value: ReturnType<typeof joinHumanParts> = joinHumanParts([
    prepareHumanPart({
      inputs: [
        input,
        ...(approach === undefined ? [] : [approach.input]),
        ...(course.input === undefined || holders[0]!.subject !== context.subject
          ? [] : [course.input]),
      ],
      ...(approach === undefined ? {} : { defaults: approach.defaults }),
      tracks: holders[0]!.subject === context.subject ? [course.track] : [],
    }),
    ...held.value,
  ]);
  return { success: true, value, ...(findings.length === 0 ? {} : { warnings: findings }) };
}
