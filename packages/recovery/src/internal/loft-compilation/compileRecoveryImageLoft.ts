import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieCreateEllipticLoftAtlas,
  IAutoMovieEllipticLoft,
  IAutoMoviePhysicalYInterval,
  IAutoMovieRecoveryImageLoft,
  IAutoMovieRecoveryImageLoftBudget,
  IAutoMovieRecoveryImageRealization,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import { recoveryGeometryFinding } from "../operation-results/recoveryGeometryFinding";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import { scaleRecoveryLoftIntervals } from "./scaleRecoveryLoftIntervals";

/**
 * Compiles saved aligned-ellipse coefficients into a bicubic model and its
 * construction curves, in metres.
 */
export function compileRecoveryImageLoft(
  recipe: IAutoMovieRecoveryImageLoft,
  budget: IAutoMovieRecoveryImageLoftBudget,
): IAutoMovieRecoveryResult<IAutoMovieRecoveryImageRealization> {
  const operator: IAutoMovieRecoveryResult<unknown>["operator"] =
    "image-elliptic-loft-v1";
  try {
    if (
      !recipe.objectId.trim() ||
      !recipe.frame.trim() ||
      !recipe.loft.spans.length ||
      ![
        recipe.dimensions.widthScale,
        recipe.dimensions.depthScale,
        recipe.dimensions.heightScale,
      ].every((value: number): boolean => value >= 0.25 && value <= 4)
    )
      return interruptedRecovery(operator, refuseRecoveryAdmission("$input.recipe",
        { object: recipe.objectId, frame: recipe.frame, spans: recipe.loft.spans.length, dimensions: recipe.dimensions },
        "Named object and frame, support spans and each independent dimension scale in [0.25, 4].",
        "invalid-image-recipe: named object and frame, aligned-section spans and admissible independent dimensions required",
        "Supply a registered image recipe with admissible metric scales."));
    if (budget.tolerance <= 0 || budget.maxCells < 1 || budget.maxVertices < 3)
      return interruptedRecovery(operator, refuseRecoveryAdmission("$input.budget", budget,
        "A positive tolerance, at least one cell and at least three vertices.",
        "invalid-image-loft-budget: positive tolerance, a cell cap and at least three vertices required",
        "Declare enough generation capacity and a positive tolerance."));
    const intervals: IAutoMoviePhysicalYInterval[] = scaleRecoveryLoftIntervals(
      recipe.loft.spans,
      recipe.dimensions.heightScale,
    );
    const scaled: IAutoMovieEllipticLoft = {
      spans: recipe.loft.spans.map(
        (
          span: IAutoMovieEllipticLoft["spans"][number],
          index: number,
        ): IAutoMovieEllipticLoft["spans"][number] => ({
          interval: intervals[index]!,
          radiusX: scale4(span.radiusX, recipe.dimensions.widthScale),
          radiusZ: scale4(span.radiusZ, recipe.dimensions.depthScale),
          centreX: scale4(span.centreX, recipe.dimensions.widthScale),
          centreZ: scale4(span.centreZ, recipe.dimensions.depthScale),
        }),
      ),
    };
    const realization: ReturnType<typeof AutoMovieEngineGeometry.createEllipticLoftAtlas> =
      AutoMovieEngineGeometry.createEllipticLoftAtlas({
        loft: scaled,
        topologyDomain: `image-loft:${recipe.objectId}`,
        tolerance: budget.tolerance,
        maxCells: budget.maxCells,
        maxVertices: budget.maxVertices,
      });
    if (!realization.success)
      return interruptedRecovery(operator, { ...realization, value: null,
        errors: realization.errors.map(recoveryGeometryFinding),
        warnings: realization.warnings?.map(recoveryGeometryFinding) ?? [] });
    const atlas: IAutoMovieCreateEllipticLoftAtlas.IResult = realization.value;
    const geometry: IAutoMovieBicubicAtlasGeometry = atlas.geometry;
    function point(
      patch: number,
      u: number,
      v: number,
    ): [number, number, number] {
      const a: number[] = [
        (1 - u) ** 3,
        3 * u * (1 - u) ** 2,
        3 * u * u * (1 - u),
        u ** 3,
      ];
      const b: number[] = [
        (1 - v) ** 3,
        3 * v * (1 - v) ** 2,
        3 * v * v * (1 - v),
        v ** 3,
      ];
      const result: [number, number, number] = [0, 0, 0];
      for (let row: number = 0; row < 4; row++)
        for (let column: number = 0; column < 4; column++) {
          const control: IAutoMovieBicubicAtlasGeometry["controls"][number] =
            geometry.controls[
              geometry.patches[patch].controlIds[4 * row + column]
            ];
          const weight: number = a[column] * b[row];
          result[0] += weight * control.x;
          result[1] += weight * control.y;
          result[2] += weight * control.z;
        }
      return result;
    }
    const construction: ICompileRecoveryImageLoftConstructionItem[] = [];
    for (let span: number = 0; span < scaled.spans.length; span++)
      for (let row: number = span === 0 ? 0 : 1; row <= 2; row++) {
        const points: [number, number, number][] = [];
        for (let quarter: number = 0; quarter < 4; quarter++)
          for (let column: number = 0; column < 32; column++)
            points.push(point(4 * span + quarter, column / 32, row / 2));
        construction.push({
          id: `section.${span}.${row}`,
          closed: true,
          points,
        });
      }
    for (let meridian: number = 0; meridian < 8; meridian++) {
      const points: [number, number, number][] = [];
      for (let span: number = 0; span < scaled.spans.length; span++)
        for (let row: number = span === 0 ? 0 : 1; row <= 16; row++)
          points.push(
            point(
              4 * span + Math.floor(meridian / 2),
              (meridian % 2) / 2,
              row / 16,
            ),
          );
      construction.push({
        id: `meridian.${meridian}`,
        closed: false,
        points,
      });
    }
    const completed: IAutoMovieRecoveryResult<IAutoMovieRecoveryImageRealization> = completeRecovery(
      operator,
      "partial",
      {
        model: {
          id: recipe.objectId,
          name: null,
          origin: "generated",
          skeleton: null,
          body: null,
          asset: null,
          materials: [],
          parts: [
            {
              id: "lateral-surface",
              name: null,
              material: null,
              attachedBone: null,
              transform: null,
              geometry,
            },
          ],
        },
        construction,
        arcDeviationBoundMeters: atlas.arcDeviationBound,
      },
      [
        "Open lateral surface inferred under an aligned-ellipse prior; end caps and interior remain unobserved",
      ],
    );
    return { ...completed, warnings: [...(completed.warnings ?? []), ...(realization.warnings?.map(recoveryGeometryFinding) ?? [])] };
  } catch (failure: unknown) {
    return terminateRecovery(
      operator,
      "refused",
      [
        failure instanceof Error ? failure.message : String(failure),
      ],
    );
  }
}

/**
 * Scale each coefficient of one four-coefficient span row.
 */
function scale4(
  row: Readonly<[number, number, number, number]>,
  factor: number,
): [number, number, number, number] {
  return [row[0] * factor, row[1] * factor, row[2] * factor, row[3] * factor];
}

interface ICompileRecoveryImageLoftConstructionItem {
  id: string;
  closed: boolean;
  points: [number, number, number][];
}
