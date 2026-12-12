import {
  AutoMovieEngineLoftViewSource,
  AutoMovieEngineViewAxis,
} from "@automovie/engine";
import type {
  IAutoMovieHumanHandParent,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanResultReason } from "../../result/humanResultReason";

/** Prepare the final normalized parent once; failed originals never become substitutes. */
export function humanHandParentPrepare(
  definition: IAutoMovieHumanSourceDefinition,
): IAutoMovieHumanHandParent.IOutput {
  const part: IAutoMovieViewPart | null = definition.part;
  if (part === null)
    throw new Error(
      "A hand attachment needs its successful actual arm original",
    );
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(part);
  if (admitted === null)
    throw new Error(
      `The actual ${part.name} has no direct original hand field: null`,
    );
  if (!admitted.success)
    throw new Error(`The actual ${part.name} has no direct original hand field: ${humanResultReason(admitted)}`);
  return {
    definition,
    part,
    domain: admitted.value.domain,
    source: admitted.value,
    coordinates: {
      length: "calibration-mm",
      phase: "radians",
      direction: "unitless",
      phaseDirection: "+u toward +v",
    },
    relief: "absent from original view definition",
    stations: part.stations.map(
      (
        station: number,
      ): IAutoMovieHumanHandParent.IOutput["stations"][number] => {
        const frame: IAutoMovieHumanHandParent.Frame = part.axis.at(station);
        return { station, frame, normal: AutoMovieEngineViewAxis.normal(frame) };
      },
    ),
  };
}
