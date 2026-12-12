import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyPushed,
} from "@automovie/interface";

import { measureCustodyPush } from "../prop-custody/measureCustodyPush";

/**
 * Estimate handle force, trunk lean and walking speed on level ground.
 */
export function custodyMeasurePush(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IMeasurePush,
): IAutoMovieResult<IAutoMovieMotionHumanCustodyPushed, IAutoMovieMotionError, null> {
  const measured: ReturnType<typeof measureCustodyPush> = measureCustodyPush(
    context,
    props,
  );
  return measured.success ? { ...measured, value: measured.value.effort } : measured;
}
