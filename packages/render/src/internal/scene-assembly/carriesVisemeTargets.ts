import type { IAutoMovieModel, IAutoMovieModelPart } from "@automovie/interface";

/**
 * Whether a model carries a `viseme_<name>` morph target on any mesh part,
 * so its visemes weigh their own targets rather than the expression presets
 * `VISEME_PRESETS` maps them to.
 *
 * @param model The model.
 * @returns Whether a part's mesh has a target named `viseme_*`.
 */
export function carriesVisemeTargets(model: IAutoMovieModel): boolean {
  return model.parts.some(
    (part: IAutoMovieModelPart): boolean =>
      part.geometry.type === "mesh" &&
      (part.geometry.mesh.targets ?? []).some((target): boolean =>
        target.name.startsWith("viseme_"),
      ),
  );
}
