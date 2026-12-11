import {
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanLiveFrameReader } from "../reference-frames/IHumanLiveFrameReader";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import type { IHumanBalanceAppliedForce } from "./IHumanBalanceAppliedForce";

import type { ForceRead } from "./ForceRead";

/**
 * The forces a leaned-into force applies to the body at a second.
 */
export function prepareHumanBalanceForces(
  context: IAutoMovieMotionHumanActionContext,
  force: IAutoMovieMotionHumanBalance.IForce,
  opening: number = 0,
): IAutoMovieResult<(t: number, posture: IAutoMovieMotionHumanPosture) => ForceRead, IAutoMovieMotionError, null> {
  function prepareFrame(
    target: IAutoMovieMotionFrameTarget,
  ): IAutoMovieResult<IHumanLiveFrameReader, IAutoMovieMotionError, null> {
    return readHumanValidation(context, (): IHumanLiveFrameReader => prepareLiveHumanFrame(context, target), opening);
  }
  if (force.type === "force") {
    const at: ReturnType<typeof prepareFrame> = prepareFrame(force.at);
    if (!at.success) return at;
    return { ...at, value: (t: number, posture: IAutoMovieMotionHumanPosture): ForceRead => {
      const point: ReturnType<IHumanLiveFrameReader["at"]> = at.value.at((): IAutoMovieMotionHumanPosture => posture, t);
      return point.success
        ? { ...point, value: [{ force: force.newtons, at: point.value.position }] }
        : point;
    } };
  }
  if (force.type === "weight") {
    const each: number =
      (force.share *
        context.body.massModel.mass *
        AutoMovieEngineGravity.STANDARD) /
      Math.max(1, force.at.length);
    const frames: IHumanLiveFrameReader[] = [];
    for (const target of force.at) {
      const frame: ReturnType<typeof prepareFrame> = prepareFrame(target);
      if (!frame.success) return frame;
      frames.push(frame.value);
    }
    const load: IAutoMovieVector3 = { x: 0, y: -each, z: 0 };
    return { success: true, value: (t: number, posture: IAutoMovieMotionHumanPosture): ForceRead => {
      const applied: IHumanBalanceAppliedForce[] = [];
      const warnings: IAutoMovieMotionError[] = [];
      for (const frame of frames) {
        const point: ReturnType<IHumanLiveFrameReader["at"]> = frame.at((): IAutoMovieMotionHumanPosture => posture, t);
        if (!point.success) return withContactWarnings(point, { warnings });
        warnings.push(...(point.warnings ?? []));
        applied.push({ force: load, at: point.value.position });
      }
      return { success: true, value: applied, ...(warnings.length ? { warnings } : {}) };
    } };
  }
  const held: ReturnType<typeof prepareFrame> = prepareFrame(force.through);
  if (!held.success) return held;
  const root: ReturnType<typeof prepareFrame> = prepareFrame({
    type: "root",
    entity: force.subject,
  });
  if (!root.success) return root;
  const person: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding(context, force.subject, opening);
  if (!person.success) return person;
  const load: number = person.value.body.massModel.mass * AutoMovieEngineGravity.STANDARD;
  return { success: true, value: (t: number, posture: IAutoMovieMotionHumanPosture): ForceRead => {
    const grip: ReturnType<IHumanLiveFrameReader["at"]> = held.value.at((): IAutoMovieMotionHumanPosture => posture, t);
    if (!grip.success) return grip;
    const body: ReturnType<IHumanLiveFrameReader["at"]> = root.value.at((): IAutoMovieMotionHumanPosture => posture, t);
    if (!body.success) return withContactWarnings(body, grip);
    const through: IAutoMovieVector3 = grip.value.position;
    const partner: IAutoMovieVector3 = body.value.position;
    const line: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      through,
      partner,
    );
    const drop: number = Math.max(Math.abs(line.y), 1e-3);
    return withContactWarnings({ success: true, value: [
      {
        force: AutoMovieEngineVector3.scale(line, load / drop),
        at: through,
      },
    ] }, grip, body);
  } };
}
