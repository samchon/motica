import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieViewChain } from "@automovie/interface";

import { AutoMovieEngineViewChain } from "../../../geometry/AutoMovieEngineViewChain";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Admit the numeric chain of field inputs. */
export function section(
  input: IAutoMovieViewChain.IFieldInput,
): IAutoMovieResult<IAutoMovieViewChain.ISection, IAutoMovieGeometryError, null> {
  const chain: IAutoMovieViewChain.ISection = AutoMovieEngineViewChain.of(
    AutoMovieEngineViewChain.primal(input),
  );
  return chain.fault === null
    ? { success: true, value: chain }
    : refuseGeometry("surface", `Native split-quarter chain: ${chain.fault}`);
}
