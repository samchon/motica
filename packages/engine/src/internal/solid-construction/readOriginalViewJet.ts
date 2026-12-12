import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieResult,
  IAutoMovieAxis,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieLoftWorldJetWorld,
  IAutoMovieSolidSurface,
  IAutoMovieViewAxisJet,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftSectionNative } from "../../geometry/AutoMovieEngineLoftSectionNative";
import { AutoMovieEngineLoftViewRead } from "../../geometry/AutoMovieEngineLoftViewRead";
import { loftWorldJet } from "../view-loft-inputs/loftWorldJet";
import { readOriginalViewJetFrameRows } from "./readOriginalViewJetFrameRows";

/**
 * Read an original positive section's world jet without first lofting it.
 *
 * Source and axis must belong to the same immutable original part, and the
 * axis's jet must differentiate its map in this station coordinate. No chain,
 * fitted frame, lift, relief or Cartesian extension is read. A finite jet does
 * not prove regularity, outward orientation or domain ownership. A source
 * failure or absent axis jet returns a named reason; exceptions from the axis
 * callback keep their identity.
 */
export function readOriginalViewJet(
  source: IAutoMovieLoftViewSource.ISource,
  axis: IAutoMovieAxis,
  station: number,
  phase: number,
): IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> {
  const readAxis: IAutoMovieAxis["jet"] = axis.jet;
  if (readAxis === undefined)
    return refuseGeometry("construction", "Original view world2 requires actual axis2, not frame values alone.");
  const inputs: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> =
    AutoMovieEngineLoftViewRead.jets(source, station);
  if (!inputs.success)
    return mapGeometryFailureReason(inputs, (reason) => `Original view world2: ${reason}`);

  const frame: IAutoMovieViewAxisJet.IJet | null = readAxis.call(axis, station);
  if (frame === null)
    return refuseGeometry("construction", `Original view world2 has no axis2 at station ${station} mm.`);
  const rows: number[][] = readOriginalViewJetFrameRows(frame);

  const sampler = AutoMovieEngineLoftSectionNative.jet(inputs.value);
  if (!sampler.success)
    return mapGeometryFailureReason(sampler, (reason) => `Original view world2: ${reason}`);
  const local = sampler.value(phase);
  if (!local.success)
    return mapGeometryFailureReason(local, (reason) => `Original view world2: ${reason}`);
  const world: IAutoMovieLoftWorldJetWorld = loftWorldJet(local.value, rows);
  return {
    success: true,
    value: {
      p: world.p,
      u: world.s,
      v: world.t,
      uu: world.ss,
      uv: world.st,
      vv: world.tt,
    },
  };
}
