import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AIM_ROLL_SINE } from "./AIM_ROLL_SINE";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { frameHumanSurface } from "./frameHumanSurface";
import { isHumanWorldFrameTree as isWorldTree } from "./isHumanWorldFrameTree";
import { prepareFrameTargetTransform } from "./prepareFrameTargetTransform";
import { readWorldFrameTarget } from "./readWorldFrameTarget";
import { squareHumanFrameVector } from "./squareHumanFrameVector";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Orient a frame toward its target with the roll guide projected across the aim. */
export function prepareAimedFrameTarget(
  performer: string,
  target: Extract<IAutoMovieMotionFrameTarget, { type: "aimed" }>,
  at: EntityStage,
  toward: EntityStage,
  roll: EntityStage,
): EntityStage {
  const allWorld: boolean =
    isWorldTree(target.at) && isWorldTree(target.toward) && isWorldTree(target.roll);
  return (binding: IEntityBinding): IEntityReader => {
    const source: IEntityReader = at(binding);
    const destination: IEntityReader = toward(binding);
    const rollSource: IEntityReader = roll(binding);
    const fixed: boolean = allWorld &&
      source.fixed !== undefined &&
      destination.fixed !== undefined &&
      rollSource.fixed !== undefined;
    const origin: HumanFrameAtResult = prepareFrameTargetTransform(
      binding.scope,
      source,
    );
    const aim: HumanFrameAtResult = prepareFrameTargetTransform(
      binding.scope,
      destination,
    );
    const guide: HumanFrameAtResult = prepareFrameTargetTransform(
      binding.scope,
      rollSource,
    );
    return readWorldFrameTarget((film, input): ReturnType<HumanFrameAtResult> => {
      const start: ReturnType<HumanFrameAtResult> = origin(film, input);
      if (!start.success) return start;
      const end: ReturnType<HumanFrameAtResult> = aim(film, input);
      if (!end.success) return withContactWarnings(end, start);
      const point: IAutoMovieVector3 = start.value.position;
      const direction: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        end.value.position,
        point,
      );
      if (AutoMovieEngineVector3.length(direction) === 0)
        return withContactWarnings(refuseHumanMotion({
          kind: "parameter",
          axis: "target.toward",
          value: target.toward,
          performer,
          reason: "the aim origin and destination coincide",
          fix: "give the aim a destination apart from its origin",
        }, fixed ? undefined : film), start, end);
      const y: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(direction);
      const rollFrame: ReturnType<HumanFrameAtResult> = guide(film, input);
      if (!rollFrame.success) return withContactWarnings(rollFrame, start, end);
      const rotation: IAutoMovieQuaternion = rollFrame.value.rotation;
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        rotation,
        { x: 0, y: 0, z: 1 },
      );
      const projected: IAutoMovieVector3 = squareHumanFrameVector(forward, y);
      if (AutoMovieEngineVector3.length(projected) < AIM_ROLL_SINE)
        return withContactWarnings(refuseHumanMotion({
          kind: "parameter",
          axis: "target.roll",
          value: target.roll,
          performer,
          reason: "the roll guide's +Z is parallel to the aim within the film angle refinement",
          fix: "give a roll guide whose +Z crosses the aim",
        }, fixed ? undefined : film), start, end, rollFrame);
      return withContactWarnings({
        ...rollFrame,
        value: frameHumanSurface(
          point,
          y,
          AutoMovieEngineVector3.normalize(projected),
        ),
      }, start, end);
    }, fixed ? performer : undefined);
  };
}
