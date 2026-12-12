import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
} from "@automovie/engine";
import type {
  IAutoMovieLoftSectionJet,
  AutoMovieVector3Tuple,
  IAutoMovieHumanHeadTapeSource,
  IAutoMovieHumanHeadTapeStation,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadTapeStationVector } from "../head-tape-station/humanHeadTapeStationVector";
import type { IHumanHeadTapeSourceLocated } from "./IHumanHeadTapeSourceLocated";
import { humanHeadTapeSourceLocate } from "./humanHeadTapeSourceLocate";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * The unchanged final phase/physical2 reading, with a caller-owned Point0
 * inverse.
 */
export function humanHeadTapeSourcePath(
  reader: IAutoMovieHumanHeadTapeSource.IReader,
  plane: IAutoMovieHumanHeadTapeSource.IPlane,
  phase: number,
  sources: IAutoMovieHumanHeadTapeStation.IOutput,
): IAutoMovieHumanHeadTapeSource.IReading {
  const selected: IHumanHeadTapeSourceLocated = humanHeadTapeSourceLocate(
    plane,
    phase,
    sources.point,
  );
  const station: number = selected.station;
  const original: IAutoMovieHumanHeadTapeStation.IReading = sources.value(
    station,
    phase,
    selected.source,
  );
  const turn: AutoMovieVector3Tuple = humanHeadTapeStationVector(
    original.frame,
    original.local.t,
  );
  if (plane.b === 0)
    return { station, point: original.point, derivative: turn };
  const inputs = AutoMovieEngineLoftViewRead.jets(reader.source, station);
  const frame:
    | ReturnType<NonNullable<IAutoMovieViewPart["axis"]["jet"]>>
    | undefined = reader.part.axis.jet?.(station);
  if (!inputs.success || frame === null || frame === undefined)
    throw new Error(
      `Head tape physical source/frame derivative unavailable: ${!inputs.success ? humanResultReason(inputs) : station}`,
    );
  const local: IAutoMovieLoftSectionJet =
    humanCalibratedSection(AutoMovieEngineLoftSectionNative.jet(inputs.value))(phase);
  const along: AutoMovieVector3Tuple = frame.first.origin.map(
    (x: number, i: number): number =>
      x +
      frame.first.u[i]! * local.p[0] +
      frame.value.u[i]! * local.s[0] +
      frame.first.v[i]! * local.p[1] +
      frame.value.v[i]! * local.s[1],
  ) as AutoMovieVector3Tuple;
  const denominator: number = along[1] - plane.b * along[0];
  if (denominator <= 0 || Math.abs(denominator) === Infinity)
    throw new Error(
      "Head tape plane is not a regular positively oriented source loop",
    );
  const rate: number = -(turn[1] - plane.b * turn[0]) / denominator;
  const derivative: AutoMovieVector3Tuple = turn.map(
    (x: number, i: number): number => x + rate * along[i]!,
  ) as AutoMovieVector3Tuple;
  if (!derivative.every((value: number): boolean => Math.abs(value) !== Infinity))
    throw new Error("Head tape has an overflowed original world tangent");
  return { station, point: original.point, derivative };
}
