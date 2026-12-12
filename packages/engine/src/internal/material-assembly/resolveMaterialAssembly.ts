import type {
  IAutoMovieConstraintViolation,
  IAutoMovieMaterialAssembly,
  IAutoMovieMaterialLayer,
  IAutoMovieResolvedAssembly,
  IAutoMovieResolvedLayer,
  IAutoMovieValidateMaterialAssembly,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validateMaterialAssembly } from "./validateMaterialAssembly";

export function resolveMaterialAssembly(
  props: IAutoMovieValidateMaterialAssembly.IProps,
): IAutoMovieResolvedAssembly {
  const validated: IAutoMovieConstraintValidation =
    validateMaterialAssembly(props);
  if (validated.success === false) {
    const first: IAutoMovieConstraintViolation = validated.errors[0]!;
    throw new Error(
      `material assembly "${props.assembly.id}" is invalid at ${first.path}: ${first.expected}`,
    );
  }
  const assembly: IAutoMovieMaterialAssembly = props.assembly;
  const direction: number = assembly.sense === "positive" ? 1 : -1;
  let cursor: number = assembly.offset;
  let total: number = 0;
  const resolved: IAutoMovieResolvedLayer[] = assembly.layers.map(
    (layer: IAutoMovieMaterialLayer): IAutoMovieResolvedLayer => {
      const start: number = cursor;
      const end: number = cursor + direction * layer.thickness;
      cursor = end;
      total += layer.thickness;
      return {
        id: layer.id,
        role: layer.role,
        substance: layer.substance,
        material: layer.material,
        thickness: layer.thickness,
        start,
        end,
        center: start / 2 + end / 2,
        finish: layer.finish,
        wrapsOpening: layer.wrapsOpening,
      };
    },
  );
  const end: number = assembly.offset + direction * total;
  return {
    id: assembly.id,
    axis: assembly.axis,
    total,
    start: assembly.offset,
    end,
    extent: {
      min: Math.min(assembly.offset, end),
      max: Math.max(assembly.offset, end),
    },
    layers: resolved,
  };
}
