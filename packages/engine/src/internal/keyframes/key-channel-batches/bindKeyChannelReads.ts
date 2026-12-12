import type { IAutoMovieResult } from "@automovie/interface";
import type {
  AutoMovieEngineMotionKeyChannels,
} from "../../../motion/AutoMovieEngineMotionKeyChannels";
import type { IAutoMovieEngineKernelError } from "../../../motion/IAutoMovieEngineKernelError";
import { describeKernelRefusal } from "../../validation-shared/describeKernelRefusal";
import type { IMotionKeyClock } from "../key-clock/IMotionKeyClock";
import type { IMotionKeyLocation } from "../key-clock/IMotionKeyLocation";
import type { CompiledKeyChannel } from "./CompiledKeyChannel";
import type { IKeyChannelDemand } from "./IKeyChannelDemand";
import type { IKeyChannelMeasures } from "./IKeyChannelMeasures";
import type { IKeyChannelSlot } from "./IKeyChannelSlot";
import type { KeyChannelRate } from "./KeyChannelRate";
import type { KeyChannelValue } from "./KeyChannelValue";

/**
 * Bind fixed selections to one shared locate per read.
 *
 * Each selected channel evaluates only its demanded measures once, shared by
 * repeated selections. Unique value selections write straight into the
 * returned array, as SciPy evaluates each component into its output slot
 * after locating a shared interval (e29dcb6, BSD-3-Clause,
 * `scipy/interpolate/_ppoly.pyx`, `evaluate`).
 */
export function bindKeyChannelReads(
  locate: IMotionKeyClock["locate"],
  channels: readonly CompiledKeyChannel[],
  selections: readonly AutoMovieEngineMotionKeyChannels.IReadSelection[],
): IAutoMovieResult<(t: number) => readonly unknown[], IAutoMovieEngineKernelError<"channel">, null> {
  if (selections.length === 0)
    return { success: true, value: (): readonly unknown[] => [] };
  const indexByChannel: number[] = new Array<number>(channels.length).fill(-1);
  const plan: IKeyChannelDemand[] = [];
  const slots: IKeyChannelSlot[] = [];
  const errors: IAutoMovieEngineKernelError<"channel">[] = [];
  for (const [i, { channel, demand }] of selections.entries()) {
    if (
      !Number.isInteger(channel) ||
      channel < 0 ||
      channel >= channels.length
    ) {
      errors.push(describeKernelRefusal({
        success: false,
        type: "channel",
        axis: `selections[${i}].channel`,
        value: channel,
        feasible:
          channels.length === 0
            ? null
            : {
                type: "range",
                minimum: 0,
                maximum: channels.length - 1,
                unit: "channel index",
              },
        fix: "Select an available channel by its zero-based integer index.",
      }));
      continue;
    }
    let index: number = indexByChannel[channel]!;
    if (index < 0) {
      index = plan.length;
      indexByChannel[channel] = index;
      plan.push({
        reader: channels[channel]!,
        value: false,
        outgoing: false,
        incoming: false,
      });
    }
    const row: IKeyChannelDemand = plan[index]!;
    row.value ||= demand === "value" || demand === "sample";
    row.outgoing ||= demand === "rate" || demand === "sample";
    row.incoming ||= demand === "incomingRate";
    slots.push({ index, demand });
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  // With one value per channel, the first-demand order is the output order.
  if (
    plan.length === slots.length &&
    slots.every(({ demand }: IKeyChannelSlot): boolean => demand === "value")
  )
    return {
      success: true,
      value: (t: number): readonly KeyChannelValue[] => {
        const at: IMotionKeyLocation = locate(t);
        return plan.map(({ reader }: IKeyChannelDemand): KeyChannelValue => reader.value(at));
      },
    };
  return {
    success: true,
    value: (t: number): readonly unknown[] => {
      const at: IMotionKeyLocation = locate(t);
      const reads: IKeyChannelMeasures[] = plan.map(
        (entry: IKeyChannelDemand): IKeyChannelMeasures => {
          const shared: boolean = at.type !== "key";
          const outgoing: KeyChannelRate =
            entry.outgoing || (entry.incoming && shared)
              ? entry.reader.rate(at, false)
              : undefined;
          return {
            value: entry.value ? entry.reader.value(at) : undefined,
            outgoing,
            incoming: entry.incoming
              ? shared
                ? outgoing
                : entry.reader.rate(at, true)
              : undefined,
          };
        },
      );
      return slots.map(({ index, demand }: IKeyChannelSlot): unknown => {
        const row: IKeyChannelMeasures = reads[index]!;
        switch (demand) {
          case "value":
            return row.value;
          case "rate":
            return row.outgoing;
          case "incomingRate":
            return row.incoming;
          case "sample":
            return { value: row.value, rate: row.outgoing };
        }
      });
    },
  };
}
