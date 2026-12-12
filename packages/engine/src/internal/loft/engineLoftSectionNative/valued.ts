import type {
  IAutoMovieLoftViewRead,
  IAutoMovieViewChain,
  IAutoMovieViewSectionField,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { controls } from "./controls";
import { lists } from "./lists";

/** Build a value-only source's chain inputs at constant station jets. */
export function valued(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> {
  function lift(v: number): IAutoMovieViewSectionField.IStationJet {
    return [v, 0, 0];
  }
  const quarters: IAutoMovieResult<(readonly number[][])[] | undefined, IAutoMovieGeometryError, null> = lists(
    inputs.splits,
    inputs.pieces,
  );
  if (!quarters.success) return quarters;
  return controls(
    inputs.extents.map(lift),
    inputs.shoulders.map(lift),
    inputs.touch?.map(lift),
    quarters.value?.map(
      (list: readonly number[][]): IAutoMovieViewSectionField.IStationJet[][] =>
        list.map((split: number[]): IAutoMovieViewSectionField.IStationJet[] =>
          split.map(lift),
        ),
    ),
  );
}
