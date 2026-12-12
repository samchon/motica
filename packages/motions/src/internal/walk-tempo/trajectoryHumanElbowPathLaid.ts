import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { ITrajectoryHumanElbowPathStretch } from "./ITrajectoryHumanElbowPathStretch";
import type { ITrajectoryHumanElbowPathTrajectory } from "./ITrajectoryHumanElbowPathTrajectory";
import type { TrajectoryHumanElbowPathLimb } from "./TrajectoryHumanElbowPathLimb";
import { prepareTrajectoryHumanElbowPathStretch } from "./prepareTrajectoryHumanElbowPathStretch";
import { trajectoryHumanElbowPath } from "./trajectoryHumanElbowPath";

/*
 * The stretch, the arm's side and its seed of `trajectoryHumanElbowPath`.
 */

/**
 * A continued trajectory's knots, each fitted continuing the one before.
 *
 * Where an arm's admitted arc vanishes while another elbow path takes the
 * hand's turn (`readHumanLimbFit`), the arm's change of path over the
 * stretch about the knot (`stretch`) is planned by the trajectory planner
 * (`trajectoryHumanElbowPath`) from the arm and seed the stretch starts with,
 * and the stretch's knots are laid on the planned arm. The one handling every
 * continued trajectory of an arm shares (`trajectoryLimbSwivels`,
 * `AutoMovieMotionHumanArmChain`, the performance's anchor trajectory).
 *
 * @param trajectory The trajectory's instants, fits and readings.
 * @returns The knots through the last admitted instant and any findings.
 */
export function trajectoryHumanElbowPathLaid<Knot>(
  trajectory: ITrajectoryHumanElbowPathTrajectory<Knot>,
): IAutoMovieResult<Knot[], IAutoMovieMotionError> {
  const { body, times, instants } = trajectory;
  // Whether each knot is an instant of the plan's.
  const stops: readonly boolean[] = times.map((t: number): boolean =>
    instants.includes(t),
  );
  const out: Knot[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  function admit(knot: Knot, previous?: Knot): IAutoMovieResult<Knot, IAutoMovieMotionError, null> {
    const result: ReturnType<NonNullable<typeof trajectory.admission>> =
      knot === previous ? undefined : trajectory.admission?.(knot);
    if (result === undefined) return { success: true, value: knot };
    return result.success ? { ...result, value: knot } : result;
  }
  for (let i: number = 0; i < times.length; ++i) {
    const read: ReturnType<typeof readHumanValidation<Knot>> = readHumanValidation(
      undefined, (): Knot => i === 0 ? trajectory.first() : trajectory.next(i, out[i - 1]!),
    );
    const fit: ReturnType<typeof admit> = read.success ? admit(read.value, out[i - 1]) : read;
    if (fit.warnings !== undefined) warnings.push(...fit.warnings);
    if (fit.success) {
      out.push(fit.value);
    } else {
      const error: IAutoMovieMotionError | undefined = fit.errors[0];
      if (i === 0 || fit.errors.length !== 1 || error?.kind !== "reach" ||
          error.axis !== "rotation" || (error.value !== "leftArm" && error.value !== "rightArm"))
        return { success: false, value: out, errors: fit.errors, warnings };
      const limb: TrajectoryHumanElbowPathLimb = error.value;
      const { from, to }: ITrajectoryHumanElbowPathStretch = prepareTrajectoryHumanElbowPathStretch(
        stops,
        (k: number): boolean => {
          const { limbs }: IAutoMovieMotionHumanPosture = trajectory.posture(
            times[k]!,
          );
          return (
            (limb === "leftArm" ? limbs.leftArm : limbs.rightArm) !== undefined
          );
        },
      )(i);
      const hold: IAutoMovieSwivelSeed | undefined = trajectory.seed(
        out[from]!,
        limb,
      );
      const played: ReturnType<typeof trajectoryHumanElbowPath> =
        trajectoryHumanElbowPath({
          body,
          limb,
          times: times.slice(from, to + 1),
          instants: times
            .slice(from, to + 1)
            .filter((_: number, k: number): boolean => stops[from + k]!),
          posture: (t: number): IAutoMovieMotionHumanPosture =>
            trajectory.posture(t),
          rest: trajectory.arm(out[from]!, from, limb),
          ...(hold === undefined ? {} : { hold }),
        });
      if (played.warnings !== undefined) warnings.push(...played.warnings);
      if (!played.success) return { ...played, value: out, warnings };
      out.length = from + 1;
      for (let k: number = from + 1; k <= to; ++k) {
        const planned: ReturnType<typeof readHumanValidation<Knot>> = readHumanValidation(
          undefined, (): Knot => trajectory.planned(k, out[k - 1]!, limb, played.value(times[k]!)),
        );
        const replacement: ReturnType<typeof admit> = planned.success ? admit(planned.value, out[k - 1]) : planned;
        if (replacement.warnings !== undefined) warnings.push(...replacement.warnings);
        if (!replacement.success) return { ...replacement, value: out, warnings };
        out.push(replacement.value);
      }
      i = to;
    }
  }
  return warnings.length === 0 ? { success: true, value: out } : { success: true, value: out, warnings };
}
