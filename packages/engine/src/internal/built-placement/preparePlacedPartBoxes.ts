import type {
  IAutoMovieGeometryError,
  IAutoMovieModel,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineGeometry,
} from "../../geometry/AutoMovieEngineGeometry";
import { compose } from "../matrix/matrix4/compose";
import { multiply } from "../matrix/matrix4/multiply";
import { position } from "../matrix/matrix4/position";
import { realizeGeometry } from "../primitive-meshing/realizeGeometry";
import type { IPreparedPartBox } from "./IPreparedPartBox";
import { placedPartBox } from "./placedPartBox";

/** Prepare finite part vertices once for all of the model's world placements. */
export function preparePlacedPartBoxes(
  model: IAutoMovieModel | undefined,
  requireDisplayableParts: boolean = false,
  modelPath: string = "$input.model",
): IAutoMovieResult<
  (world: number[]) => IAutoMovieSubjectBox[],
  IAutoMovieGeometryError,
  ((world: number[]) => IAutoMovieSubjectBox[]) | null
> {
  const parts: IPreparedPartBox[] = [];
  const errors: IAutoMovieGeometryError[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  for (const [index, part] of (model?.parts ?? []).entries()) {
    const realized: ReturnType<typeof AutoMovieEngineGeometry.realizeGeometry> =
      requireDisplayableParts
        ? { success: true, value: realizeGeometry(part.geometry) }
        : AutoMovieEngineGeometry.realizeGeometry(part.geometry);
    const path: string = `${modelPath}.parts[${index}].geometry`;
    const locate = (finding: IAutoMovieGeometryError): IAutoMovieGeometryError => {
      const suffix: string = finding.path.startsWith("$")
        ? finding.path.replace(/^\$[^.[]*/u, "")
        : `.${finding.path}`;
      return {
        ...finding,
        path: `${path}${suffix}`,
        ...(model === undefined ? {} : {
          location: { ...finding.location, subject: finding.location?.subject ?? model.id },
        }),
      };
    };
    warnings.push(...(realized.warnings ?? []).map(locate));
    if (!realized.success) {
      errors.push(...realized.errors.map(locate));
    }
    const positions: readonly number[] | undefined = realized.value?.mesh.positions;
    if (positions === undefined) continue;
    if (positions.length < 3) continue;
    const local: number[] | null = part.transform === null
      ? null
      : compose(
          part.transform.translation,
          part.transform.rotation,
          part.transform.scale,
        );
    parts.push({ positions, local });
  }
  const read = (world: number[]): IAutoMovieSubjectBox[] => {
    if (parts.length > 0) return parts.map(({ positions, local }) =>
      placedPartBox(positions, local === null ? world : multiply(world, local)),
    );
    const origin: IAutoMovieVector3 = position(world);
    return [{ min: { ...origin }, max: { ...origin } }];
  };
  const findings = warnings.length > 0 ? { warnings } : {};
  return errors.length === 0
    ? { success: true, value: read, ...findings }
    : {
        success: false,
        value: parts.length === 0 ? null : read,
        errors,
        ...findings,
      };
}
