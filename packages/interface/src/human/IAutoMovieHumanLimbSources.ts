import type { IAutoMovieLoftContract } from "../construction/IAutoMovieLoftContract";
import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { AutoMovieHumanSide } from "./AutoMovieHumanSide";
import type { IAutoMovieHumanArmConstruction } from "./IAutoMovieHumanArmConstruction";
import type { IAutoMovieHumanArmSources } from "./IAutoMovieHumanArmSources";
import type { IAutoMovieHumanBodyMeasures } from "./IAutoMovieHumanBodyMeasures";
import type { IAutoMovieHumanFootConstruction } from "./IAutoMovieHumanFootConstruction";
import type { IAutoMovieHumanLegSources } from "./IAutoMovieHumanLegSources";
import type { IAutoMovieHumanLimbRest } from "./IAutoMovieHumanLimbRest";

/**
 * Side-specific arm and leg source requests over shared resolved measures and
 * direct rest definitions.
 *
 * The interface package owns these declarations; AutoMovieHumanLimbSources in
 * Human supplies their runtime values.
 */
export namespace IAutoMovieHumanLimbSources {
  /** Source requests, with no implicit opposite-side or parent preparation. */
  export interface IOutput {
    /** Prepare just this arm/hand source owner. */
    arm(side: AutoMovieHumanSide): IAutoMovieResult<IAutoMovieHumanArmSources.IOutput, IAutoMovieGeometryError, null>;

    /** Prepare just this leg/distal source owner. */
    leg(side: AutoMovieHumanSide): IAutoMovieHumanLegSources.IOutput;
  }

  /** Same public dimensions and direct rest definitions as production. */
  export interface IInput {
    /** Actual direct numerical rest owner, without whole bind publication. */
    rest: IAutoMovieHumanLimbRest.IOutput;

    /** Resolved public measures; no geometry is acquired to obtain them. */
    measures: IAutoMovieHumanBodyMeasures;

    /** Public arm and hand dimensions. */
    arms: IAutoMovieHumanArmConstruction.IShoulderInputs;

    /** Public foot dimensions. */
    feet: IAutoMovieHumanFootConstruction.IInputs;

    /** Calibration scale. */
    scale: number;

    /** Actual original crotch height, calibration mm. */
    crotch: number;

    /** Invocation-owned findings. */
    diagnostics: IAutoMovieLoftContract.IDiagnostic[];

    /** Complete the genuine coupled parent only at its explicit full demand. */
    completeLeg?: () => IAutoMovieResult<null, IAutoMovieGeometryError>;
  }
}
