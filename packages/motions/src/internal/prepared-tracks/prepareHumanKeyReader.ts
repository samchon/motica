import { AutoMovieEngineMotionKeyCurve as Curve } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanKeyTrack } from "./IHumanKeyTrack";
import { admitHumanKeyCurve } from "./admitHumanKeyCurve";

/** Bind the authored track's value lanes before encoding display coefficients. */
export function prepareHumanKeyReader(
  channel: IHumanKeyTrack,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<(t: number) => readonly number[], IAutoMovieMotionError, null> {
  if (channel.type === "scalar") {
    const scalar: ReturnType<typeof admitHumanKeyCurve<Curve.IPrepared>> = admitHumanKeyCurve(
      Curve.prepare(channel.keys, {
        angle: channel.angle === true,
        peak: false,
      }),
      context,
    );
    if (!scalar.success) return scalar;
    return { ...scalar, value: (t: number): readonly number[] => [scalar.value.at(t)] };
  }
  if (channel.type === "vector") {
    const vector: ReturnType<typeof admitHumanKeyCurve<Curve.IPreparedVector>> = admitHumanKeyCurve(
      Curve.prepareVector(channel.keys, { peak: false }),
      context,
    );
    if (!vector.success) return vector;
    return { ...vector, value: (t: number): readonly number[] => {
      const v: IAutoMovieVector3 = vector.value.at(t);
      return [v.x, v.y, v.z];
    } };
  }
  const rotation: ReturnType<typeof admitHumanKeyCurve<Curve.IPreparedRotation>> = admitHumanKeyCurve(
    Curve.prepareRotation(channel.keys),
    context,
  );
  if (!rotation.success) return rotation;
  return { ...rotation, value: (t: number): readonly number[] => {
    const q: IAutoMovieQuaternion = rotation.value.at(t);
    return [q.x, q.y, q.z, q.w];
  } };
}
