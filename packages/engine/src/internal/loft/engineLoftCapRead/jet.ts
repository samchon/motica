import type {
  IAutoMovieLoftCapRead,
  IAutoMovieLoftCapSource,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewRead,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { at } from "../engineLoftCapSource/at";
import { jet as nativeJet } from "../engineLoftSectionNative/jet";
import { jets } from "../engineLoftViewRead/jets";
import { finite } from "./finite";

/**
 * Read the second-order jet of a cap at a station past the layers.
 *
 * A station outside retained cap ownership succeeds with null.
 */
export function jet(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieLoftCapRead.IJetResult {
  const owner: IAutoMovieLoftCapSource.ISource | null =
    at(chain, station);
  if (owner === null) return { success: true, value: null };
  if (station === owner.station)
    return refuseGeometry(
      "surface",
      "The collapsed original pole has no regular physical2 chart.",
      { path: "$input.station", value: station },
    );
  const inputs: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> =
    jets(chain.nativeSource!.data, station);
  if (!inputs.success) return inputs;
  if (owner.axis.jet === undefined)
    return refuseGeometry(
      "surface",
      "The original cap axis has no physical2 owner.",
      { path: "$input.axis.jet", value: station },
    );
  const frame: ReturnType<NonNullable<typeof owner.axis.jet>> =
    owner.axis.jet(station);
  if (
    frame === null ||
    ![frame.value, frame.first, frame.second].every(finite)
  )
    return refuseGeometry(
      "surface",
      "The original cap axis has no physical2 at this station.",
      { path: "$input.axis.jet", value: station },
    );
  const local: ReturnType<typeof nativeJet> = nativeJet(inputs.value);
  if (!local.success) return local;
  return { ...local, value: {
    native: local.value,
    f: [frame.value, frame.first, frame.second].map(
      (value: IAutoMovieLoftSectionFrame): number[] => [
        ...value.origin,
        ...value.u,
        ...value.v,
      ],
    ),
  } };
}
