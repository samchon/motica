import type {
  AutoMovieSoftAnalysisStatus,
  IAutoMovieLowerSoftFurnishing,
  IAutoMovieSoftAnalysis,
  IAutoMovieSoftBodyState,
  IAutoMovieSoftBodySurface,
  IAutoMovieSoftFurnishingFrame,
  IAutoMovieSoftNamedState,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { prepareSimulateSoftBody } from "../soft-body-solver/prepareSimulateSoftBody";
import { prepareSoftBodyStepAt } from "../soft-body-solver/prepareSoftBodyStepAt";
import { prepareSoftBodySurfaceGeometry } from "../soft-body-surface/prepareSoftBodySurfaceGeometry";
import { validateSoftBodyDomain } from "../soft-body-validation/validateSoftBodyDomain";

/**
 * Prepare the lowering of one typed furnishing into a cloth surface and an
 * explicit rest, solved, not-run or unsupported status, read at a shot second.
 *
 * A mismatched pairing, an invalid domain or an undeclared held state is
 * reported before any solve; a rest furnishing and an unsupported
 * self-collision are solved once at step 0 and cloned per read.
 */
export function prepareLowerSoftFurnishing(
  props: Omit<IAutoMovieLowerSoftFurnishing.IProps, "time">,
): (t: number) => IAutoMovieSoftFurnishingFrame {
  const { furnishing, domain }: typeof props = props;
  /*
   * Create the explicit computation status and unsupported-case report for this
   * furnishing domain.
   */
  function analysis(
    status: AutoMovieSoftAnalysisStatus,
    reason: string | null,
    unsupported: string[] = [],
  ): IAutoMovieSoftAnalysis {
    return {
      domain: domain.id,
      kind: "soft-body",
      status,
      reason,
      unsupported,
    };
  }
  /*
   * A furnishing that no second solves: its report, without a state.
   */
  function stateless(reason: string): () => IAutoMovieSoftFurnishingFrame {
    return (): IAutoMovieSoftFurnishingFrame => ({
      furnishing: furnishing.id,
      analysis: analysis("not-run", reason),
      state: null,
      surface: null,
    });
  }

  // The two records arrive separately, so the pairing is checked rather than
  // trusted: solving one panel under another furnishing's identity would
  // produce a frame that looks solved and answers for nothing that was bound.
  if (furnishing.domain !== domain.id)
    return stateless(
      `soft furnishing "${furnishing.id}" draws soft body "${furnishing.domain}", not the supplied "${domain.id}"`,
    );
  const validation: IAutoMovieConstraintValidation = validateSoftBodyDomain({ domain });
  if (validation.success === false)
    return stateless(
      `soft body "${domain.id}" did not validate, so no state was computed`,
    );
  if (
    furnishing.state !== null &&
    domain.states.every(
      (state: IAutoMovieSoftNamedState): boolean =>
        state.id !== furnishing.state,
    )
  )
    return stateless(
      `soft body "${domain.id}" does not declare a named state "${furnishing.state}"`,
    );
  const simulate: (step: number) => IAutoMovieSoftBodyState =
    prepareSimulateSoftBody(domain, furnishing.state);
  const surfaceOf: (
    state: IAutoMovieSoftBodyState,
  ) => IAutoMovieSoftBodySurface =
    prepareSoftBodySurfaceGeometry(domain);
  const stepAt: (t: number) => number =
    prepareSoftBodyStepAt(domain);
  function frame(
    report: IAutoMovieSoftAnalysis,
    state: IAutoMovieSoftBodyState | null,
  ): IAutoMovieSoftFurnishingFrame {
    return {
      furnishing: furnishing.id,
      analysis: report,
      state,
      surface: state === null ? null : surfaceOf(state),
    };
  }
  function held(report: IAutoMovieSoftAnalysis): () => IAutoMovieSoftFurnishingFrame {
    try {
      const prepared = frame(report, simulate(0));
      return () => structuredClone(prepared);
    } catch (error) {
      return (): never => {
        throw error;
      };
    }
  }
  if (domain.selfCollision && (domain.contact ?? null) === null) {
    const reason: string = `soft body "${domain.id}" needs contact thickness and friction to compute self-contact`;
    return held(analysis("unsupported", reason, ["self-collision"]));
  }
  if (furnishing.mode === "rest") return held(analysis("rest", null));
  return (t: number): IAutoMovieSoftFurnishingFrame => {
    const step: number = stepAt(t);
    if (step > domain.solver.maxSteps)
      return frame(
        analysis(
          "not-run",
          `shot second ${t} lands on step ${step} of soft body "${domain.id}", past the ${domain.solver.maxSteps} steps its own budget declares`,
        ),
        null,
      );
    return frame(analysis("solved", null), simulate(step));
  };
}
