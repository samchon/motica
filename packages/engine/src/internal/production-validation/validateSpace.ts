import type {
  IAutoMovieSpace,
  IAutoMovieSurface,
  IAutoMovieValidateSpace,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateSurface } from "./validateSurface";

/**
 * Admit unique surface ids and resolving walkable ids, XZ footprint rings
 * with strictly interior disjoint holes, one ground rule and optional opaque
 * color.
 */
export function validateSpace(
  props: IAutoMovieValidateSpace.IProps,
): IAutoMovieConstraintValidation {
  const path: string = "$input";
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const { space }: { space: IAutoMovieSpace } = props;

  const ids: Set<string> = new Set<string>();
  space.surfaces.forEach((surface: IAutoMovieSurface, i: number): void => {
    const sp: string = `${path}.surfaces[${i}]`;
    if (ids.has(surface.id))
      collector.push(
        "type",
        `${sp}.id`,
        `surface id "${surface.id}" must be unique within the space`,
        surface.id,
      );
    ids.add(surface.id);
    validateSurface(surface, sp, collector);
  });

  const walked: Set<string> = new Set<string>();
  space.walkable.forEach((id: string, i: number): void => {
    const wp: string = `${path}.walkable[${i}]`;
    if (!ids.has(id))
      collector.push(
        "type",
        wp,
        `walkable id "${id}" does not resolve to any surface of this space`,
        id,
      );
    if (walked.has(id))
      collector.push("type", wp, `walkable id "${id}" is duplicated`, id);
    walked.add(id);
  });

  return collector.toValidation();
}
