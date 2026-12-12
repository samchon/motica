import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type {
  IAutoMovieHumanFootInterimAnkleSource,
} from "./IAutoMovieHumanFootInterimAnkleSource";
import type { IAutoMovieHumanFootSource } from "./IAutoMovieHumanFootSource";
import type { IAutoMovieHumanLegBones } from "./IAutoMovieHumanLegBones";
import type { IAutoMovieHumanLegWalk } from "./IAutoMovieHumanLegWalk";
import type { IAutoMovieHumanSourceDefinition } from "./IAutoMovieHumanSourceDefinition";

/**
 * Type contracts exchanged by AutoMovieHumanLegSourceFamily; runtime evaluation
 * remains in Human.
 */
export namespace IAutoMovieHumanLegSourceFamily {
  /** Regional and full demands of the same production family. */
  export interface IOutput {
    /** Latest actual coupled definition, or the base before explicit assembly. */
    current(): IAutoMovieHumanLegWalk.IDefinition;

    /**
     * Same bounded calf-to-cap authority without forcing the full leg or
     * upper-parent completion.
     */
    ankle(): IAnkle;

    /**
     * Replace the current coupled definition with a trial or final proximal
     * prefix against this parent at station in calibration millimetres; binding
     * alone does not complete the parent.
     */
    bind(
      parent: IAutoMovieHumanSourceDefinition,
      station: number,
    ): IAutoMovieHumanLegWalk.IDefinition;
  }

  /** Exact retained region with the actual explicit full-resolver capability. */
  export interface IAnkle extends Omit<
    IAutoMovieHumanFootInterimAnkleSource,
    "source"
  > {
    /**
     * Regional foot source. Only `complete` builds the full original; name,
     * frame and property reads stay local.
     */
    source: IAutoMovieHumanFootSource.IRegional;
  }

  /**
   * Invocation-owned production inputs and its optional full-parent completion
   * seam.
   */
  export interface IInput {
    /** Existing side-qualified production name. */
    name: string;

    /** Actual immutable bone frames. */
    bones: Pick<IAutoMovieHumanLegBones.IBones, "hip" | "knee" | "ankle">;
    /** Existing measured and intermediate source laws. */
    law: IAutoMovieHumanLegWalk.ILaw;

    /** Existing emission spacing, calibration mm. */
    gap: number;

    /**
     * Complete the owning trunk on full demand and retain its findings.
     */
    complete?: () => IAutoMovieResult<null, IAutoMovieGeometryError>;
  }
}
