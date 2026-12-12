import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { collectHumanGrips } from "../../prop-custody/collectHumanGrips";
import type { IApproach as IHumanPropCatchHandsApproach } from "../../prop-interception/human-prop-catch-hands/IApproach";
import type { Handover } from "./Handover";
import type { ILaunches } from "./ILaunches";
import { admitHandbacks as humanPropFlightAdmitHandbacks } from "./admitHandbacks";
import { collectLaunches } from "./collectLaunches";
import { fly as humanPropFlightFly } from "./fly";
import { prepareAdmitCaptures } from "./prepareAdmitCaptures";
import { prepareHandover } from "./prepareHandover";

/**
 * Sweep a prop's flights from the placed launches: every launch flown in film
 * order, each until the next takes custody, with the staged interceptions
 * admitted once the schedule is resolved. What the performance prepares.
 * Parameter self: The performance.
 * Parameter state: The prop.
 * Returns: Through an optional film second and without the reserved hands
 * of a planned reception, the flights and any findings limiting them.
 */
export function prepareSweep(
  self: IHumanPerformanceState,
  state: IAutoMovieMotionHumanPerformanceState.IPropState,
  seat?: (flight: IAutoMovieMotionHumanPropFlight.IFlight) => void,
): (through?: number, reserved?: readonly IHumanPropCatchHandsApproach[]) =>
  IAutoMovieResult<readonly IAutoMovieMotionHumanPropFlight.IFlight[], IAutoMovieMotionError> {
  const { prop }: IAutoMovieMotionHumanPerformanceState.IPropState = state;
  const { subject }: IAutoMovieMotionHumanProp = prop;
  const admitted: ReturnType<typeof prepareAdmitCaptures> =
    prepareAdmitCaptures(self, state);
  return (
    through: number = Infinity,
    reserved: readonly IHumanPropCatchHandsApproach[] = [],
  ): IAutoMovieResult<readonly IAutoMovieMotionHumanPropFlight.IFlight[], IAutoMovieMotionError> => {
    // A launch reading its own prop while its flights are swept sees the
    // flights before it.
    if (state.flying !== undefined) return { success: true, value: state.flying };
    const { launches, filmEnd }: ILaunches = collectLaunches(
      self,
      subject,
      through,
    );
    const final: boolean = !self.resolving && through === Infinity;
    if (launches.length === 0) {
      const capture: ReturnType<typeof admitted> | undefined = final ? admitted([]) : undefined;
      return capture?.success === false ? { ...capture, value: [] } : { success: true, value: [] };
    }
    const grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[] =
      state.grips ?? collectHumanGrips(self, subject, prop);
    const handover: Handover = prepareHandover(grips);
    const out: IAutoMovieMotionHumanPropFlight.IFlight[] = [];
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    state.flying = out;
    try {
      for (const [index, launched] of launches.entries()) {
        const flight: ReturnType<typeof humanPropFlightFly> = humanPropFlightFly(
          self,
          prop,
          grips,
          launched,
          launches[index + 1],
          filmEnd,
          reserved,
          handover,
        );
        if (flight.value !== null) out.push(flight.value);
        warnings.push(...(flight.warnings ?? []));
        if (!flight.success) {
          errors.push(...flight.errors);
          continue;
        }
        if (seat !== undefined) {
          const value: IAutoMovieMotionHumanPropFlight.IFlight = flight.value;
          const seated: IAutoMovieResult<undefined, IAutoMovieMotionError, null> = readHumanValidation(undefined, (): undefined => {
            seat(value);
            return undefined;
          });
          warnings.push(...(seated.warnings ?? []));
          if (!seated.success) errors.push(...seated.errors);
        }
      }
      if (final) {
        const capture: ReturnType<typeof admitted> = admitted(out);
        warnings.push(...(capture.warnings ?? []));
        if (!capture.success) errors.push(...capture.errors);
        else {
          const returned: ReturnType<typeof humanPropFlightAdmitHandbacks> = humanPropFlightAdmitHandbacks(self, subject, out);
          warnings.push(...(returned.warnings ?? []));
          if (!returned.success) errors.push(...returned.errors);
        }
      }
    } finally {
      state.flying = undefined;
    }
    const notices: Pick<IAutoMovieResult<readonly IAutoMovieMotionHumanPropFlight.IFlight[], IAutoMovieMotionError>, "warnings"> =
      warnings.length === 0 ? {} : { warnings };
    return errors.length === 0
      ? { success: true, value: out, ...notices }
      : { success: false, value: out, errors, ...notices };
  };
}
