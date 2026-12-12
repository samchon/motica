import type {
  IAutoMovieBuiltPlacementBody,
  IAutoMovieBuiltPopulation,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieResolveBuiltPlacementBody,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { AutoMovieEngineFraming } from "../../film/AutoMovieEngineFraming";
import { instanceSetPlacementBounds } from "./instanceSetPlacementBounds";

export function resolvePlacementBody(
  props: IAutoMovieResolveBuiltPlacementBody.IProps,
): IAutoMovieResult<IAutoMovieBuiltPlacementBody | null, IAutoMovieConstraintError, null> {
  if (props.target.kind === "element") {
    const solids: readonly IAutoMovieSubjectBox[] | null | undefined =
      props.parts(props.target.id);
    const union: IAutoMovieSubjectBox | null =
      solids === null || solids === undefined
        ? null
        : AutoMovieEngineFraming.unionSubjectBoxes(solids);
    if (solids === null || solids === undefined || union === null)
      return { success: true, value: null };
    return {
      success: true,
      value: {
        bounds: {
          ...union,
          basis:
            union.min.x === union.max.x &&
            union.min.y === union.max.y &&
            union.min.z === union.max.z
              ? "element-origin-point"
              : "element-geometry-bounds",
        },
        solids,
      },
    };
  }
  const id: string = props.target.id;
  const populations: readonly IAutoMovieBuiltPopulation[] = props.environment.populations ?? [];
  const index: number = populations.findIndex((candidate) => candidate.set.id === id);
  const population: IAutoMovieBuiltPopulation | undefined = populations[index];
  if (population === undefined) return { success: true, value: null };
  const measured = instanceSetPlacementBounds(
    population.set,
    population.prototypeBounds,
    `$input.populations[${index}]`,
  );
  if (!measured.success) return measured;
  const bounds: IAutoMovieBuiltPlacementBody["bounds"] = {
    ...measured.value,
    basis: "population-placement-bounds",
  };
  return { ...measured, value: { bounds, solids: [bounds] } };
}
