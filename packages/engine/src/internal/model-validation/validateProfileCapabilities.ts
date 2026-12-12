import type {
  IAutoMovieValidateProfileCapabilities,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { bounded } from "./bounded";
import { nonBlank } from "./nonBlank";
import { positive } from "./positive";
import { unique } from "./unique";
import { unitPositive } from "./unitPositive";

/**
 * Admit profile id/name uniqueness and mountable/destructible trait fields:
 * seats/payload, durability and impact-body coefficients.
 */
export function validateProfileCapabilities(
  props: IAutoMovieValidateProfileCapabilities.IProps,
): IAutoMovieConstraintValidation {
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const profileIds: Set<string> = new Set<string>();
  for (const [profileIndex, profile] of props.profiles.entries()) {
    const path: string = `$input.profiles[${profileIndex}]`;
    nonBlank(profile.name, `${path}.name`, "profile name", collector);
    unique(profileIds, profile.id, `${path}.id`, "profile id", collector);
    const traitKinds: Set<string> = new Set<string>();
    for (const [traitIndex, trait] of (profile.traits ?? []).entries()) {
      const traitPath: string = `${path}.traits[${traitIndex}]`;
      unique(
        traitKinds,
        trait.kind,
        `${traitPath}.kind`,
        "profile trait kind",
        collector,
      );

      positive(
        trait.durability,
        `${traitPath}.durability`,
        "destructible durability",
        collector,
      );
      positive(
        trait.impactBody.mass,
        `${traitPath}.impactBody.mass`,
        "impact body mass",
        collector,
      );
      bounded(
        trait.impactBody.restitution,
        0,
        1,
        `${traitPath}.impactBody.restitution`,
        "impact body restitution",
        collector,
      );
      unitPositive(
        trait.impactBody.hardness,
        `${traitPath}.impactBody.hardness`,
        "impact body hardness",
        collector,
      );
      unitPositive(
        trait.impactBody.penetrability,
        `${traitPath}.impactBody.penetrability`,
        "impact body penetrability",
        collector,
      );
    }
  }
  return collector.toValidation();
}
