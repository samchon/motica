import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IRefusedGroup } from "./IRefusedGroup";
import type { ISource } from "./ISource";
import type { ISpan } from "./ISpan";
import { REPLANS } from "./REPLANS";
import type { IHandover as IPreparePaceHumanMotionHandover } from "./prepare-pace-human-motion/IHandover";
import type { IPaced as IPreparePaceHumanMotionPaced } from "./prepare-pace-human-motion/IPaced";
import type { IResults as IPreparePaceHumanMotionResults } from "./prepare-pace-human-motion/IResults";
import { handover as preparePaceHumanMotionHandover } from "./prepare-pace-human-motion/handover";
import { results as preparePaceHumanMotionResults } from "./prepare-pace-human-motion/results";
import { span } from "./span";

/**
 * A motion prepared at the time it needs: a motion that moves a hand faster
 * than its speed bound is prepared again slower, by the factor its refusal
 * names, the span it needs over the span it had.
 *
 * Scaling time by a factor keeps a path and divides every speed on it by the
 * factor (Hollerbach 1984, "Dynamic scaling of manipulator trajectories", J Dyn
 * Syst Meas Control 106:102), so one preparation more meets the bound where the
 * path stays. A span held by another clock at one end, such as speech or a
 * partner, grows by less than that proportion: a source's second refusal steps
 * to the later of that factor's time and the time the secant through its two
 * refusals puts the need at. The secant can accelerate placement within two
 * ordinary factor steps, the greatest tempo those steps would ask at the
 * current reading. A distant estimate leaves the next step to the measured
 * factor so weak slopes cannot trigger an arbitrarily large extrapolation.
 * A group that declares a fixed clock refuses immediately. A preparation stops at the first
 * arm group that refuses, so one that meets a group's need can reveal
 * another's, stepped to in turn: each refusing source has its own replans
 * (`REPLANS`), a group of the preparation by its place among them, any other
 * refusal under none. A source that still refuses has the action refused with
 * the whole time it needs. The slower time reaches the template through the
 * action's time scale (`IAutoMovieMotionHumanActionContext.tempo`).
 */
export function preparePaceHumanMotion<Motion, Fallback = Motion>(
  prepare: (
    context: IAutoMovieMotionHumanActionContext,
  ) => IAutoMovieResult<Motion, IAutoMovieMotionError, Fallback>,
): (
  context: IAutoMovieMotionHumanActionContext,
  previous?: IPreparePaceHumanMotionResults,
) => IPreparePaceHumanMotionPaced<IAutoMovieResult<Motion, IAutoMovieMotionError, Fallback | null>> {
  type Outcome = IAutoMovieResult<Motion, IAutoMovieMotionError, Fallback | null>;
  return (
    context: IAutoMovieMotionHumanActionContext,
    previous?: IPreparePaceHumanMotionResults,
  ): IPreparePaceHumanMotionPaced<Outcome> => {
    const first: number = context.tempo ?? 1;
    function attempt(
      tempo: number,
      sources: readonly ISource[],
      earlier: IPreparePaceHumanMotionResults | undefined,
    ): IPreparePaceHumanMotionPaced<Outcome> {
      const paced: IAutoMovieMotionHumanActionContext =
        tempo === first ? context : { ...context, tempo };
      let refused: IRefusedGroup | undefined;
      const handover: IPreparePaceHumanMotionHandover =
        preparePaceHumanMotionHandover(
          earlier,
          (group: string, error: unknown, stretches?: boolean): void => {
            refused = { group, error, stretches };
          },
        );
      let notices: IAutoMovieMotionError[] | undefined;
      const motion: Outcome = prepare({
        ...paced,
        handover,
        ...(paced.notice === undefined ? {} : {
          notice: (finding): void => { (notices ??= []).push(finding); },
        }),
      });
      function finish(result: Outcome): IPreparePaceHumanMotionPaced<Outcome> {
        for (const finding of notices ?? [])
          if (finding.severity === "warning") paced.notice?.(finding);
        return { context: paced, motion: result, results: preparePaceHumanMotionResults(handover) };
      }
      if (motion.success || motion.errors.length !== 1) return finish(motion);
      const error: IAutoMovieMotionError = motion.errors[0]!;
      const read: ISpan | undefined = span(error);
      const factor: number = read === undefined ? 1 : read.needs / read.had;
      const source: IRefusedGroup | undefined =
        refused !== undefined && refused.error === error
          ? refused
          : undefined;
      if (read === undefined || factor <= 1 || source?.stretches === false)
        return finish(motion);
      const group: ISource["group"] = source?.group ?? read.group;
      const last: ISource | undefined = sources.find(
        (source: ISource): boolean => source.group === group,
      );
      const replans: number = last?.replans ?? 0;
      if (replans >= REPLANS) {
        const total: number = (tempo / first) * factor;
        const fix: string = last !== undefined && read.had <= last.had
          ? "move a cue that holds the movement span, or shorten the hand path"
          : "give the action more time";
        return finish({
          ...motion,
          errors: [{
            ...error,
            value: total,
            feasible: null,
            expected: fix,
            reason: `the action needs at least ${total.toFixed(3)} times its time for its hands to move within the speed bound: replanned at ${(tempo / first).toFixed(3)} times its time, it still needs ${factor.toFixed(3)} times that`,
            fix,
            source: error,
          }],
        });
      }
      // Ask for at most the extrapolation of two measured factor steps.
      const measured: number = tempo * factor;
      if (!Number.isFinite(measured)) return finish(motion);
      const grown: number =
        last === undefined || tempo <= last.tempo ? 0 : read.had - last.had;
      const secant: number =
        grown > 0
          ? tempo + ((read.needs - read.had) * (tempo - last!.tempo)) / grown
          : 0;
      return attempt(
        Number.isFinite(secant) && secant > measured && secant / measured <= factor
          ? secant
          : measured,
        [
          ...sources.filter((source: ISource): boolean => source !== last),
          { group, replans: replans + 1, tempo, had: read.had },
        ],
        preparePaceHumanMotionResults(handover),
      );
    }
    return attempt(first, [], previous);
  };
}
