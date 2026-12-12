import type {
  IAutoMovieFitChainToTargetProps,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelNear,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionKinematics } from "../../motion/AutoMovieEngineMotionKinematics";
import type { AutoMovieEngineChainContinuationObserver } from "../../motion/AutoMovieEngineChainContinuationObserver";
import { prepareContinueHingedOrientation } from "../hinged-arm-fit/continue-hinged-orientation/prepareContinueHingedOrientation";
import type { IFitHingedChainBendResult as IPrepareFitHingedChainBendFitHingedChainBendResult } from "../hinged-arm-fit/prepare-fit-hinged-chain-bend/IFitHingedChainBendResult";
import { prepareFitHingedChainBend } from "../hinged-arm-fit/prepareFitHingedChainBend";
import type { IWorkspace as IPrepareChainFitWorkspace } from "./prepare-chain-fit/IWorkspace";
import { prepareFitChainBend } from "./prepareFitChainBend";
import { prepareOrientChainBend } from "./prepareOrientChainBend";

/**
 * A reader that solves one target of a deterministic constrained-curve owner. After original
 * source admission it tests the native two-axis orientation roots before the
 * existing near hinge. Actual clamp/FK/ROM/pole/rotation admission precedes
 * return; unsupported or failed roots keep near refinement and its original
 * cold fallback. Its owner must independently validate final orientation, pole
 * side, ROM, contact and branch continuity; a local basin is not the cold
 * global-score certificate.
 */
export function prepareSolveChainContinuation({
  chain,
}: AutoMovieEngineMotionKinematics.ISeededChainFitWorkspace): (
  target: IAutoMovieVector3,
  near: IAutoMovieSwivelNear,
  observe?: AutoMovieEngineChainContinuationObserver,
) => IAutoMovieSeededChainFit {
  const source: IPrepareChainFitWorkspace["props"] = chain.props;
  const continued: (
    target: IAutoMovieVector3,
    near: IAutoMovieSwivelNear,
    observe?: AutoMovieEngineChainContinuationObserver,
  ) => IAutoMovieSeededChainFit | null =
    prepareContinueHingedOrientation(chain);
  const hingedBend: (
    props: IAutoMovieFitChainToTargetProps,
  ) => IPrepareFitHingedChainBendFitHingedChainBendResult | null = prepareFitHingedChainBend(
    chain,
  );
  const fitBend: (
    props: IAutoMovieFitChainToTargetProps,
  ) => IAutoMovieSeededChainFit = prepareFitChainBend(chain);
  const orientBend: (
    near: IAutoMovieSwivelNear | undefined,
    bend: IAutoMovieSeededChainFit,
  ) => IAutoMovieSeededChainFit = prepareOrientChainBend(chain);
  return (
    target: IAutoMovieVector3,
    near: IAutoMovieSwivelNear,
    observe?: AutoMovieEngineChainContinuationObserver,
  ): IAutoMovieSeededChainFit => {
    if (near.branch >= 0 && near.branch <= 1 && near.tolerance > 0) {
      // A new curve policy may omit an unused pole candidate, but it cannot
      // bypass the original source's joint/root admission. An explicit fixed rig
      // need not materialize unused authored frames.
      chain.admitSource();
      const oriented: IAutoMovieSeededChainFit | null = continued(
        target,
        near,
        observe,
      );
      if (oriented !== null) return oriented;
      observe?.("nearAttempt");
      const candidate: IPrepareFitHingedChainBendFitHingedChainBendResult | null = hingedBend(
        {
          ...source,
          target,
          near,
        },
      );
      if (candidate !== null && candidate.fitted !== null)
        return orientBend(near, candidate.fitted);
    }
    observe?.("coldAttempt");
    return orientBend(
      undefined,
      fitBend({ ...source, target, near: undefined }),
    );
  };
}
