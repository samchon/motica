import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
} from "@automovie/engine";
import type {
  IAutoMovieHumanTrunkConnection,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Read the complete original regular family and its actual frame2 before
 * constructing either adjoining loft.
 */
export function humanTrunkConnectionCaptureOriginal(
  part: IAutoMovieViewPart,
  station: number,
): IAutoMovieHumanTrunkConnection.IConnection {
  const prepared: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(part);
  if (prepared === null || !prepared.success)
    throw new Error(
      `Canonical neck needs its actual direct original: ${prepared === null ? "[]" : humanResultReason(prepared)}`,
    );
  const source: IAutoMovieLoftViewSource.ISource = prepared.value;
  const inputsResult = AutoMovieEngineLoftViewRead.jets(source, station);
  if (!inputsResult.success) throw new Error(humanResultReason(inputsResult));
  const inputs = inputsResult.value;
  humanCalibratedSection(AutoMovieEngineLoftSectionNative.jet(inputs))(0);
  const frame: ReturnType<NonNullable<IAutoMovieViewPart["axis"]["jet"]>> =
    part.axis.jet?.(station) ?? null;
  if (
    frame === null ||
    [frame.value, frame.first, frame.second].some(
      (row: NonNullable<typeof frame>["value"]): boolean =>
        [...row.origin, ...row.u, ...row.v].some(
          (value: number): boolean => Math.abs(value) === Infinity,
        ),
    )
  )
    throw new Error(
      "Canonical neck needs its actual complete physical frame2",
    );
  if (
    frame.value.origin[1] !== station ||
    frame.first.origin[1] !== 1 ||
    frame.second.origin[1] !== 0 ||
    frame.value.origin[2] !== 0 ||
    frame.first.origin[2] !== 0 ||
    frame.second.origin[2] !== 0 ||
    frame.value.u.some(
      (v: number, i: number): boolean => v !== [1, 0, 0][i],
    ) ||
    frame.value.v.some(
      (v: number, i: number): boolean => v !== [0, 0, 1][i],
    ) ||
    [
      ...frame.first.u,
      ...frame.first.v,
      ...frame.second.u,
      ...frame.second.v,
    ].some((v: number): boolean => v !== 0)
  )
    throw new Error(
      "Canonical neck needs its actual unit-height, fixed +X/+Z regular frame2",
    );
  return {
    boundary: {
      y: station,
      frame: frame.value,
      frameSlopes: frame.first,
      frameCurvatures: frame.second,
    },
    field: { kind: "native", inputs },
    original: { part, source },
  };
}
