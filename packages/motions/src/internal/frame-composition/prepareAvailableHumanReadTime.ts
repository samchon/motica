import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePlaceDemandedHumanPerformer } from "../human-performance-reading/preparePlaceDemandedHumanPerformer";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Bind the film second a performer can be read at during placement. */
export function prepareAvailableHumanReadTime(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  axis: () => string,
  met: number | undefined,
): (t: number) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const { subject }: IAutoMovieMotionHumanPerformer = person.performer;
  const place: ReturnType<typeof preparePlaceDemandedHumanPerformer> =
    preparePlaceDemandedHumanPerformer(self, person, subject, axis);
  return (t: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    // A person whose part still waits is placed first where the read needs
    // it, holding their placed pose up to that part's start
    // (`placeDemandedHumanPerformer`), a partner of the reader's own group as
    // much as a person of another. Only a partner whose part cannot be
    // placed before this read, because it is itself waiting on the reader (a
    // cycle of reads), is read no later than the end of their placed actions
    // (`met`, recorded when the reader was placed, or the end of what has
    // been placed since). Once the partner's own actions are all placed, a
    // lazy read (the contact resolution's, the display's) reads them live: a
    // coupling rides its partner frame by frame, and it reads what the
    // reader was planned against.
    const meeting: boolean =
      met !== undefined &&
      person.intended.length > person.segments.length;
    const placed: ReturnType<typeof place> = place(t, meeting);
    if (!placed.success) return placed;
    const last: IAutoMovieMotionHumanSegment | undefined =
      person.segments.at(-1);
    const waits: boolean =
      person.intended.length > person.segments.length;
    const time: number =
      meeting && waits ? Math.min(t, Math.max(met!, last?.end ?? 0)) : t;
    const left: number =
      person.intended.length - person.segments.length;
    const known: number = Math.max(
      last?.end ?? 0,
      self.horizon?.(subject) ?? -Infinity,
    );
    if (self.resolving && left > 0 && time > known + 1e-9)
      return withContactWarnings(refuseHumanMotion({
        kind: "participant",
        axis: axis(),
        value: subject,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: Math.floor((last?.end ?? 0) * 1000) / 1000,
          unit: "s",
        },
        reason: `where ${subject} is at ${t.toFixed(2)} s is not known yet: ${
          last === undefined
            ? "none of their actions is placed"
            : `their placed actions end at ${last.end.toFixed(2)} s with ${last.name}`
        }, and ${left} more of theirs come later in the composition`,
        fix: `compose ${subject}'s actions before this one: put their chain first in the parallel group, or join both chains with a mutual action`,
      }, t), placed);
    return { ...placed, value: time };
  };
}
