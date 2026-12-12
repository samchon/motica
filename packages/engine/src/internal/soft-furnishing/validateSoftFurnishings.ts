import type {
  IAutoMovieBuiltSpace,
  IAutoMovieSoftBodyDomain,
  IAutoMovieSoftFurnishing,
  IAutoMovieSoftNamedState,
  IAutoMovieValidateSoftFurnishings,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { builtSpaceStatesVolume } from "../built-space-volume/builtSpaceStatesVolume";
import { prepareEnvironmentContainsPoint } from "../built-space-volume/prepareEnvironmentContainsPoint";
import { softBodyRestBuffer } from "../soft-body-lattice/softBodyRestBuffer";
import { validateSoftBodyDomain } from "../soft-body-validation/validateSoftBodyDomain";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { appendNested } from "../validation-shared/appendNested";
import type { IValidateSoftFurnishingsPoint } from "./IValidateSoftFurnishingsPoint";
import { validateAutoMovieSoftFurnishingDomainOwnership } from "./validateAutoMovieSoftFurnishingDomainOwnership";

/**
 * Join typed furnishings to domains, supports and room volumes, then inspect
 * held rest particles, reporting the first one outside its room.
 */
export function validateSoftFurnishings(
  props: IAutoMovieValidateSoftFurnishings.IProps,
): IAutoMovieConstraintValidation {
  const { environment, furnishings, domains }: typeof props = props;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  if (props.domainOwnership !== "prevalidated") {
    const ownership: IAutoMovieConstraintValidation =
      validateAutoMovieSoftFurnishingDomainOwnership(furnishings);
    if (!ownership.success) out.items.push(...ownership.errors);
    out.items.push(...(ownership.warnings ?? []));
  }

  domains.forEach((domain: IAutoMovieSoftBodyDomain, index: number): void => {
    if (
      domains
        .slice(0, index)
        .some((earlier): boolean => earlier.id === domain.id)
    )
      out.push(
        "type",
        `${root}.domains[${index}].id`,
        `soft body domain id "${domain.id}" is duplicated`,
        domain.id,
      );

    const validation: IAutoMovieConstraintValidation = validateSoftBodyDomain({ domain });
    // Re-path rather than re-word: the domain's own violation keeps its kind,
    // its measured overshoot and its severity, so a binding report reads as the
    // same finding `validateSoftBodyDomain` would give, at the address the
    // binding knows the domain by.
    appendNested(out, validation, (path: string): string =>
      path.replace("$input", `${root}.domains[${index}]`),
    );
  });

  furnishings.forEach(
    (furnishing: IAutoMovieSoftFurnishing, index: number): void => {
      const path: string = `${root}.furnishings[${index}]`;
      if (
        furnishings
          .slice(0, index)
          .some((earlier): boolean => earlier.id === furnishing.id)
      )
        out.push(
          "type",
          `${path}.id`,
          `soft furnishing id "${furnishing.id}" is duplicated`,
          furnishing.id,
        );

      if (furnishing.environment !== environment.id)
        out.push(
          "type",
          `${path}.environment`,
          `soft furnishing must cite its owning built environment "${environment.id}"`,
          furnishing.environment,
        );

      const space: IAutoMovieBuiltSpace | undefined = environment.spaces
        .filter(
          (candidate: IAutoMovieBuiltSpace): boolean =>
            candidate.id === furnishing.space,
        )
        .at(-1);
      if (space === undefined)
        out.push(
          "type",
          `${path}.space`,
          `logical space "${furnishing.space}" does not resolve in built environment "${environment.id}"`,
          furnishing.space,
        );

      furnishing.supports.forEach((id: string, at: number): void => {
        if (!environment.elements.some((element): boolean => element.id === id))
          out.push(
            "type",
            `${path}.supports[${at}]`,
            `support element "${id}" does not resolve in built environment "${environment.id}"`,
            id,
          );
        else if (furnishing.supports.indexOf(id) !== at)
          out.push(
            "type",
            `${path}.supports[${at}]`,
            `support element "${id}" is duplicated`,
            id,
          );

      });

      const domain: IAutoMovieSoftBodyDomain | undefined = domains
        .filter(
          (candidate: IAutoMovieSoftBodyDomain): boolean =>
            candidate.id === furnishing.domain,
        )
        .at(-1);
      if (domain === undefined) {
        out.push(
          "type",
          `${path}.domain`,
          `soft body domain "${furnishing.domain}" was not supplied with this binding`,
          furnishing.domain,
        );
        return;
      }
      const holds: boolean =
        furnishing.state !== null &&
        domain.states.some(
          (state: IAutoMovieSoftNamedState): boolean =>
            state.id === furnishing.state,
        );
      if (furnishing.state !== null && holds === false)
        out.push(
          "type",
          `${path}.state`,
          `soft body domain "${domain.id}" does not declare a named state "${furnishing.state}"`,
          furnishing.state,
        );
      if (space === undefined || builtSpaceStatesVolume(space) === false)
        return;
      const particles: number = domain.lattice.columns * domain.lattice.rows;
      if (domain.rest.length !== particles * 3) return;
      // The configuration is checked, not the rest array. An anchor holds its
      // particle at its own target and the held named state moves it again, both
      // before the first step is integrated, so a curtain whose every ring is on
      // the far side of the wall would read as hanging inside the room if only
      // the authored mesh were walked.
      const configuration: number[] = Array.from(
        softBodyRestBuffer(domain, holds ? furnishing.state : null),
      );
      const contains = prepareEnvironmentContainsPoint(
        environment,
        furnishing.space,
      );
      for (let particle: number = 0; particle < particles; ++particle) {
        const point: IValidateSoftFurnishingsPoint = {
          x: configuration[particle * 3],
          y: configuration[particle * 3 + 1],
          z: configuration[particle * 3 + 2],
        };
        if (!contains(point)) {
          out.push(
            "type",
            `${path}.domain`,
            `particle ${particle} of "${domain.id}" is held outside space "${furnishing.space}"`,
            point,
          );
          return;
        }
      }
    },
  );

  return out.toValidation();
}
