import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieViewChain } from "@automovie/interface";

import { AutoMovieEngineViewChain } from "../../../../geometry/AutoMovieEngineViewChain";
import type { Reader } from "../Reader";

/** Admit the jet reader of field inputs. */
export function reader(
  input: IAutoMovieViewChain.IFieldInput,
): IAutoMovieResult<Reader, IAutoMovieGeometryError, null> {
  return AutoMovieEngineViewChain.jets(input);
}
