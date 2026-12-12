import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionKeyCurve as Curve } from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IAutoMovieEngineMotionKeyChannelRotation as Rotation } from "../../../motion/IAutoMovieEngineMotionKeyChannelRotation";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { dot as dotQuaternion } from "../../rotation/quaternion/dot";
import { normalize as normalizeQuaternion } from "../../rotation/quaternion/normalize";
import { create } from "../../vectors/vector3/create";
import type { IMotionKeyClock } from "../key-clock/IMotionKeyClock";
import type { IMotionKeyLocation } from "../key-clock/IMotionKeyLocation";
import type { IMotionKeyMeasure } from "../key-clock/IMotionKeyMeasure";
import { bindMotionKeyMeasure } from "../key-clock/bindMotionKeyMeasure";
import type { ICompiledMotionKeyChannel } from "./ICompiledMotionKeyChannel";
import type { IMotionKeySourcePaths } from "./IMotionKeySourcePaths";
import type { IRotationSpan } from "./IRotationSpan";
import { motionKeyRotationDomain } from "./motionKeyRotationDomain";
import { prepareRotationSpherical } from "./prepareRotationSpherical";
import { prepareRotationStop } from "./prepareRotationStop";
import { prepareRotationTwoKeyPass } from "./prepareRotationTwoKeyPass";

/**
 * Bind an aligned rotation curve to the shared clock.
 *
 * Stop arcs, stationary spans and certified two-key pass arcs supply
 * parent-frame radians per second.
 * The moving Godot cubic preserves the value across log-chart choices.
 */
export function prepareMotionKeyRotation(
  clock: IMotionKeyClock,
  channel: Rotation,
  paths: IMotionKeySourcePaths,
):
  | ICompiledMotionKeyChannel<
      IAutoMovieQuaternion,
      IAutoMovieVector3 | undefined,
      Curve.IPreparedRotation
    >
  | IKernelRefusal<"domain"> {
  const values: IAutoMovieQuaternion[] = [];
  for (const [i, value] of channel.values.entries()) {
    const scale: number = Math.max(
      Math.abs(value.x),
      Math.abs(value.y),
      Math.abs(value.z),
      Math.abs(value.w),
    );
    // A zero or infinite quaternion names no direction.
    if (scale === 0 || scale === Infinity)
      return motionKeyRotationDomain(paths.value(i), scale);
    const unit: IAutoMovieQuaternion =
      normalizeQuaternion(value);
    const previous: IAutoMovieQuaternion | undefined = values.at(-1);
    values.push(
      previous !== undefined &&
        dotQuaternion(previous, unit) < 0
        ? { x: -unit.x, y: -unit.y, z: -unit.z, w: -unit.w }
        : unit,
    );
  }
  const spans: IRotationSpan[] = [];
  for (const [i, h] of clock.spans.entries()) {
    const a: IAutoMovieQuaternion = values[i]!;
    const b: IAutoMovieQuaternion = values[i + 1]!;
    if (
      channel.interpolation[i]!.type === "stop" &&
      channel.interpolation[i + 1]!.type === "stop"
    ) {
      spans.push(prepareRotationStop(a, b, h));
      continue;
    }
    const behind: IAutoMovieQuaternion = values[i - 1] ?? a;
    const ahead: IAutoMovieQuaternion = values[i + 2] ?? b;
    if ([behind, b, ahead].every((q: IAutoMovieQuaternion): boolean =>
      q.x === a.x && q.y === a.y && q.z === a.z && q.w === a.w,
    )) {
      spans.push({
        restsAtEnds: true,
        at: (): IAutoMovieQuaternion => ({ ...a }),
        rate: (): IAutoMovieVector3 => create(),
        peak: 0,
        speedBound: 0,
      });
      continue;
    }
    const value: IRotationSpan["at"] | undefined = prepareRotationSpherical(
      behind,
      a,
      b,
      ahead,
      clock.spans[i - 1],
      h,
      clock.spans[i + 1],
    );
    if (value === undefined)
      return motionKeyRotationDomain(paths.value(i + 1), clock.times[i + 1]!);
    const span: IRotationSpan = {
      restsAtEnds: false,
      at: value,
      rate: undefined,
      peak: undefined,
      speedBound: undefined,
    };
    spans.push(
      values.length === 2 &&
        channel.interpolation[i]!.type === "pass" &&
        channel.interpolation[i + 1]!.type === "pass"
        ? prepareRotationTwoKeyPass(a, b, h, span)
        : span,
    );
  }
  const measure: IMotionKeyMeasure<
    IAutoMovieQuaternion,
    IAutoMovieVector3 | undefined
  > = {
    value: (at: IMotionKeyLocation): IAutoMovieQuaternion =>
      at.type === "inside"
        ? spans[at.segment]!.at(at.share)
        : { ...values[at.key]! },
    rate: (
      at: IMotionKeyLocation,
      incoming: boolean,
    ): IAutoMovieVector3 | undefined => {
      if (at.type === "inside") return spans[at.segment]!.rate?.(at.share);
      if (at.type === "hold") return create();
      const index: number = incoming ? at.key - 1 : at.key;
      const span: IRotationSpan | undefined = spans[index];
      if (span === undefined) return create();
      return span.restsAtEnds ? create() : undefined;
    },
  };
  const segments: readonly Curve.ISegment[] = Object.freeze(
    spans.map((span: IRotationSpan, i: number): Curve.ISegment =>
      Object.freeze({
        start: clock.times[i]!,
        end: clock.times[i + 1]!,
        speedBound: span.speedBound,
      }),
    ),
  );
  return {
    ...measure,
    prepared: Object.freeze({
      type: "rotation",
      times: clock.times,
      segments,
      peak: (index: number): number | undefined => spans[index]?.peak,
      ...bindMotionKeyMeasure(clock, measure),
    }),
  };
}
