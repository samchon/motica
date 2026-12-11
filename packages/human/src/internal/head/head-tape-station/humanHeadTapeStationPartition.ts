import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanHeadTapeSource,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewSource,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadTapeStationVector } from "./humanHeadTapeStationVector";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Keep quadrature inside each original scalar span instead of integrating
 * across its knot planes.
 */
export function humanHeadTapeStationPartition(
  reader: IAutoMovieHumanHeadTapeSource.IReader,
  plane: IAutoMovieHumanHeadTapeSource.IPlane,
): number[] {
  const cuts: number[] = [
    0,
    Math.PI / 2,
    Math.PI,
    (3 * Math.PI) / 2,
    2 * Math.PI,
  ];
  if (plane.b === 0) return cuts;
  const fields: readonly IAutoMovieViewOutline.IOutline[] = [
    ...reader.source.extents,
    ...(reader.source.fullness.kind === "top"
      ? reader.source.fullness.shoulders
      : [
          reader.source.fullness.owner,
          ...(reader.source.fullness.departures ?? []),
        ]),
  ];
  const stations: number[] = [
    ...new Set([
      ...reader.part.stations,
      ...fields.flatMap((outline: IAutoMovieViewOutline.IOutline): number[] =>
        outline.knots.map(
          (knot: IAutoMovieViewPart.IKnot): number => knot.station,
        ),
      ),
      ...reader.source.caps.flatMap(
        (cap: IAutoMovieLoftViewSource.ISource["caps"][number]): number[] =>
          cap.near === null ? [cap.pole] : [cap.pole, cap.near],
      ),
    ]),
  ].filter(
    (station: number): boolean =>
      station > plane.range.start && station < plane.range.end,
  );
  for (const station of stations) {
    const inputsResult = AutoMovieEngineLoftViewRead.values(
      reader.source,
      station,
    );
    if (!inputsResult.success)
      throw new Error(`Head tape original span: ${humanResultReason(inputsResult)}`);
    const inputs = inputsResult.value;
    const native: (phase: number) => [number, number] =
      humanCalibratedSection(AutoMovieEngineLoftSectionNative.point(inputs));
    const frame: IAutoMovieLoftSectionFrame = reader.part.axis.at(station);
    if (
      Math.hypot(
        frame.u[0] - 1,
        frame.u[1],
        frame.u[2],
        frame.v[0],
        frame.v[1],
        frame.v[2] - 1,
      ) >
      64 * Number.EPSILON
    )
      throw new Error(
        "Head tape source-span partition requires its authored upright X/Z chart",
      );
    function residual(phase: number): number {
      const local: ReturnType<typeof native> = native(phase);
      const point: AutoMovieVector3Tuple = humanHeadTapeStationVector(frame, local).map(
        (x: number, i: number): number => x + frame.origin[i]!,
      ) as AutoMovieVector3Tuple;
      return point[1] - plane.a - plane.b * point[0];
    }
    for (let quarter: number = 0; quarter < 4; quarter++) {
      let low: number = (quarter * Math.PI) / 2;
      let high: number = ((quarter + 1) * Math.PI) / 2;
      const start: number = residual(low);
      const end: number = residual(high);
      if (start === 0) cuts.push(low);
      if (end === 0) cuts.push(high);
      if (start === 0 || end === 0 || start > 0 === end > 0) continue;
      for (let iteration: number = 0; iteration < 56; iteration++) {
        const middle: number = (low + high) / 2;
        if (middle === low || middle === high) break;
        if (residual(middle) > 0 === start > 0) low = middle;
        else high = middle;
      }
      cuts.push((low + high) / 2);
    }
  }
  return [...new Set(cuts)].sort((a: number, b: number): number => a - b);
}
