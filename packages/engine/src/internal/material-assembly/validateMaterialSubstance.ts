import type {
  IAutoMovieMaterialSubstance,
  IAutoMovieValidateMaterialSubstance,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { above } from "./above";
import { atLeast } from "./atLeast";

export function validateMaterialSubstance(
  props: IAutoMovieValidateMaterialSubstance.IProps,
): IAutoMovieConstraintValidation {
  const substance: IAutoMovieMaterialSubstance = props.substance;
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";
  collector.nonEmpty(
    `${root}.classification`,
    substance.classification,
    "substance classification",
  );
  if (substance.name !== null)
    collector.nonEmpty(`${root}.name`, substance.name, "substance name");
  above(
    substance.density,
    0,
    `${root}.density`,
    "substance density",
    collector,
  );
  atLeast(
    substance.thermalConductivity,
    0,
    `${root}.thermalConductivity`,
    "substance thermal conductivity",
    collector,
  );
  above(
    substance.specificHeat,
    0,
    `${root}.specificHeat`,
    "substance specific heat",
    collector,
  );
  if (substance.soundAbsorption !== null)
    collector.range(
      `${root}.soundAbsorption`,
      substance.soundAbsorption,
      0,
      1,
      "substance sound absorption",
    );
  atLeast(
    substance.vapourResistance,
    1,
    `${root}.vapourResistance`,
    "substance vapour resistance",
    collector,
  );
  above(
    substance.serviceLife,
    0,
    `${root}.serviceLife`,
    "substance service life",
    collector,
  );
  return collector.toValidation();
}
