import type {
  IAutoMoviePreparedSurface,
  IAutoMovieSpace,
  IAutoMovieStageActor,
  IAutoMovieStageSupportWindow,
  IAutoMovieStagedSet,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import type { IStageSupportAdmission } from "./IStageSupportAdmission";

/**
 * Admit actors' optional support windows against the prepared walkable set.
 * Check the opening footprint before preserving the placement. Performance
 * checks the windows against its own duration and the sampled actor path.
 */
export function admitStageSupport(
  actors: readonly IAutoMovieStageActor[],
  space: IAutoMovieSpace | undefined,
  out: IAutoMovieViolationCollector,
): NonNullable<IAutoMovieStagedSet["supports"]> {
  const admitted: Array<IStageSupportAdmission> = [];
  if (
    !actors.some(
      (actor: IAutoMovieStageActor): boolean => actor.support !== undefined,
    )
  )
    return admitted;

  const walkable: string[] = [...(space?.walkable ?? [])];
  const surfaces: IAutoMoviePreparedSurface[] = (space?.surfaces ?? [])
    .filter((surface): boolean => walkable.includes(surface.id))
    .map(
      (surface): IAutoMoviePreparedSurface =>
        AutoMovieEngineSpace.prepareSurface(surface),
    );
  const surfaceAt = (id: string): number =>
    surfaces.findIndex(
      (entry: IAutoMoviePreparedSurface): boolean => entry.surface.id === id,
    );
  actors.forEach((actor: IAutoMovieStageActor, i: number): void => {
    const windows: readonly IAutoMovieStageSupportWindow[] | undefined =
      actor.support;
    if (windows === undefined) return;
    const path: string = `$input.actors[${i}].support`;
    if (windows.length === 0) {
      out.push(
        "type",
        path,
        "actor support must contain a window beginning at zero",
        windows,
      );
      return;
    }

    const before: number = out.items.length;
    let previous: number = -Infinity;
    for (const [j, window] of windows.entries()) {
      const entry: string = `${path}[${j}]`;
      const from: number = window.from;
      if (j === 0 ? from !== 0 : from <= previous)
        out.push(
          "range",
          `${entry}.from`,
          "support must begin at zero and strictly increase in shot-local seconds",
          from,
        );
      else previous = from;

      const seen: string[] = [];
      for (const [k, surface] of window.surfaces.entries()) {
        const field: string = `${entry}.surfaces[${k}]`;
        const place: number = surfaceAt(surface);
        if (place < 0)
          out.push(
            "type",
            field,
            "support must name a walkable surface in the stage space",
            surface,
          );
        else if (seen.includes(surface))
          out.push(
            "type",
            field,
            "support surface must appear once in a window",
            surface,
          );
        else {
          seen.push(surface);
          const available: number | undefined =
            surfaces[place]!.surface.availableStart;
          if (available !== undefined && available < 0)
            out.push(
              "range",
              field,
              "a scoped surface's availableFrom must be nonnegative",
              available,
            );
        }
      }
    }
    if (out.items.length !== before) return;
    const opening: readonly string[] = windows[0]!.surfaces;
    if (
      opening.length !== 0 &&
      !opening.some((id: string): boolean => {
        const entry: IAutoMoviePreparedSurface = surfaces[surfaceAt(id)]!;
        return (
          (entry.surface.availableStart ?? 0) === 0 &&
          AutoMovieEngineSpace.prepareFootprintContains(entry.footprint)(
            actor.position.x,
            actor.position.z,
          )
        );
      })
    ) {
      out.push(
        "range",
        `${path}[0].surfaces`,
        "actor opening position must lie on an eligible support footprint",
        actor.position,
      );
      return;
    }
    admitted.push({ node: actor.node, windows });
  });
  return admitted;
}
