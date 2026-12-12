import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanLean,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanBalanceShift } from "../balance-reading/prepareHumanBalanceShift";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import { unsupported as humanPhysicsUnsupported } from "../law/human-physics/unsupported";
import { prepareHumanTrunkPoseTip } from "./prepareHumanTrunkPoseTip";

/**
 * A bow: the trunk pitched by a share of a peak, and with the balance option
 * (`IAutoMovieMotionHumanBalance`, off by default) the hips moved back by the
 * balance shift solved once at the peak (humanBalanceShift) and
 * scaled between by the pitch's sine, the lever of the trunk's weight ahead
 * of the hips.
 * Parameter props: The body, the standing posture, the peak and the window.
 * Returns: The primitive, on the root and the trunk.
 * When the peak is not positive.
 */
export function humanTrunkPoseBow(
  props: IAutoMovieMotionHumanLean.IBow,
  window: IAutoMovieMotionHumanBalance.Window,
): IAutoMovieResult<IAutoMovieMotionHumanPrimitive, IAutoMovieMotionError, null> {
  if (props.peak <= 0) return refuseHumanMotion({
    kind: "parameter", axis: "peak", value: props.peak,
    feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "degrees" },
    reason: "a bow's peak pitch must be positive",
    fix: "give a forward pitch greater than zero",
  });
  if (window?.by === "trunk")
    return humanPhysicsUnsupported(
      window.by,
      "the bow prescribes the trunk pitch and counterbalances with the hips",
    );
  const tip: (
    posture: IAutoMovieMotionHumanPosture,
    pitch: number,
    back: number,
  ) => IAutoMovieMotionHumanPosture = prepareHumanTrunkPoseTip(props.body);
  const weightAt: (t: number) => number = prepareWeightAt(window);
  function sine(degrees: number): number {
    return Math.sin((degrees * Math.PI) / 180);
  }
  // Without the balance option the hips stay where they stand: no centre
  // of mass is read. With it, the hips' shift per unit of the pitch's sine
  // is solved once, at the peak, with the plan.
  const lean: number =
    window === null
      ? 0
      : prepareHumanBalanceShift(props.body)(
          (back: number): IAutoMovieMotionHumanPosture =>
            tip(props.standing, props.peak, back),
        ) / sine(props.peak);
  const value: IAutoMovieMotionHumanPrimitive = {
    channels: ["root", "trunk"],
    reads: ["root", "trunk"],
    start: props.start,
    end: props.end,
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
    ): IAutoMovieMotionHumanPosture => {
      const pitch: number =
        props.peak * Math.min(1, Math.max(0, props.weight(t)));
      const weight: number = weightAt(t);
      if (weight === 0 || pitch === 0) return tip(posture, pitch, 0);
      return tip(posture, pitch, lean * sine(pitch) * weight);
    },
  };
  return { success: true, value };
}
