import { AutoMovieEngineRigidCarrierSample } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import type { IHumanMountOffSupportsFrame } from "./IHumanMountOffSupportsFrame";
import type { HumanMountOffSupportsRead } from "./HumanMountOffSupportsRead";
import { prepareHumanMountOffSupportsFrame } from "./prepareHumanMountOffSupportsFrame";

/**
 * Read the named material when one is declared. A stationary interval is
 * borrowed only when the original rigid carrier proves the whole hold.
 */
export function prepareHumanMountOffSupportsMaterial(
  prop: IAutoMovieMotionHumanPropReader,
  name: string | undefined,
  start: number,
  release: number,
  world: IAutoMovieRigidTransform,
): IAutoMovieResult<IHumanMountOffSupportsFrame | undefined, IAutoMovieMotionError, null> {
  const read: HumanMountOffSupportsRead | undefined =
    name === undefined
      ? (film: number): ReturnType<HumanMountOffSupportsRead> =>
          readHumanValidation(undefined, (): IAutoMovieRigidTransform => prop.frame(film))
      : prop.prepareSite?.(name);
  if (read === undefined) return { success: true, value: undefined };
  const fixed: boolean =
    name === undefined &&
    (AutoMovieEngineRigidCarrierSample.holds(prop.prop)?.some(
      (hold: AutoMovieEngineRigidCarrierSample.IHold): boolean =>
        hold.contains(start) && hold.contains(start + release),
    ) ??
      false);
  return prepareHumanMountOffSupportsFrame(
    read, start, release, world, fixed,
  );
}
