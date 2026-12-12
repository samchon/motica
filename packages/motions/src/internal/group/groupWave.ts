import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanGroup,
  IAutoMovieResult,
} from "@automovie/interface";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";


/**
 * Time a stadium wave: when each seated member rises, peaks and sits.
 */
export function groupWave(
  props: IAutoMovieMotionHumanGroup.IWave,
): IAutoMovieResult<readonly IAutoMovieMotionHumanGroup.IRaised[], IAutoMovieMotionError, null> {
  const admittedSpeed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("speed", props.speed ?? 12, {
    kind: "range", minimum: 0, maximum: null, unit: "m/s", open: "minimum",
  });
  if (!admittedSpeed.success) return admittedSpeed;
  const admittedWidth: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("width", props.width ?? 9, {
    kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
  });
  if (!admittedWidth.success) return admittedWidth;
  const speed: number = admittedSpeed.value;
  const width: number = admittedWidth.value;
  const duration: number = width / speed;
  const midpoint: number = duration / 2;
  const raised: IAutoMovieMotionHumanGroup.IRaised[] = props.ensemble.members.map(
    (
      member: IAutoMovieMotionHumanEnsemble.IMember,
    ): IAutoMovieMotionHumanGroup.IRaised => {
      const distance: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(member.place.at, props.from),
        props.direction,
      );
      const rise: number = props.time + Math.max(0, distance) / speed;
      return {
        member: member.index,
        rise,
        peak: rise + midpoint,
        down: rise + duration,
      };
    },
  );
  return { success: true, value: raised };
}
