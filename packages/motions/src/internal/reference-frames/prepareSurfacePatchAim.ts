import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionTargetPerson,
  IAutoMovieMotionTargetPoint,
  IAutoMovieMotionTargetShadow,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_TARGET_DEFAULTS } from "./HUMAN_TARGET_DEFAULTS";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { ORIGIN } from "./ORIGIN";
import { frameHumanSurface } from "./frameHumanSurface";
import {
  prepareFirstHumanBinding,
} from "./prepareFirstHumanBinding";
import { prepareHumanFramePosture } from "./prepareHumanFramePosture";
import {
  prepareResolveHumanTarget,
} from "./prepareResolveHumanTarget";
import {
  squareHumanFrameVector,
} from "./squareHumanFrameVector";

/**
 * Bind the authored aim on the first read and resolve it on the film clock.
 * Project up into its tangent plane and use forward when that projection vanishes.
 */
export function prepareSurfacePatchAim(
  context: IAutoMovieMotionHumanActionContext,
  target:
    | IAutoMovieMotionTargetPoint
    | IAutoMovieMotionTargetShadow
    | IAutoMovieMotionTargetPerson,
): EntityStage {
  const resolve = prepareFirstHumanBinding(() =>
    prepareResolveHumanTarget(context, target, HUMAN_TARGET_DEFAULTS.ahead),
  );
  const offset: number = context.offset;
  return (binding: IEntityBinding): IEntityReader => {
    const read = prepareHumanFramePosture(context, binding.before);
    return {
      shape: { type: "world", transform: ORIGIN },
      at: (film, input): ReturnType<IEntityReader["at"]> => {
        const aim: ReturnType<ReturnType<typeof prepareResolveHumanTarget>> = resolve()(
          film,
          read(film - offset, input),
        );
        if (!aim.success) return aim;
        const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          aim.value.normal,
        );
        const rise: IAutoMovieVector3 = squareHumanFrameVector(
          { x: 0, y: 1, z: 0 },
          normal,
        );
        const tangent: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.length(rise) > 1e-6
            ? rise
            : squareHumanFrameVector({ x: 0, y: 0, z: 1 }, normal),
        );
        return {
          ...aim,
          value: {
            type: "world",
            transform: frameHumanSurface(aim.value.point, normal, tangent),
          },
        };
      },
    };
  };
}
