import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSword,
  IAutoMovieVector3,
} from "@automovie/interface";


/**
 * The share of its path an attack runs: all of it, a feint's shown share, or,
 * parried, as far as the parry meets it: a parry closes its line with the
 * hand a forearm ahead of the shoulders (`HumanSwordParry`'s guard), across
 * the attack's horizontal `line`, and takes the attacking blade on its weak
 * (`THIRDS[0]` back from the point), so the attack stops where the weak,
 * going from `from` at the path's start to `to` at its end, crosses that
 * frontal plane a forearm before `target`: `u = (s0 - forearm) / (s0 - s1)`
 * for the weak's heights `s0`, `s1` before the target along `-line`, all of
 * the path where it never crosses; the defender is measured as the attacker,
 * as `aim`'s stand-in opponent is.
 */
export function humanSwordStopped(
  context: Pick<
    IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IAttack>,
    StoppedContext
  >,
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  target: IAutoMovieVector3,
  line: IAutoMovieVector3,
): number {
  const params: IAutoMovieMotionHumanSword.IAttack = context.params;
  if (params.feint !== undefined) return params.feint;
  if (params.outcome !== "parried") return 1;
  const guard: number = context.body.measure.forearm;
  const s0: number = -AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(from, target),
    line,
  );
  const s1: number = -AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(to, target),
    line,
  );
  if (s0 <= guard) return 0;
  return s1 < guard ? Math.min(1, (s0 - guard) / (s0 - s1)) : 1;
}

/**
 * The alternatives of `StoppedContext`'s site.
 */
type StoppedContext = "body" | "params";
