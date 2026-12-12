import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionWing } from "../../motion/AutoMovieEngineMotionWing";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { AutoMovieEngineAir } from "../../physics/AutoMovieEngineAir";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { positive } from "./positive";

/**
 * Prepares a harmonic stroke or a held spread-wing pose.
 */
export function wingPrepare(
  props: AutoMovieEngineMotionWing.IProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionWing.IPrepared, never>
  | IKernelRefusal<AutoMovieEngineMotionWing.RefusalKind> {
  if (props.mass <= 0) return positive("size", "mass", props.mass);
  if (props.span <= 0) return positive("size", "span", props.span);
  if (props.area <= 0) return positive("size", "area", props.area);

  const mode: AutoMovieEngineMotionWing.IProps["mode"] = props.mode;
  const neutral: AutoMovieEngineMotionWing.IState = {
    elevation: 0,
    sweep: 0,
    pitch: 0,
    fold: 0,
    heave: 0,
  };
  if (mode === "glide" || mode === "soar")
    return {
      success: true,
      value: {
        frequency: 0,
        period: Infinity,
        at: (): AutoMovieEngineMotionWing.IState => ({ ...neutral }),
        turns: (): number => 0,
      },
    };

  const { amplitude }: AutoMovieEngineMotionWing.IProps = props;
  if (amplitude <= 0 || amplitude > 180)
    return refuseKernel(
      "amplitude",
      "amplitude",
      amplitude,
      "Use (0, 180] degrees.",
    );
  const duty: number =
    mode === "flapGlide" || mode === "flapBound" ? props.duty : 1;
  if (duty <= 0 || duty > 1)
    return refuseKernel("duty", "duty", duty, "Use a share in (0, 1].");

  let frequency: number;
  if (props.frequency !== undefined) {
    if (props.frequency <= 0)
      return positive("frequency", "frequency", props.frequency);
    frequency = props.frequency;
  } else {
    const gravity: number = props.gravity ?? STANDARD_GRAVITY;
    const density: number = props.density ?? AutoMovieEngineAir.DENSITY;
    if (gravity <= 0) return positive("frequency", "gravity", gravity);
    if (density <= 0) return positive("frequency", "density", density);
    frequency =
      (1.08 * Math.cbrt(props.mass / density) * Math.sqrt(gravity)) /
      (props.span * props.area ** 0.25);
  }

  const beat: number = 1 / frequency;
  const period: number = beat / duty;
  const halfStroke: number = amplitude / 2;
  const radiansPerTurn: number = 2 * Math.PI;
  const pose: (stroke: number) => AutoMovieEngineMotionWing.IState =
    mode === "hover"
      ? (stroke) => ({ ...neutral, sweep: halfStroke * stroke })
      : mode === "flapBound"
        ? (stroke) => ({
            ...neutral,
            elevation: halfStroke * stroke,
            fold: (1 + stroke) / 2,
          })
        : (stroke) => ({ ...neutral, elevation: halfStroke * stroke });
  const turns: (t: number) => number =
    duty === 1
      ? (t: number): number => Math.max(0, t) * frequency
      : (t: number): number => {
          const time: number = Math.max(0, t);
          const complete: number = Math.floor(time / period);
          const within: number = time - complete * period;
          return complete + Math.min(1, within * frequency);
        };
  return {
    success: true,
    value: {
      frequency,
      period,
      turns,
      at: (t: number): AutoMovieEngineMotionWing.IState => {
        const count: number = turns(t);
        const u: number = count - Math.floor(count);
        return pose(Math.cos(radiansPerTurn * u));
      },
    },
  };
}
