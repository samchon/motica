import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { CreateCohortQuadrupedAddition } from "./CreateCohortQuadrupedAddition";
import type { ICreateCohortQuadrupedParams } from "./ICreateCohortQuadrupedParams";
import type { ICreateCohortQuadrupedReference } from "./ICreateCohortQuadrupedReference";
import type { IQuadrupedAnimalProps } from "./IQuadrupedAnimalProps";

/**
 * The producer's closed whole-reference catalogue and selected-body
 * consumers.
 */
export interface ICreateCohortQuadrupedProps<Cohort extends string> {
  /**
   * The kind: the producer's name the draw record retains, whose gaits and
   * carriage the animal publishes as its species.
   */
  kind: IQuadrupedAnimalProps<string>["kind"];
  /**
   * Human-readable label of the selected whole reference.
   */
  name: (cohort: Cohort) => string;
  /**
   * Every admissible explicit reference key.
   */
  names: readonly Cohort[];
  /**
   * Authored equal-choice palette used only when a seed is given without a
   * fixed reference.
   */
  choices: readonly Cohort[];
  /**
   * Explicit seedless default, not inferred from palette ordering.
   */
  reference: Cohort;
  /**
   * Optional fixed whole-reference choice.
   */
  cohort?: Cohort;
  /**
   * Coherent source figures by key; unselected body geometry is not built.
   */
  references: Readonly<Record<Cohort, Readonly<ICreateCohortQuadrupedReference>>>;
  /**
   * Prepare each eligible fixed-size profile; only the selected one emits
   * model parts.
   */
  body: (cohort: Cohort) => AutoMovieArchetypeQuadrupedBody.IBody;
  /**
   * Admitted authoring choices.
   */
  params: ICreateCohortQuadrupedParams;
  /** Independent authored findings made before choosing the reference. */
  errors?: readonly IAutoMovieArchetypeError[];
  /**
   * The seed that draws the cohort and the free dimensions left open in
   * `params`; absent, the cohort is `reference` and each free dimension takes
   * the middle of its band.
   */
  seed?: number;
  /**
   * Admit physical additions without emitting unselected model geometry.
   */
  prepare?: (
    rig: AutoMovieArchetypeQuadrupedBody.IRig,
    cohort: Cohort,
    errors: IAutoMovieArchetypeError[],
  ) => CreateCohortQuadrupedAddition | undefined;
}
