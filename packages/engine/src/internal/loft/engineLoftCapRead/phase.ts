import type {
  IAutoMovieLoftCapSource,
  IAutoMovieLoftChain,
  IAutoMovieLoftPhaseReading,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftViewRead,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { place } from "../../surface-frame/engineLoftFrame/place";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { at as capAt } from "../engineLoftCapSource/at";
import { phase as reliefPhase } from "../engineLoftReliefCompose/phase";
import { phase as nativePhase } from "../engineLoftSectionNative/phase";
import { values } from "../engineLoftViewRead/values";

/**
 * Prepare the phase reader of a cap section at a station past the layers.
 *
 * A station outside retained cap ownership succeeds with null.
 */
export function phase(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftPhaseReading> | null, IAutoMovieGeometryError, null> {
  const owner: IAutoMovieLoftCapSource.ISource | null =
    capAt(chain, station);
  if (owner === null) return { success: true, value: null };
  const result: IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> =
    values(chain.nativeSource!.data, station);
  if (!result.success) return result;
  const inputs: IAutoMovieLoftViewRead.IValues = result.value;
  const frame: IAutoMovieLoftSectionFrame = owner.axis.at(station);
  const collapsed: boolean =
    station === owner.station &&
    inputs.extents.every((x: number): boolean => x === 0);
  if (
    station === owner.station &&
    (!collapsed ||
      frame.origin.some(
        (x: number, k: number): boolean => x !== owner.point[k],
      ))
  )
    return refuseGeometry(
      "surface",
      "The original cap tip differs from its actual collapsed source.",
      { path: "$input.station", value: station },
    );
  const local: ReturnType<typeof nativePhase> | null =
    collapsed ? null : nativePhase(inputs);
  if (local?.success === false) return local;
  return { ...result, value(phi: number): IAutoMovieResult<IAutoMovieLoftPhaseReading, IAutoMovieGeometryError, null> {
    let p: [number, number, number];
    let t: [number, number, number];
    if (local === null) {
      p = [...owner.point];
      t = [0, 0, 0];
    } else {
      const read: ReturnType<typeof local.value> = local.value(phi);
      if (!read.success) return read;
      const at = read.value;
      p = place(frame, at.p[0], at.p[1]);
      t = [0, 1, 2].map(
        (k: number): number => at.t[0] * frame.u[k]! + at.t[1] * frame.v[k]!,
      ) as [number, number, number];
    }
    const relieved: ReturnType<typeof reliefPhase> = reliefPhase({ p, t }, chain.reliefs ?? [], station, phi, collapsed);
    return relieved.success ? { ...relieved, value: { p, t } } : relieved;
  } };
}
