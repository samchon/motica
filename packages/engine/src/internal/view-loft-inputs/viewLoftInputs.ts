import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieViewLoftInputsQuarters,
  AutoMovieViewLoftInputsScalar,
  IAutoMovieLoftViewSource,
  IAutoMovieViewLoftInputsInputs,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineViewOutline } from "../../geometry/AutoMovieEngineViewOutline";
import { AutoMovieEngineViewOutlineRead } from "../../geometry/AutoMovieEngineViewOutlineRead";

export function viewLoftInputs(
  part: IAutoMovieViewPart,
  source: IAutoMovieLoftViewSource.ISource | null,
  report: (contract: string, detail: string, findings?: readonly IAutoMovieGeometryError[]) => void,
): IAutoMovieViewLoftInputsInputs | null {
  const reused: Partial<Record<string, IAutoMovieViewOutline.IOutline>> = {};
  if (source !== null) {
    for (const [q, name] of [
      "front positive",
      "side positive",
      "front negative",
      "side negative",
    ].entries())
      reused[name] = source.extents[q]!;
    if (source.fullness.kind === "shoulder") {
      reused.shoulder = source.fullness.owner;
      source.fullness.departures?.forEach(
        (outline: IAutoMovieViewOutline.IOutline, q: number): void => {
          reused[`departure ${q}`] = outline;
        },
      );
    } else
      source.fullness.shoulders.forEach(
        (outline: IAutoMovieViewOutline.IOutline, q: number): void => {
          reused[`top shoulder ${q}`] = outline;
        },
      );
  }
  const ends: IAutoMovieViewOutline.IEnds = {};
  if (part.pole === "bottom" || part.pole === "both")
    ends.bottom = part.stations[0]!;
  if (part.pole === "top" || part.pole === "both")
    ends.top = part.stations[part.stations.length - 1]!;

  /*
   * Preserve source identity and every original admission/read diagnostic.
   */
  function curve(
    name: string,
    outline: IAutoMovieViewPart.IOutline,
    closing: boolean = false,
  ): AutoMovieViewLoftInputsScalar | null {
    let prepared: IAutoMovieViewOutline.IOutline | undefined = reused[name];
    if (prepared === undefined) {
      const result: IAutoMovieViewOutline.IResult =
        AutoMovieEngineViewOutline.create(outline, closing ? ends : {});
      if (!result.success) {
        for (const error of result.errors)
          report(error.contract, `${name}: ${error.reason}`, [error]);
        return null;
      }
      prepared = result.value;
    }
    const source: IAutoMovieViewOutline.IOutline = prepared;
    return (station: number): number | null => {
      const value: IAutoMovieResult<number, IAutoMovieGeometryError, null> = AutoMovieEngineViewOutlineRead.value(
        source,
        station,
      );
      if (!value.success) {
        report("outline", `${name}: ${readGeometryFailureReason(value)}`, value.errors);
        return null;
      }
      return value.value;
    };
  }

  /*
   * An absent departure is the authored constant-zero departure law.
   */
  function quarters(
    name: string,
    outlines:
      | IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline>
      | undefined,
  ): AutoMovieViewLoftInputsQuarters | null {
    if (outlines === undefined)
      return (): IAutoMovieViewPart.IQuarters<number> => [0, 0, 0, 0];
    const readers: (AutoMovieViewLoftInputsScalar | null)[] = outlines.map(
      (
        outline: IAutoMovieViewPart.IOutline,
        q: number,
      ): AutoMovieViewLoftInputsScalar | null => curve(`${name} ${q}`, outline),
    );
    if (
      readers.some(
        (reader: AutoMovieViewLoftInputsScalar | null): boolean =>
          reader === null,
      )
    )
      return null;
    // Every quarter is read, so each rejected read is reported once.
    return (station: number): IAutoMovieViewPart.IQuarters<number> | null => {
      const values: (number | null)[] = readers.map(
        (reader: AutoMovieViewLoftInputsScalar | null): number | null =>
          reader!(station),
      );
      return values.some((value: number | null): boolean => value === null)
        ? null
        : (values as IAutoMovieViewPart.IQuarters<number>);
    };
  }
  const lateral: AutoMovieViewLoftInputsScalar | null = curve(
    "front positive",
    part.front.positive,
    true,
  );
  const medial: AutoMovieViewLoftInputsScalar | null = curve(
    "front negative",
    part.front.negative,
    true,
  );
  const ahead: AutoMovieViewLoftInputsScalar | null = curve(
    "side positive",
    part.side.positive,
    true,
  );
  const behind: AutoMovieViewLoftInputsScalar | null = curve(
    "side negative",
    part.side.negative,
    true,
  );
  const fullness: IAutoMovieViewPart.IFullness = part.fullness;
  const owner: AutoMovieViewLoftInputsScalar | null =
    fullness.kind === "girth"
      ? curve("girth", fullness.girth, true)
      : fullness.kind === "shoulder"
        ? curve("shoulder", fullness.shoulder)
        : (): number => 0;
  const shoulders: AutoMovieViewLoftInputsQuarters | null =
    fullness.kind === "top"
      ? quarters("top shoulder", fullness.shoulders)
      : quarters("departure", fullness.departures);
  return lateral === null ||
    medial === null ||
    ahead === null ||
    behind === null ||
    owner === null ||
    shoulders === null
    ? null
    : { lateral, medial, ahead, behind, owner, shoulders };
}
