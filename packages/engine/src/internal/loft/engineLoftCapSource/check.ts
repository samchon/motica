import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftCapSource,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { validate as validateFrameSource } from "../../surface-frame/engineLoftFrameSource/validate";
import { validate as validateSectionSource } from "../engineLoftSectionSource/validate";
import type { Pole } from "./Pole";
import { binding } from "./binding";

/** Check a cap source fully against its chain's end. */
export function check(
  chain: IAutoMovieLoftChain,
  pole: Pole,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  const source: IAutoMovieLoftCapSource.ISource = pole.source!;
  if (source.point.length !== 3)
    return refuseGeometry(
      "surface",
      `The retained original ${pole.end} cap of ${chain.name} is malformed.`,
      { path: "$input.pole.source.point", value: source.point },
    );
  const index: number = pole.end === "bottom" ? 0 : chain.layers.length - 1;
  const layer: IAutoMovieLoftChain.ILayer = chain.layers[index]!;
  const admitted = validateSectionSource(chain, index, index);
  if (!admitted.success) return admitted;
  const native = admitted.value;
  const frame = validateFrameSource(layer);
  if (!frame.success) return frame;
  if (
    native === null ||
    source.station !== native.data.domain[pole.end === "bottom" ? 0 : 1] ||
    source.adjacent !== layer.y ||
    !(pole.end === "bottom"
      ? source.station < layer.y
      : source.station > layer.y) ||
    binding(layer) !== source.boundary ||
    JSON.stringify(native.data) !== source.scalar ||
    pole.point.some((x: number, k: number): boolean => x !== source.point[k]) ||
    layer.lift !== undefined
  )
    return refuseGeometry(
      "surface",
      `The retained original ${pole.end} cap of ${chain.name} is stale or unsupported.`,
      { path: "$input.pole.source", value: source.station },
    );
  return { success: true, value: null };
}
