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

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { IHumanBalanceAppliedForce } from "./IHumanBalanceAppliedForce";

import type { ForceRead } from "./ForceRead";

/**
 * The forces a leaned-into force applies to the body at a second.
 */
export function prepareHumanBalanceForces(
  context: IAutoMovieMotionHumanActionContext,
  force: IAutoMovieMotionHumanBalance.IForce,
  before: (t: number) => IAutoMovieMotionHumanPosture,
  opening: number = 0,
): IAutoMovieResult<(t: number) => ForceRead, IAutoMovieMotionError, null> {
  function prepareFrame(
    target: IAutoMovieMotionFrameTarget,
  ): IAutoMovieResult<IHumanFrameReader, IAutoMovieMotionError, null> {
    return readHumanValidation(context, (): IHumanFrameReader => prepareHumanFrame(context, target)(before), opening);
  }
  if (force.type === "force") {
    const at: ReturnType<typeof prepareFrame> = prepareFrame(force.at);
    if (!at.success) return at;
    return { ...at, value: (t: number): ForceRead => {
      const point: ReturnType<IHumanFrameReader["at"]> = at.value.at(t);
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
    const frames: IHumanFrameReader[] = [];
    for (const target of force.at) {
      const frame: ReturnType<typeof prepareFrame> = prepareFrame(target);
      if (!frame.success) return frame;
      frames.push(frame.value);
    }
    const load: IAutoMovieVector3 = { x: 0, y: -each, z: 0 };
    return { success: true, value: (t: number): ForceRead => {
      const applied: IHumanBalanceAppliedForce[] = [];
      const warnings: IAutoMovieMotionError[] = [];
      for (const frame of frames) {
        const point: ReturnType<IHumanFrameReader["at"]> = frame.at(t);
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
  const load: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(context, (): number =>
    context.performer(force.subject).body.massModel.mass * AutoMovieEngineGravity.STANDARD, opening);
  if (!load.success) return load;
  return { success: true, value: (t: number): ForceRead => {
    const grip: ReturnType<IHumanFrameReader["at"]> = held.value.at(t);
    if (!grip.success) return grip;
    const body: ReturnType<IHumanFrameReader["at"]> = root.value.at(t);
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
        force: AutoMovieEngineVector3.scale(line, load.value / drop),
        at: through,
      },
    ] }, grip, body);
  } };
}
