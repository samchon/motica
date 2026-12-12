import type {
  IAutoMovieBuiltSpace,
  IAutoMovieFluidDomain,
  IAutoMoviePlantingArrangement,
  IAutoMoviePlantingCluster,
  IAutoMoviePlantingDomain,
  IAutoMoviePlantingInstallation,
  IAutoMoviePlantingIrrigation,
  IAutoMoviePlantingPlacement,
  IAutoMoviePlantingSupport,
  IAutoMovieSoftBounds,
  IAutoMovieValidatePlantingInstallations,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { builtSpaceStatesVolume } from "../built-space-volume/builtSpaceStatesVolume";
import { prepareEnvironmentContainsPoint } from "../built-space-volume/prepareEnvironmentContainsPoint";
import { arrangePlantingCluster } from "../planting-arrangement/arrangePlantingCluster";
import { growPlanting } from "../planting-growth/growPlanting";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import type { IFreeSurfaceAtPoint } from "./IFreeSurfaceAtPoint";
import { prepareCorners } from "./prepareCorners";
import { prepareFreeSurfaceAt } from "./prepareFreeSurfaceAt";
import { repath } from "./repath";
import { validatePlantingCluster } from "./validatePlantingCluster";
import { validatePlantingDomain } from "./validatePlantingDomain";

/**
 * Join planting recipes, clusters and installation references, then inspect
 * member canopy bounds in authored rooms.
 */
export function validatePlantingInstallations(
  props: IAutoMovieValidatePlantingInstallations.IProps,
): IAutoMovieConstraintValidation {
  const { environment, installations, clusters, domains }: typeof props = props;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  domains.forEach((domain: IAutoMoviePlantingDomain, index: number): void => {
    if (
      domains
        .slice(0, index)
        .some((earlier): boolean => earlier.id === domain.id)
    )
      out.push(
        "type",
        `${root}.domains[${index}].id`,
        `planting recipe id "${domain.id}" is duplicated`,
        domain.id,
      );

    repath(
      out,
      `${root}.domains[${index}]`,
      validatePlantingDomain({ domain }),
    );
  });

  clusters.forEach(
    (cluster: IAutoMoviePlantingCluster, index: number): void => {
      const path: string = `${root}.clusters[${index}]`;
      if (
        clusters
          .slice(0, index)
          .some((earlier): boolean => earlier.id === cluster.id)
      )
        out.push(
          "type",
          `${path}.id`,
          `planting cluster id "${cluster.id}" is duplicated`,
          cluster.id,
        );

      repath(out, path, validatePlantingCluster({ cluster }));
      if (!domains.some((domain): boolean => domain.id === cluster.domain))
        out.push(
          "type",
          `${path}.domain`,
          `planting recipe "${cluster.domain}" was not supplied with this binding`,
          cluster.domain,
        );
    },
  );

  installations.forEach(
    (installation: IAutoMoviePlantingInstallation, index: number): void => {
      const path: string = `${root}.installations[${index}]`;
      const earlier: readonly IAutoMoviePlantingInstallation[] =
        installations.slice(0, index);
      if (earlier.some((other): boolean => other.id === installation.id))
        out.push(
          "type",
          `${path}.id`,
          `planting installation id "${installation.id}" is duplicated`,
          installation.id,
        );

      if (installation.environment !== environment.id)
        out.push(
          "type",
          `${path}.environment`,
          `planting installation must cite its owning built environment "${environment.id}"`,
          installation.environment,
        );

      const space: IAutoMovieBuiltSpace | undefined = environment.spaces
        .filter(
          (candidate: IAutoMovieBuiltSpace): boolean =>
            candidate.id === installation.space,
        )
        .at(-1);
      if (space === undefined)
        out.push(
          "type",
          `${path}.space`,
          `logical space "${installation.space}" does not resolve in built environment "${environment.id}"`,
          installation.space,
        );

      const support: IAutoMoviePlantingSupport = installation.support;
      if (support.kind === "surface" && !environment.surfaces.some(
          ({ surface }): boolean => surface.id === support.surface,
        ))
        out.push(
          "type",
          `${path}.support.surface`,
          `support patch "${support.surface}" does not resolve in built environment "${environment.id}"`,
          support.surface,
        );
      if (support.kind === "element" && !environment.elements.some(
          (element): boolean => element.id === support.element,
        ))
        out.push(
          "type",
          `${path}.support.element`,
          `support element "${support.element}" does not resolve in built environment "${environment.id}"`,
          support.element,
        );
      if (support.kind === "boundary" && !environment.boundaries.some(
          (boundary): boolean => boundary.id === support.boundary,
        ))
        out.push(
          "type",
          `${path}.support.boundary`,
          `support boundary "${support.boundary}" does not resolve in built environment "${environment.id}"`,
          support.boundary,
        );
      // A green wall is trained against something upright. A floor patch is a
      // support for a pot, never for a wall of planting, and accepting one would
      // let a facade garden be authored lying on the ground.
      if (installation.kind === "green-wall" && support.kind === "surface")
        out.push(
          "type",
          `${path}.support`,
          "a green wall must be trained against a boundary or an element, not carried by a floor patch",
          support.kind,
        );

      const irrigation: IAutoMoviePlantingIrrigation | null =
        installation.irrigation;
      if (irrigation !== null) {
        if (!environment.elements.some(
            (element): boolean => element.id === irrigation.port,
          ))
          out.push(
            "type",
            `${path}.irrigation.port`,
            `irrigation port "${irrigation.port}" does not resolve in built environment "${environment.id}"`,
            irrigation.port,
          );
        if (irrigation.demandLitresPerDay <= 0)
          out.push(
            "range",
            `${path}.irrigation.demandLitresPerDay`,
            "irrigation demand must be strictly positive",
            irrigation.demandLitresPerDay,
          );
      }
      const aquatic: boolean = installation.kind === "aquatic";
      const submerged: string | null =
        irrigation === null ? null : irrigation.fluidDomain;
      if (aquatic && submerged === null)
        out.push(
          "type",
          `${path}.irrigation`,
          "aquatic planting must cite the fluid domain its roots stand in",
          irrigation,
        );
      if (aquatic === false && submerged !== null)
        out.push(
          "type",
          `${path}.irrigation.fluidDomain`,
          "only aquatic planting may cite a fluid domain",
          submerged,
        );
      const water: IAutoMovieFluidDomain | undefined =
        submerged === null ? undefined : props.fluidDomains
              ?.filter(
                (domain: IAutoMovieFluidDomain): boolean =>
                  domain.id === submerged,
              )
              .at(-1);
      if (submerged !== null && water === undefined)
        out.push(
          "type",
          `${path}.irrigation.fluidDomain`,
          `fluid domain "${submerged}" was not supplied with this binding`,
          submerged,
        );

      // A cluster is a world-space arrangement, so a second installation placing
      // it does not put a second bed anywhere: it draws the same members twice,
      // at the same coordinates, and charges a render budget for both.
      const placedBy: string | undefined = earlier.find(
        (other): boolean => other.cluster === installation.cluster,
      )?.id;
      if (placedBy !== undefined)
        out.push(
          "type",
          `${path}.cluster`,
          `planting cluster "${installation.cluster}" is already placed by installation "${placedBy}"`,
          installation.cluster,
        );

      const cluster: IAutoMoviePlantingCluster | undefined = clusters
        .filter(
          (candidate: IAutoMoviePlantingCluster): boolean =>
            candidate.id === installation.cluster,
        )
        .at(-1);
      if (cluster === undefined) {
        out.push(
          "type",
          `${path}.cluster`,
          `planting cluster "${installation.cluster}" was not supplied with this binding`,
          installation.cluster,
        );
        return;
      }
      if (validatePlantingCluster({ cluster }).success === false) return;
      const arrangement: IAutoMoviePlantingArrangement =
        arrangePlantingCluster(cluster);
      // The canopy is checked, not only the rooting point. A bed whose members
      // all stand inside the room while their crowns grow through its wall is
      // exactly the collision this binding exists to catch, and testing one point
      // per member would report it clean. The recipe is derived once and its
      // corner box is carried through each member's own transform.
      const recipe: IAutoMoviePlantingDomain | undefined = domains
        .filter(
          (candidate: IAutoMoviePlantingDomain): boolean =>
            candidate.id === cluster.domain,
        )
        .at(-1);
      const canopy: IAutoMovieSoftBounds | null =
        recipe !== undefined &&
        validatePlantingDomain({ domain: recipe }).success === true
          ? (growPlanting(recipe).bounds ?? null)
          : null;
      const corners: (
        placement: IAutoMoviePlantingPlacement,
      ) => IAutoMovieVector3[] = prepareCorners(canopy);
      const bounded: boolean =
        space !== undefined &&
        builtSpaceStatesVolume(space);
      const contains: ((point: IAutoMovieVector3) => boolean) | undefined =
        bounded
        ? prepareEnvironmentContainsPoint(
            environment,
            installation.space,
          )
        : undefined;
      const freeSurfaceAt:
        | ((point: IFreeSurfaceAtPoint) => number | null)
        | undefined =
        water === undefined ? undefined : prepareFreeSurfaceAt(water);
      for (const placement of arrangement.placements) {
        const outside: IAutoMovieVector3 | undefined =
          contains !== undefined
            ? [placement.translation, ...corners(placement)].find(
                (point: IAutoMovieVector3): boolean =>
                  !contains(point),
              )
            : undefined;
        if (outside !== undefined) {
          out.push(
            "type",
            `${path}.cluster`,
            `member "${placement.id}" reaches outside space "${installation.space}"`,
            outside,
          );
          break;
        }
        if (water === undefined || freeSurfaceAt === undefined) continue;
        const level: number | null = freeSurfaceAt(placement.translation);
        if (level === null) {
          out.push(
            "type",
            `${path}.irrigation.fluidDomain`,
            `fluid domain "${water.id}" states no free surface under member "${placement.id}"`,
            placement.translation,
          );
          break;
        }
        if (placement.translation.y > level) {
          out.push(
            "range",
            `${path}.irrigation.fluidDomain`,
            `aquatic member "${placement.id}" is rooted above the free surface of "${water.id}" at ${level}`,
            placement.translation.y,
            placement.translation.y - level,
          );
          break;
        }
      }
    },
  );

  return out.toValidation();
}
