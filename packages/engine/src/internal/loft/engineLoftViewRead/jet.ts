import { mapGeometryFailureReason } from "../../geometry-result/mapGeometryFailureReason";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieViewOutline,
  IAutoMovieViewSectionField,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { at } from "../../curve/engineViewOutlineRead/at";

/** Read an outline's required second-order station jet, never inferred. */
export function jet(
  outline: IAutoMovieViewOutline.IOutline,
  station: number,
  name: string,
): IAutoMovieResult<IAutoMovieViewSectionField.IStationJet, IAutoMovieGeometryError, null> {
  const result: IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> = at(
    outline,
    station,
  );
  if (!result.success)
    return mapGeometryFailureReason(result, (reason: string): string => `${name}: ${reason}`);
  const reading: IAutoMovieViewOutline.IReading = result.value;
  if (reading.stationJet === null)
    return refuseGeometry(
      "measurement",
      `${name}: physical source2 is unavailable (${reading.stationJetStatus}).`,
      { path: "$input.station", value: station },
    );
  return { ...result, value: [reading.value, reading.stationJet[0], reading.stationJet[1]] };
}
