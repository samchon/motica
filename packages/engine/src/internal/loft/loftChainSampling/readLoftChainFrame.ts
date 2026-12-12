import type {
  IAutoMovieLoftCapSource,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineLoftCapSource } from "../../../geometry/AutoMovieEngineLoftCapSource";
import { frame } from "../../surface-frame/engineLoftFrameSource/frame";
import { admitLayerStation } from "./admitLayerStation";
import { readLoftChainLayerBracket } from "./readLoftChainLayerBracket";

/**
 * Read a chain's section frame at a station, from its cap axis past the layers.
 */
export function readLoftChainFrame(
  chain: IAutoMovieLoftChain,
  s: number,
  bracket?: readonly [number, number],
): IAutoMovieResult<IAutoMovieLoftSectionFrame, IAutoMovieGeometryError, null> {
  const cap: IAutoMovieLoftCapSource.ISource | null =
    AutoMovieEngineLoftCapSource.at(chain, s);
  if (cap !== null) return { success: true, value: cap.axis.at(s) };
  if (bracket !== undefined) return frame(chain, s, bracket[0], bracket[1]);
  const admitted = admitLayerStation(chain, s);
  if (!admitted.success) return admitted;
  const [lo, hi] = readLoftChainLayerBracket(chain, s);
  return frame(chain, s, lo, hi);
}
