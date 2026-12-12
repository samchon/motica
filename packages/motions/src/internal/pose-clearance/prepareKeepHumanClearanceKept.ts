import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IExternalSubject } from "./IExternalSubject";
import type { IFramedSubjects } from "./IFramedSubjects";
import type { IHumanClearanceFramedReader } from "./IHumanClearanceFramedReader";
import type { IPrepareKeepHumanClearanceKeptChain as IKeptChain } from "./IPrepareKeepHumanClearanceKeptChain";
import type { IPrepareKeepHumanClearanceRestore as IRestore } from "./IPrepareKeepHumanClearanceRestore";
import type { IPrepareKeepHumanClearanceRestored as IRestored } from "./IPrepareKeepHumanClearanceRestored";
import type { IPrepareKeepHumanClearanceStopped as IStopped } from "./IPrepareKeepHumanClearanceStopped";
import type { IReadExternalSubject } from "./IReadExternalSubject";
import { prepareFramedSubjects } from "./prepareFramedSubjects";
import { prepareKeepHumanClearanceRestore as prepareRestore } from "./prepareKeepHumanClearanceRestore";
import { preparePartExternal } from "./preparePartExternal";
import { readFramedSubjects } from "./readFramedSubjects";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The parts of a posture kept clear at a second (`keep`).
 */
export function prepareKeepHumanClearanceKept(
  context: IAutoMovieMotionHumanActionContext,
  subjects: readonly IAutoMovieMotionHumanClearance.ISubject[],
  minimum: readonly number[],
  preferred: readonly number[] | undefined,
  chains: readonly IKeptChain[],
  requested: readonly AutoMovieHumanoidBone[],
): (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  const keepSafe: IRestore = prepareRestore(
    context.body,
    minimum,
    chains,
    requested,
    context.work,
  );
  const keepExtra: IRestore | undefined =
    preferred === undefined
      ? undefined
      : prepareRestore(context.body, preferred, chains, requested, context.work);
  const framed: readonly (IHumanClearanceFramedReader | undefined)[] =
    prepareFramedSubjects(context, subjects);
  const readExternal: (readonly (IReadExternalSubject | undefined)[])[] =
    chains.map((chain) => preparePartExternal(chain, framed));
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> => {
    const film: number = context.offset + t;
    // Another entity's colliders do not move with this posture: read once.
    const sampled: ReturnType<typeof readFramedSubjects> = readFramedSubjects(framed, film);
    if (!sampled.success) return { ...sampled, value: null };
    const others: IFramedSubjects = sampled.value;
    const external: readonly (readonly (IExternalSubject | undefined)[])[] =
      readExternal.map((row) => row.map((read, i) => read?.(others[i]!)));
    const safe: IRestored | IStopped = keepSafe(external, posture);
    if (!safe.success) {
      const short: string = (1000 * safe.short).toFixed(1);
      return { ...sampled, ...humanValidationFailure(context, [{
        kind: "reach",
        axis: "parts",
        value: safe.part,
        reason: `at ${t.toFixed(3)} s the ${safe.part} is ${short} mm inside its minimum clearance. ${
          safe.reason === "held"
            ? "A goal holds the leg in place."
            : safe.reason === "gradient"
              ? "The part has no separating direction at that posture."
              : "The correction budget was spent within the joint ranges."
        }`,
        fix: "place the body or the subject farther apart in the act, or narrow the margin",
      }], t) };
    }
    if (keepExtra === undefined) return { ...sampled, value: safe.posture };
    const extra: IRestored | IStopped = keepExtra(external, safe.posture);
    return { ...sampled, value: extra.success ? extra.posture : safe.posture };
  };
}
