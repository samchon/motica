import type {
  AutoMovieHumanSide,
  IAutoMovieGeometryError,
  IAutoMovieHumanArmSources,
  IAutoMovieHumanLegSources,
  IAutoMovieHumanLimbSources,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanArmSourcesCreate } from "../../arm/arm-sources/humanArmSourcesCreate";
import { humanLegSourcesCreate } from "../../leg/leg-sources/humanLegSourcesCreate";

/** Retain successful actual family owners in this invocation, with failures still visible. */
export function humanLimbSourcesCreate(
  input: IAutoMovieHumanLimbSources.IInput,
): IAutoMovieHumanLimbSources.IOutput {
  const arms: Map<AutoMovieHumanSide, IAutoMovieHumanArmSources.IOutput> =
    new Map();
  const legs: Map<AutoMovieHumanSide, IAutoMovieHumanLegSources.IOutput> =
    new Map();
  return {
    arm(side: AutoMovieHumanSide): IAutoMovieResult<IAutoMovieHumanArmSources.IOutput, IAutoMovieGeometryError, null> {
      const previous: IAutoMovieHumanArmSources.IOutput | undefined =
        arms.get(side);
      if (previous !== undefined) return { success: true, value: previous };
      const rest = input.rest.arm(side);
      if (!rest.success) return rest;
      const actual: IAutoMovieHumanArmSources.IOutput =
        humanArmSourcesCreate({
          side,
          rest: rest.value,
          arms: input.arms,
          measures: input.measures,
          scale: input.scale,
        });
      arms.set(side, actual);
      return { success: true, value: actual };
    },
    leg(side: AutoMovieHumanSide): IAutoMovieHumanLegSources.IOutput {
      const previous: IAutoMovieHumanLegSources.IOutput | undefined =
        legs.get(side);
      if (previous !== undefined) return previous;
      const actual: IAutoMovieHumanLegSources.IOutput =
        humanLegSourcesCreate({
          side,
          rest: input.rest.leg(side),
          feet: input.feet,
          measures: input.measures,
          scale: input.scale,
          crotch: input.crotch,
          diagnostics: input.diagnostics,
          completeLeg: input.completeLeg,
        });
      legs.set(side, actual);
      return actual;
    },
  };
}
