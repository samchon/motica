import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieLoftViewRead,
  IAutoMovieViewChain,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineViewChain } from "../../../geometry/AutoMovieEngineViewChain";
import { declares } from "./declares";
import { valued } from "./valued";

/**
 * Build the numeric chain section of a view source.
 *
 * Refuses a source declaring no touch offset or split.
 */
export function chain(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieViewChain.ISection, IAutoMovieGeometryError, null> {
  if (!declares(inputs))
    return refuseGeometry("surface", "the source declares no touch offset or split; it is a four-quarter section");
  const input: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> =
    valued(inputs);
  if (!input.success) return input;
  const prepared: IAutoMovieViewChain.ISection = AutoMovieEngineViewChain.of(
    AutoMovieEngineViewChain.primal(input.value),
  );
  return prepared.fault === null
    ? { ...input, value: prepared }
    : refuseGeometry("surface", prepared.fault);
}
