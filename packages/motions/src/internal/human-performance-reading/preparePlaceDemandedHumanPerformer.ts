import type {
  IAutoMovieError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { DemandAxis } from "./prepare-place-demanded-human-performer/DemandAxis";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { readHumanPerformanceWhere } from "../action-placement/readHumanPerformanceWhere";
import { createHumanScheduleRefusal } from "../performance-schedule/createHumanScheduleRefusal";

/**
 * Place a person a waiting part of an open parallel group holds before a read
 * of them at a second their placed actions do not cover.
 *
 * Up to the start of that part (`IAutoMovieScheduleContext.horizon`) the person
 * is known, holding the pose their placed actions end on, so nothing is placed;
 * a read past it has the resolver's demand place that part
 * (`IAutoMovieScheduleContext.demand`), through the requested second only,
 * or no waiting part holds the person, a topological order over the reads, so a
 * production need not declare the read person's chain before the reader's. A
 * person of the reader's own group whose part still waits (`meeting`) is placed
 * on demand the same way, so a strike reads the partner's guard as the partner
 * holds it, and what follows the strike is planned from the strike as it is
 * finally shown, the partner then read live. Where that part is itself waiting
 * on this read (a defence anchored on the strike that reads the defender, or
 * two roles of a mutual action that start together), the demand places the
 * part's leading actions that do not wait on it (the pick-up before the disarm
 * that answers the take), and past them, the demand's cycle, the partner is
 * read no later than the end of their placed actions, the caller holding their
 * last placed pose. A central bone reader can use the partner's independent
 * authored carrier before its dependent limb fit closes. Across groups two parts that read each
 * other are a cycle and are refused; a person no waiting part holds is left to
 * the caller's own refusal.
 * Parameter self: The performance state, its schedule readers set while an action
 * is timed.
 * Parameter person: The person read.
 * Parameter subject: The person's subject.
 * Parameter axis: The reader of the refusal's axis.
 * Returns: Placement findings at the requested film second. The caller
 * holds the last placed pose for a cycle within the same meeting.
 */
export function preparePlaceDemandedHumanPerformer(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  subject: string,
  axis: DemandAxis,
): (t: number, meeting: boolean) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const { intended, segments }: IAutoMovieMotionHumanSegment.IPerson = person;
  return (t: number, meeting: boolean): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
    const warnings: IAutoMovieMotionError[] = [];
    function finding(error: IAutoMovieError.Mapper["schedule" | "motion"]): IAutoMovieMotionError {
      if (error.domain === "motion") return error;
      const diagnosed: IAutoMovieMotionError | undefined =
        error.kind === "callback" ? undefined : createHumanScheduleRefusal(
          error,
          (actor: string, capability: string): number =>
            readHumanPerformanceWhere(self, { subject: actor, capability }).instance,
        );
      if (diagnosed !== undefined)
        return { ...diagnosed, severity: error.severity, source: error };
      return toHumanMotionError({
        kind: "participant",
        axis: axis(),
        value: subject,
        reason: error.reason,
        fix: error.fix,
        source: error,
      }, error.location?.filmTime ?? t, error.location?.point, error.severity);
    }
    function unplaced(): boolean {
      return (
        self.resolving &&
        intended.length - segments.length > 0 &&
        t > (segments.at(-1)?.end ?? 0)
      );
    }
    while (unplaced() && self.demand !== undefined) {
      const horizon: number | undefined = self.horizon?.(subject);
      if (horizon !== undefined && t <= horizon) break;
      const demanded: ReturnType<typeof self.demand> = self.demand(subject, t);
      for (const warning of demanded.warnings ?? []) warnings.push(finding(warning));
      if (!demanded.success) return {
        success: false,
        value: null,
        errors: demanded.errors.map(finding),
        ...(warnings.length === 0 ? {} : { warnings }),
      };
      const found: typeof demanded.value = demanded.value;
      if (found === "placed") continue;
      // A partner of the reader's own group whose part is itself waiting on
      // this read (a defence anchored on the strike that reads the defender)
      // is read as placed: the caller holds them at their last placed pose.
      if (found === "cycle" && !meeting) {
        const error: IAutoMovieMotionError = toHumanMotionError({
          kind: "participant",
          axis: axis(),
          value: subject,
          feasible: null,
          reason: `reading ${subject} at ${t.toFixed(2)} s needs ${subject}'s next actions placed, and those read this action in turn: the two read each other`,
          fix: "put the two performers' actions in one parallel group, where each reads the other as far as the other's actions are placed, or let one read the other a reaction time earlier",
        }, t, segments.at(-1)?.context.entry.posture.root ?? person.initial.root);
        return { success: false, value: null, errors: [error], ...(warnings.length === 0 ? {} : { warnings }) };
      }
      break;
    }
    return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
