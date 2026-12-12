import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionSource,
  IAutoMovieConstructionView,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";
import { frameConstructionViews } from "./frameConstructionViews";
import { partConstructionViewsFullness } from "./partConstructionViewsFullness";
import { partConstructionViewsPair } from "./partConstructionViewsPair";

export function partConstructionViews(
  view: IAutoMovieConstructionView | IAutoMovieConstructionSource,
  sources?: ReadonlyMap<string, IAutoMovieViewPart>,
): IAutoMovieResult<IAutoMovieViewPart, IAutoMovieGeometryError, null> {
  if (view.type === "source") {
    const key: string = view.source;
    function missing(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
      return refuseGeometry("construction", reason, {
        path: "$input.source",
        value: key,
        expected: `A nonempty key identifying the evaluated part ${view.name}.`,
        fix: `Bind the evaluated part ${view.name} to ${key || "a nonempty invocation key"}.`,
      });
    }
    if (view.source.length === 0)
      return missing("an evaluated source needs a nonempty invocation key");
    const source: IAutoMovieViewPart | undefined = sources?.get(view.source);
    if (source === undefined)
      return missing(`evaluated source ${view.source} is absent from this invocation`);
    if (source.name !== view.name)
      return missing(`evaluated source ${view.source} does not name ${view.name}`);
    return { success: true, value: source };
  }
  const axis: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = frameConstructionViews(
    view.axis,
  );
  if (!axis.success) return axis;
  return {
    ...axis,
    value: {
      name: view.name,
      axis: axis.value,
      stations: view.stations.map(
        (s: number): number => s * CONSTRUCTION_VIEWS_SCALE,
      ),
      front: partConstructionViewsPair(view.front),
      side: partConstructionViewsPair(view.side),
      fullness: partConstructionViewsFullness(view.fullness),
      ...(view.pole === "open" ? {} : { pole: view.pole }),
      order: view.order,
      samples: view.samples,
    },
  };
}
