import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieResult,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import { AutoMovieEngineViewSection } from "../../../geometry/AutoMovieEngineViewSection";
import type { CapReading } from "./CapReading";
import { blend } from "./blend";
import { jet } from "./jet";
import { sampleLoftViewSource } from "./sampleLoftViewSource";

/** Read a view source's second-order station jets. */
export function jets(
  source: IAutoMovieLoftViewSource.ISource,
  station: number,
): IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> {
  type StationJet = IAutoMovieViewSectionField.IStationJet;
  return sampleLoftViewSource<StationJet>(
    source,
    station,
    jet,
    (sample: StationJet, sign: number): StationJet => [sign * sample[0], sign * sample[1], sign * sample[2]],
    (first: StationJet, second: StationJet): StationJet => [first[0] + second[0], first[1] + second[1], first[2] + second[2]],
    (sample: StationJet, w: CapReading): StationJet => {
      const difference: number = AutoMovieEngineViewSection.ELLIPSE - sample[0];
      return [
        blend(sample[0], w),
        w.complement * sample[1] + w.jet[1] * difference,
        w.complement * sample[2] - 2 * w.jet[1] * sample[1] + w.jet[2] * difference,
      ];
    },
  );
}
