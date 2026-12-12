import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieLoftSectionBoundary,
  IAutoMovieLoftViewRead,
  IAutoMovieViewSectionField,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineStationHermite } from "../../../geometry/AutoMovieEngineStationHermite";
import { overflowsBinary64 } from "../../binary64/overflowsBinary64";
import { admit } from "./admit";
import { copy } from "./copy";
import { inverse } from "./inverse";
import { valid } from "./valid";

/** Read a bridge's interpolated station jets, returning endpoints exactly. */
export function read(
  bridge: IAutoMovieLoftSectionBoundary.IBridge,
  station: number,
): IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> {
  const fault: string | null = admit(bridge, station);
  if (fault !== null) return refuseGeometry("measurement", fault);
  const [a, b]: readonly [
    IAutoMovieLoftSectionBoundary.IEnd,
    IAutoMovieLoftSectionBoundary.IEnd,
  ] = bridge.ends;
  if (station === a.station) return { success: true, value: copy(a.inputs) };
  if (station === b.station) return { success: true, value: copy(b.inputs) };
  const H: number = b.station - a.station;
  // The second station derivative scales by 1 / H^2, which a span this
  // narrow cannot hold in binary64.
  const square: number = H * H;
  const reciprocal: number = 1 / square;
  if (overflowsBinary64(reciprocal))
    return refuseGeometry("measurement", "The native continuation's physical second derivative is not representable over this span.");
  const u: number = (station - a.station) / H;
  const rows: number[][] = [0, 1, 2].map((order: number): number[] =>
    AutoMovieEngineStationHermite.combine(
      bridge.controls[0],
      bridge.controls[1],
      AutoMovieEngineStationHermite.weights(u, H, order as 0 | 1 | 2, true),
    ),
  );
  const values: IAutoMovieViewSectionField.IStationJet[] = Array.from(
    { length: 8 },
    (_: unknown, q: number): IAutoMovieViewSectionField.IStationJet =>
      inverse([rows[0]![q]!, rows[1]![q]!, rows[2]![q]!], q < 4),
  );
  const inputs: IAutoMovieLoftViewRead.IJets = {
    extents: values.slice(0, 4),
    shoulders: values.slice(4),
  };
  return valid(inputs)
    ? { success: true, value: inputs }
    : refuseGeometry("measurement", "The native continuation's effective scalar2 overflows, underflows or reaches a shoulder boundary.");
}
