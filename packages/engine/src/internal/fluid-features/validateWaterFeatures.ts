import type {
  IAutoMovieBuiltBoundary,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltSpace,
  IAutoMovieFluidDomain,
  IAutoMovieValidateWaterFeatures,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
  IAutoMovieWaterFeature,
} from "@automovie/interface";

import { builtSpaceStatesVolume } from "../built-space-volume/builtSpaceStatesVolume";
import { validateFluidDomain } from "../fluid-validation/validateFluidDomain";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { strayCell } from "./strayCell";

import { appendNested } from "../validation-shared/appendNested";

/**
 * Validate every supplied fluid domain, re-pathed, and each water feature's
 * environment, basin space, rim boundaries and domain, then the first bed
 * point of a sound domain outside a basin that states a volume.
 */
export function validateWaterFeatures(
  props: IAutoMovieValidateWaterFeatures.IProps,
): IAutoMovieConstraintValidation {
  const environment: IAutoMovieBuiltEnvironment = props.environment;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  const spaces: Map<string, IAutoMovieBuiltSpace> = new Map(
    environment.spaces.map(
      (space: IAutoMovieBuiltSpace): [string, IAutoMovieBuiltSpace] => [
        space.id,
        space,
      ],
    ),
  );
  const boundaries: Map<string, IAutoMovieBuiltBoundary> = new Map(
    environment.boundaries.map(
      (
        boundary: IAutoMovieBuiltBoundary,
      ): [string, IAutoMovieBuiltBoundary] => [boundary.id, boundary],
    ),
  );
  const byDomain: Map<string, IAutoMovieFluidDomain> = new Map(
    props.domains.map(
      (domain: IAutoMovieFluidDomain): [string, IAutoMovieFluidDomain] => [
        domain.id,
        domain,
      ],
    ),
  );

  const seenDomains: Set<string> = new Set<string>();
  // Whether each domain is usable on its own terms, in the same last-one-wins
  // order `byDomain` resolves an id in, so the verdict the geometry check reads
  // belongs to the record it is about to measure.
  const soundness: Map<string, boolean> = new Map<string, boolean>();
  props.domains.forEach(
    (domain: IAutoMovieFluidDomain, index: number): void => {
      if (seenDomains.has(domain.id))
        out.push(
          "type",
          `${root}.domains[${index}].id`,
          `fluid domain id "${domain.id}" is duplicated`,
          domain.id,
        );
      seenDomains.add(domain.id);
      const validation: IAutoMovieConstraintValidation = validateFluidDomain({ domain });
      soundness.set(domain.id, validation.success);
      // Re-path rather than re-word: the domain's own violation keeps its kind,
      // its measured overshoot and its severity, so a binding report reads as the
      // same finding `validateFluidDomain` would give, at the address the binding
      // knows the domain by.
      appendNested(out, validation, (path: string): string =>
        path.replace("$input", `${root}.domains[${index}]`),
      );
    },
  );

  const seenFeatures: Set<string> = new Set<string>();
  props.features.forEach(
    (feature: IAutoMovieWaterFeature, index: number): void => {
      const path: string = `${root}.features[${index}]`;
      if (seenFeatures.has(feature.id))
        out.push(
          "type",
          `${path}.id`,
          `water feature id "${feature.id}" is duplicated`,
          feature.id,
        );
      seenFeatures.add(feature.id);

      if (feature.environment !== environment.id)
        out.push(
          "type",
          `${path}.environment`,
          `water feature must cite its owning built environment "${environment.id}"`,
          feature.environment,
        );

      const space: IAutoMovieBuiltSpace | undefined = spaces.get(feature.space);
      if (space === undefined)
        out.push(
          "type",
          `${path}.space`,
          `basin logical space "${feature.space}" does not resolve in built environment "${environment.id}"`,
          feature.space,
        );

      const seenBoundaries: Set<string> = new Set<string>();
      feature.boundaries.forEach((id: string, at: number): void => {
        const boundary: IAutoMovieBuiltBoundary | undefined =
          boundaries.get(id);
        if (boundary === undefined) {
          out.push(
            "type",
            `${path}.boundaries[${at}]`,
            `rim boundary "${id}" does not resolve in built environment "${environment.id}"`,
            id,
          );
          return;
        }
        if (seenBoundaries.has(id))
          out.push(
            "type",
            `${path}.boundaries[${at}]`,
            `rim boundary "${id}" is duplicated`,
            id,
          );
        seenBoundaries.add(id);
        if (!boundary.spaces.includes(feature.space))
          out.push(
            "type",
            `${path}.boundaries[${at}]`,
            `rim boundary "${id}" does not bound basin space "${feature.space}"`,
            boundary.spaces,
          );
      });

      const domain: IAutoMovieFluidDomain | undefined = byDomain.get(
        feature.domain,
      );
      if (domain === undefined) {
        out.push(
          "type",
          `${path}.domain`,
          `fluid domain "${feature.domain}" was not supplied with this binding`,
          feature.domain,
        );
        return;
      }
      if (
        space === undefined ||
        builtSpaceStatesVolume(space) === false ||
        soundness.get(feature.domain) !== true
      )
        return;
      const stray: IAutoMovieVector3 | null = strayCell({
        environment,
        space: feature.space,
        domain,
      });
      if (stray !== null)
        out.push(
          "type",
          `${path}.domain`,
          `fluid lattice of "${domain.id}" reaches outside basin space "${feature.space}"`,
          stray,
        );
    },
  );

  return out.toValidation();
}
