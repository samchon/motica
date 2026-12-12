import {
  AutoMovieEngineViewCurves,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewSection,
  AutoMovieEngineViewSectionConic,
} from "@automovie/engine";
import type {
  IAutoMovieViewCurves,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieViewSection,
} from "@automovie/interface";

import type { IHumanHeadMassPartSectionAtResult } from "./IHumanHeadMassPartSectionAtResult";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare the original source section shared by anatomical point readers.
 */
export function humanHeadMassPartSectionAt(
  part: IAutoMovieViewPart,
  y: number,
): IHumanHeadMassPartSectionAtResult {
  const source: IAutoMovieViewCurves.IResult =
    AutoMovieEngineViewCurves.create(part);
  function scalar(index: number): number {
    const outline: IAutoMovieViewOutline.IOutline | null =
      source.curves[index]!.outline;
    if (outline === null)
      throw new Error(
        `Head attachment: ${source.diagnostics.map((d: IAutoMovieViewCurves.IResult["diagnostics"][number]): string => d.detail).join("; ")}`,
      );
    const valueResult = AutoMovieEngineViewOutlineRead.value(outline, y);
    if (!valueResult.success)
      throw new Error(`Head attachment: ${humanResultReason(valueResult)}`);
    return valueResult.value;
  }
  const extents: [number, number, number, number] = [
    scalar(0),
    scalar(2),
    -scalar(1),
    -scalar(3),
  ];
  if (!extents.every((value: number): boolean => value > 0))
    throw new Error(
      `Head attachment: source axis outside its box [${extents}] at ${y}`,
    );
  if (part.fullness.kind !== "shoulder")
    throw new Error(
      "Head attachment requires the head mass's stated shoulder source",
    );
  function read(outline: IAutoMovieViewPart.IOutline): number {
    const preparedResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(outline);
    if (!preparedResult.success)
      throw new Error(`Head attachment fullness: ${humanResultReason(preparedResult)}`);
    const prepared: IAutoMovieViewOutline.IOutline = preparedResult.value;
    const valueResult = AutoMovieEngineViewOutlineRead.value(prepared, y);
    if (!valueResult.success)
      throw new Error(`Head attachment fullness: ${humanResultReason(valueResult)}`);
    return valueResult.value;
  }
  const common: number = read(part.fullness.shoulder);
  function departure(q: number): number {
    return part.fullness.kind === "shoulder" &&
      part.fullness.departures !== undefined
      ? read(part.fullness.departures[q]!)
      : 0;
  }
  const section: IAutoMovieViewSection.ISection = AutoMovieEngineViewSection.bare(
    { extents },
    [
      common + departure(0),
      common + departure(1),
      common + departure(2),
      common + departure(3),
    ],
  );
  const fault: string | null = AutoMovieEngineViewSectionConic.geometryFault(
    section,
  );
  if (fault !== null)
    throw new Error(`Head attachment section at ${y}: ${fault}`);
  return { section, extents, frame: part.axis.at(y) };
}
