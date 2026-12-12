import type {
  IAutoMovieComposition,
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionTakeAnchor,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieCliMotionTake } from "../../motionTake/AutoMovieCliMotionTake";
import type { IAutoMovieCliMotionTakeSource } from "../../motionTake/IAutoMovieCliMotionTakeSource";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";
import { readMotionTakeDurationFinding } from "./readMotionTakeDurationFinding";
import { readMotionTakeHumanInput } from "./readMotionTakeHumanInput";
import { selectMotionTakePerformance } from "./selectMotionTakePerformance";

/**
 * Prepare the Human owner once for reads on either side of an admitted anchor.
 * A branch retains its original runtime before the owner's continuation seam.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the admitted anchor and the transition between prepared Human runtimes.
 * @evidence contracts/development/implementation.md#principled-implementation Uses the same Human compiler for reopen and the owner's continuation gate for a changed suffix. Rejects inconsistent shot ownership or duration instead of adjusting either clock.
 * @evidence contracts/development/implementation.md#efficient-algorithms Selects the named owner input once and returns the compiled runtime along with its source-time selector. Only the selected shot is compiled; each later selector call tests one seam. All renderer or authoring reads share the prepared original and branch runtimes. The caller owns the returned Human performance and its preparation lifetime.
 */
export function replayMotionTake(
  root: string,
  source: IAutoMovieCliMotionTakeSource,
  anchor: IAutoMovieMotionTakeAnchor,
  parent?: IAutoMovieCliMotionTakeSource,
): IAutoMovieResult<AutoMovieCliMotionTake.IReplay, AutoMovieCliMotionTake.IOpenError, AutoMovieCliMotionTake.IReplay | null> {
  const owner: IAutoMovieCliMotionTakeSource = parent ?? source;
  const registered: IAutoMovieResult<IAutoMovieMotionHumanPerformance.IInput, IAutoMovieConstraintError, null> =
    readMotionTakeHumanInput(owner.human, anchor.shot);
  if (!registered.success) return registered;
  const input: IAutoMovieMotionHumanPerformance.IInput = registered.value;
  const motions: IMotionTakeRuntime = loadProductionDependency(
    root,
    "@automovie/motions",
  );
  if (source.branch === undefined) {
    const performance: AutoMovieCliMotionTake.IPerformance =
      new motions.AutoMovieMotionHumanPerformance(input);
    const refused: IAutoMovieConstraintError | undefined = readMotionTakeDurationFinding(anchor.shot, performance.end, owner.shots, "$input.source.shots");
    if (refused !== undefined) return { success: false, value: original(performance), errors: [refused] };
    return { success: true, value: original(performance) };
  }
  if (!parent)
    throw new Error("take-provenance: branch requires its original source");

  const continuation: ReturnType<
    IMotionTakeRuntime["AutoMovieMotionHumanContinuation"]["compile"]
  > = motions.AutoMovieMotionHumanContinuation.compile(
    input,
    anchor.sourceSeconds,
    source.branch.retainedParts,
    source.branch.suffix,
  );
  if (!continuation.success) {
    const held: typeof continuation.value = continuation.value;
    return {
      ...continuation,
      value: held === null ? null : original(held.source, held.branchStart),
    };
  }
  const durations: IAutoMovieConstraintError[] = [
    readMotionTakeDurationFinding(anchor.shot, continuation.value.source.end, owner.shots, "$input.parent.shots"),
    readMotionTakeDurationFinding(anchor.shot, continuation.value.branch.end, source.shots, "$input.source.shots"),
  ].filter((finding): finding is IAutoMovieConstraintError => finding !== undefined);
  if (durations.length !== 0)
    return { ...continuation, success: false, value: original(continuation.value.source, continuation.value.branchStart), errors: durations };
  return {
    ...continuation,
    value: {
      ...continuation.value,
      performanceAt: selectMotionTakePerformance({ entry: anchor.entry, ...continuation.value }),
    },
  };

  function original(performance: AutoMovieCliMotionTake.IPerformance, branchStart?: number): AutoMovieCliMotionTake.IReplay {
    return {
      source: performance,
      ...(branchStart === undefined ? {} : { branchStart }),
      performanceAt: (): AutoMovieCliMotionTake.IPerformance => performance,
    };
  }
}

/** Operations loaded from the installed Motions SDK beside the authoring. */
interface IMotionTakeRuntime {
  AutoMovieMotionHumanPerformance: new (
    input: IAutoMovieMotionHumanPerformance.IInput,
  ) => AutoMovieCliMotionTake.IPerformance;
  AutoMovieMotionHumanContinuation: {
    compile(
      input: IAutoMovieMotionHumanPerformance.IInput,
      sourceSeconds: number,
      retainedParts: number,
      suffix: IAutoMovieComposition,
    ): IAutoMovieResult<
      Required<Pick<AutoMovieCliMotionTake.IReplay, "source" | "branch" | "branchStart">>,
      IAutoMovieMotionError,
      (Pick<AutoMovieCliMotionTake.IReplay, "source" | "branchStart"> & { branch: null }) | null
    >;
  };
}
