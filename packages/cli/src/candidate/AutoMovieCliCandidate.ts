import { rateCandidates } from "../internal/candidate/rateCandidates";
import { readCandidateOutcome } from "../internal/candidate/readCandidateOutcome";
import { runCandidateCommand } from "../internal/candidate/runCandidateCommand";
import { updateCandidateRecord } from "../internal/candidate/updateCandidateRecord";
import type { IAutoMovieCliCandidateChange } from "./IAutoMovieCliCandidateChange";
import type { IAutoMovieCliCandidateRate } from "./IAutoMovieCliCandidateRate";
import type { IAutoMovieCliCandidateRecord } from "./IAutoMovieCliCandidateRecord";

/** Record and rate the first candidate of commissioned production outputs. */
export namespace AutoMovieCliCandidate {
  /** The production directory, command tokens and optional default clock. */
  export interface IRunProps {
    /** Directory resolving record and artifact paths. */
    readonly root: string;
    /** Arguments after the `candidate` subcommand. */
    readonly args: readonly string[];
    /**
     * Current ISO 8601 UTC instant, defaulting to the time of the call.
     *
     * @format date-time
     */
    readonly now?: string;
  }

  /**
   * Run one candidate record or rate command.
   *
   * Store record changes at `docs/acceptance/<output>.candidate.json`. Return
   * the record path and outcome, or grouped rates, as JSON. Invalid
   * transitions or artifacts reject the command.
   *
   * @param props The production directory, command tokens and default time.
   * @returns The JSON text for the caller to display.
   */
  export async function run(
    props: AutoMovieCliCandidate.IRunProps,
  ): Promise<string> {
    return runCandidateCommand(props);
  }

  /**
   * Apply one dated change without mutating earlier records.
   *
   * Open from null, present once, append requests in UTC order, then complete
   * review. Repeated or out-of-order transitions throw.
   */
  export function update(
    output: string,
    record: IAutoMovieCliCandidateRecord | null,
    change: IAutoMovieCliCandidateChange,
  ): IAutoMovieCliCandidateRecord {
    return updateCandidateRecord(output, record, change);
  }

  /**
   * Read a record's outcome. An absent candidate or open review is undecided.
   * Once the review ends, in-scope corrections take precedence over revisions.
   */
  export function outcome(
    record: IAutoMovieCliCandidateRecord,
  ): IAutoMovieCliCandidateRecord.Outcome {
    return readCandidateOutcome(record);
  }

  /**
   * Count outcomes and requests by production kind and commission, with elapsed
   * seconds and cost totals by their recorded units. The correction rate is
   * corrected candidates over completed reviews, or null when none ended.
   */
  export function rate(
    records: readonly IAutoMovieCliCandidateRecord[],
  ): IAutoMovieCliCandidateRate[] {
    return rateCandidates(records);
  }
}
