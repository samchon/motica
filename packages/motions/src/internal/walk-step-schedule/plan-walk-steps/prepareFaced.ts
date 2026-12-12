import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanWalkFacing,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWalkStepsFootprintsHeading } from "../../walk-footprints/IWalkStepsFootprintsHeading";
import { prepareWalkTurn } from "../../walk-footprints/prepareWalkTurn";
import { unwrap } from "./unwrap";
import { createHumanRangeRefusal } from "../../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * The heading faced at a floor point, nearest the starting heading.
 */
export function prepareFaced(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  facing: IAutoMovieMotionHumanWalkFacing.IFacing,
  yaw: number,
): IAutoMovieResult<(point: IAutoMovieVector3, time: number) => number, IAutoMovieMotionError, null> {
  if (facing.type === "yaw") {
    const faced: number = unwrap(facing.yaw, yaw);
    if ((facing.keys?.length ?? 0) === 0) return { success: true, value: (): number => faced };
    const knots: IWalkStepsFootprintsHeading[] = [{ time: 0, yaw: faced }];
    for (const [i, key] of facing.keys!.entries()) {
      const previous: IWalkStepsFootprintsHeading = knots[knots.length - 1]!;
      if (!(key.time > previous.time))
        return createHumanRangeRefusal(`facing.keys[${i}].time`, key.time, {
          kind: "range", minimum: previous.time, maximum: null, open: "minimum", unit: "s",
        }, (finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
          humanValidationFailure(context, [finding]));
      knots.push({ time: key.time, yaw: unwrap(key.yaw, previous.yaw) });
    }
    const read: (t: number) => number = prepareWalkTurn(knots);
    return { success: true, value: (_point: IAutoMovieVector3, time: number): number => read(time) };
  }
  const { toward }: typeof facing = facing;
  const turn: number = facing.turn ?? 0;
  return {
    success: true,
    value: ({ x, z }: IAutoMovieVector3): number => unwrap(
        (Math.atan2(toward.x - x, toward.z - z) * 180) / Math.PI + turn,
        yaw,
      ),
  };
}
