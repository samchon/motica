import type { AutoMovieRecoverySceneWorkKind } from "../recovery/AutoMovieRecoverySceneWorkKind";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";
import type { IAutoMovieGeometryError } from "./IAutoMovieGeometryError";

/** A refusal, interruption or incomplete measurement reported by recovery. */
export type IAutoMovieRecoveryError =
  | IAutoMovieRecoveryError.IAdmission
  | IAutoMovieRecoveryError.ICameraBudget
  | IAutoMovieRecoveryError.IDiagnostic
  | IAutoMovieRecoveryError.IFeasibleCapacity
  | IAutoMovieRecoveryError.IGeometry
  | IAutoMovieRecoveryError.ISceneBudget;

/** Recovery findings grouped by the data each one carries. */
export namespace IAutoMovieRecoveryError {
  /** Finding owned by the geometry operation that recovery used. */
  export interface IGeometry extends IAutoMovieErrorBase<"recovery", "geometry"> {
    /** Complete original geometry finding. */
    readonly source: IAutoMovieGeometryError;
  }

  /** Source address, policy or measured range that prevented recovery admission. */
  export interface IAdmission extends IAutoMovieErrorBase<"recovery", "admission"> {
    /** The offending address, supplied policy or observed physical measurement. */
    readonly value: unknown;
  }

  /** A camera operation exceeded the work or storage limit named by its path. */
  export interface ICameraBudget extends IAutoMovieErrorBase<"recovery", "camera-budget"> {
    /** Observed demand and its supplied ceiling, in the same units. */
    readonly value: ICameraBudgetValue;
  }

  /** Camera observations, comparisons or retained tracks at the first overrun. */
  export interface ICameraBudgetValue {
    /** Work or storage needed to proceed. */
    readonly required: number;

    /** Maximum admitted work or storage. */
    readonly limit: number;
  }

  /** A diagnostic whose source reports an explanation without measured resources. */
  export interface IDiagnostic extends IAutoMovieErrorBase<
    "recovery",
    | "coverage"
    | "refused"
    | "failed"
    | "cancelled"
    | "conic-fit"
    | "chart-transport"
    | "saved-section-binding"
    | "boundary-network-refused"
    | "chart-fit-refused"
  > {
    /** No separate measured datum accompanies the diagnostic. */
    readonly value: null;
  }

  /** A caller stopped recovery at a cooperative checkpoint. */
  export interface ICancelled extends IDiagnostic {
    readonly kind: "cancelled";
  }

  /** A caller or work ledger stopped a bounded recovery step. */
  export type IInterruption = ICancelled | ISceneBudget;

  /** Resource ceiling that prevented admission of a feasible camera fit. */
  export interface IFeasibleCapacity extends IAutoMovieErrorBase<"recovery", "feasible-capacity"> {
    /** Demand and declared capacity for the same resource. */
    readonly value: IFeasibleCapacityValue;
  }

  /** Numerical resources compared before allocating a feasible fit. */
  export interface IFeasibleCapacityValue {
    /** Bounded resource for the requested fit. */
    readonly resource: "resident" | "direction-entries" | "direction-work";

    /** Demand in entries or units of numerical work. */
    readonly required: number;

    /** Declared capacity in the same units as the demand. */
    readonly limit: number;
  }

  /** Scene ledger or resident storage limit that declined a work request. */
  export interface ISceneBudget extends IAutoMovieErrorBase<"recovery", "scene-budget"> {
    /** Requested work or retained slots and the remaining capacity. */
    readonly value: ISceneBudgetValue;
  }

  /** Quantities compared when acquiring scene work or resident space. */
  export interface ISceneBudgetValue {
    /** Ledger category or resident space. */
    readonly resource: AutoMovieRecoverySceneWorkKind | "resident";

    /** Requested work or retained scalar slots. */
    readonly required: number;

    /** Remaining work or resident capacity. */
    readonly limit: number;
  }
}
