import type { IAutoMovieResult } from "@automovie/interface";
import type {
  AutoMovieEngineMotionKeyChannels,
} from "../../../motion/AutoMovieEngineMotionKeyChannels";
import type {
  AutoMovieEngineMotionKeyCurve as Curve,
} from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import type { IAutoMovieEngineKernelError } from "../../../motion/IAutoMovieEngineKernelError";
import { describeKernelRefusal } from "../../validation-shared/describeKernelRefusal";
import type { IMotionKeyClock } from "../key-clock/IMotionKeyClock";
import type { IMotionKeySourcePaths } from "../key-segments/IMotionKeySourcePaths";
import { prepareMotionKeyRotation } from "../key-segments/prepareMotionKeyRotation";
import { prepareMotionKeyScalar } from "../key-segments/prepareMotionKeyScalar";
import { prepareMotionKeyVector } from "../key-segments/prepareMotionKeyVector";
import { prepareMotionKeyClock } from "../prepareMotionKeyClock";
import type { CompiledKeyChannel } from "./CompiledKeyChannel";
import { bindKeyChannelReads } from "./bindKeyChannelReads";

/** Prepare the shared clock and each channel's fixed coefficients and proofs. */
export function prepare<const Channels extends readonly AutoMovieEngineMotionKeyChannels.IChannel[]>(
  props: AutoMovieEngineMotionKeyChannels.IProps<Channels>,
): IAutoMovieResult<
  AutoMovieEngineMotionKeyChannels.IPrepared<Channels>,
  IAutoMovieEngineKernelError<AutoMovieEngineMotionKeyChannels.RefusalKind>,
  null
> {
  const clock = prepareMotionKeyClock(
    props.times,
    (i: number): string => `times[${i}]`,
    "times.length",
    props.channels.length > 0,
  );
  if (!clock.success)
    return { success: false, value: null, errors: [describeKernelRefusal(clock)] };
  const estimatePeak: boolean = props.peak ?? true;
  const channels: CompiledKeyChannel[] = [];
  const errors: IAutoMovieEngineKernelError<AutoMovieEngineMotionKeyChannels.RefusalKind>[] = [];
  for (const [i, channel] of props.channels.entries()) {
    const prefix: string = `channels[${i}]`;
    const expected: number = clock.value.times.length;
    const preceding: number = errors.length;
    for (const field of ["values", "interpolation"] as const) {
      const value: number = channel[field].length;
      if (value !== expected)
        errors.push(describeKernelRefusal({
          success: false,
          type: "count",
          value,
          axis: `${prefix}.${field}.length`,
          feasible: {
            type: "range",
            minimum: expected,
            maximum: expected,
            unit: "keys",
          },
          fix: "Supply one entry per key second.",
        }));
    }
    if (errors.length !== preceding) continue;
    const paths: IMotionKeySourcePaths = {
      value: (k: number): string => `${prefix}.values[${k}]`,
      interpolation: (k: number): string => `${prefix}.interpolation[${k}]`,
    };
    const compiled: CompiledKeyChannel | IKernelRefusal<Curve.RefusalKind> =
      channel.type === "scalar"
        ? prepareMotionKeyScalar(clock.value, channel, paths, estimatePeak)
        : channel.type === "vector"
          ? prepareMotionKeyVector(clock.value, channel, paths, estimatePeak)
          : prepareMotionKeyRotation(clock.value, channel, paths);
    if ("success" in compiled) errors.push(describeKernelRefusal(compiled));
    else channels.push(compiled);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const { times, locate }: IMotionKeyClock = clock.value;
  const prepared: AutoMovieEngineMotionKeyChannels.IPrepared<Channels> = {
    times,
    channels: Object.freeze(
      channels.map((channel: CompiledKeyChannel): AutoMovieEngineMotionKeyChannels.IPreparedChannel => channel.prepared),
    ) as AutoMovieEngineMotionKeyChannels.IPrepared<Channels>["channels"],
    prepareRead: <const Selections extends readonly AutoMovieEngineMotionKeyChannels.IReadSelection[]>(
      selections: Selections,
    ): IAutoMovieResult<
      (t: number) => AutoMovieEngineMotionKeyChannels.IReadResult<Channels, Selections>,
      IAutoMovieEngineKernelError<"channel">,
      null
    > => {
      const read = bindKeyChannelReads(locate, channels, selections);
      if (!read.success) return read;
      return {
        success: true,
        value: read.value as (t: number) => AutoMovieEngineMotionKeyChannels.IReadResult<Channels, Selections>,
      };
    },
  };
  return { success: true, value: Object.freeze(prepared) };
}
