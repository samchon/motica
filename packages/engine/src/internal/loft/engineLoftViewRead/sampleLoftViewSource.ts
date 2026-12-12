import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftViewSource,
  IAutoMovieResult,
  IAutoMovieViewOutline,
} from "@automovie/interface";

import { mapGeometryFailureReason } from "../../geometry-result/mapGeometryFailureReason";
import type { CapReading } from "./CapReading";
import type { ILoftViewSample } from "./ILoftViewSample";
import { SPLIT } from "./SPLIT";
import { cap } from "./cap";
import { chained } from "./chained";
import { structure } from "./structure";

/** Sample each declared outline once and retain its findings. */
export function sampleLoftViewSource<T>(
  source: IAutoMovieLoftViewSource.ISource,
  station: number,
  read: (outline: IAutoMovieViewOutline.IOutline, station: number, name: string) => IAutoMovieResult<T, IAutoMovieGeometryError, null>,
  scale: (value: T, sign: number) => T,
  add: (first: T, second: T) => T,
  blend: (value: T, cap: CapReading) => T,
): IAutoMovieResult<ILoftViewSample<T>, IAutoMovieGeometryError, null> {
  const accepted: ReturnType<typeof structure> = structure(source);
  const describe = (reason: string): string => `View source at station ${station} mm: ${reason}`;
  if (!accepted.success) return mapGeometryFailureReason(accepted, describe);
  const errors: IAutoMovieGeometryError[] = [];
  const warnings: IAutoMovieGeometryError[] = [...(accepted.warnings ?? [])];

  /** Read an ordered list of equally owned outlines. */
  function list(
    outlines: readonly IAutoMovieViewOutline.IOutline[],
    label: (index: number) => string,
    map: (value: T, index: number) => T = (value: T): T => value,
  ): T[] {
    const values: T[] = [];
    for (const [index, outline] of outlines.entries()) {
      const sampled: IAutoMovieResult<T, IAutoMovieGeometryError, null> =
        read(outline, station, label(index));
      if (sampled.success) values.push(map(sampled.value, index));
      else errors.push(...mapGeometryFailureReason(sampled, describe).errors);
      if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    }
    return values;
  }

  const extents: T[] = list(source.extents, (q: number): string => `extent ${q}`, (value: T, q: number): T => scale(value, q < 2 ? 1 : -1));
  const fullness: IAutoMovieLoftViewSource.ISource["fullness"] = source.fullness;
  let shoulders: T[];
  if (fullness.kind === "top")
    shoulders = list(fullness.shoulders, (q: number): string => `top shoulder ${q}`);
  else {
    const owner: T | undefined = list([fullness.owner], (): string => "shoulder")[0];
    const departures: T[] | null = fullness.departures === null
      ? null
      : list(fullness.departures, (q: number): string => `departure ${q}`);
    shoulders = owner === undefined ? []
      : departures === null ? [owner, owner, owner, owner]
      : departures.map((departure: T): T => add(owner, departure));
  }
  const w: CapReading = cap(source.caps, station);
  const eased: boolean = w.active && !chained(source);
  const output: ILoftViewSample<T> = {
    extents,
    shoulders: shoulders.map((value: T): T => eased ? blend(value, w) : scale(value, 1)),
  };
  if (fullness.kind === "top") {
    if (fullness.touch !== null)
      output.touch = list(fullness.touch, (q: number): string => `touch ${q}`);
    if (fullness.splits !== null)
      output.splits = fullness.splits.map((split: readonly IAutoMovieViewOutline.IOutline[], q: number): T[] =>
        list(split, (k: number): string => `split ${q} ${SPLIT[k]}`),
      );
    if (fullness.pieces !== null)
      output.pieces = fullness.pieces.map((quarter: readonly (readonly IAutoMovieViewOutline.IOutline[])[], q: number): T[][] =>
        quarter.map((split: readonly IAutoMovieViewOutline.IOutline[], j: number): T[] =>
          list(split, (k: number): string => `quarter ${q} point ${j} ${SPLIT[k]}`),
        ),
      );
  }
  const finding: Pick<IAutoMovieResult.ISuccess<ILoftViewSample<T>, IAutoMovieGeometryError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: output, ...finding }
    : { success: false, value: null, errors, ...finding };
}
