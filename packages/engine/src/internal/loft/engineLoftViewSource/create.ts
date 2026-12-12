import type {
  AutoMovieLoftViewSourceOutlines,
  AutoMovieLoftViewSourceSplit,
  IAutoMovieLoftViewSource,
  IAutoMovieLoftViewSourceCap,
  IAutoMovieLoftViewSourceFullness,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieViewPartShoulder,
  IAutoMovieViewPartTop,
} from "@automovie/interface";

import { readViewOutlineError } from "../../curve/engineViewOutline/readViewOutlineError";
import { curve } from "./curve";
import { group } from "./group";

/**
 * Build the loft view source of a part's outlines.
 *
 * Returns `null` for a girth-fullness part. Collect independent outline failures.
 */
export function create(
  part: IAutoMovieLoftViewSource.IInput,
): IAutoMovieLoftViewSource.IResult | null {
  if (part.fullness.kind === "girth") return null;
  const findings: IAutoMovieViewOutline.IError[] = [];
  const first: number | undefined = part.stations[0];
  const last: number | undefined = part.stations[part.stations.length - 1];
  if (first === undefined || last === undefined || last <= first)
    return {
      success: false,
      value: null,
      errors: [readViewOutlineError("outline", "$input.stations", part.stations,
        "The view source has no increasing declared station interval.",
      )],
    };
  const ends: IAutoMovieViewOutline.IEnds = {};
  if (part.pole === "bottom" || part.pole === "both") ends.bottom = first;
  if (part.pole === "top" || part.pole === "both") ends.top = last;
  const original: IAutoMovieViewPart.IOutline[] = [
    part.front.positive,
    part.side.positive,
    part.front.negative,
    part.side.negative,
  ];
  const lateral: IAutoMovieViewOutline.IOutline | null = curve(
    part.front.positive,
    ends,
    "front positive",
    findings,
    "$input.front.positive",
  );
  const medial: IAutoMovieViewOutline.IOutline | null = curve(
    part.front.negative,
    ends,
    "front negative",
    findings,
    "$input.front.negative",
  );
  const ahead: IAutoMovieViewOutline.IOutline | null = curve(
    part.side.positive,
    ends,
    "side positive",
    findings,
    "$input.side.positive",
  );
  const behind: IAutoMovieViewOutline.IOutline | null = curve(
    part.side.negative,
    ends,
    "side negative",
    findings,
    "$input.side.negative",
  );
  const extents: AutoMovieLoftViewSourceOutlines | null =
    lateral === null || medial === null || ahead === null || behind === null
      ? null
      : [lateral, ahead, medial, behind];
  const fullness: IAutoMovieViewPartShoulder | IAutoMovieViewPartTop =
    part.fullness;
  let admitted: IAutoMovieLoftViewSourceFullness | null;
  if (fullness.kind === "top") {
    const shoulders: AutoMovieLoftViewSourceOutlines | null = group(
      fullness.shoulders,
      {},
      "top shoulder",
      findings,
      "$input.fullness.shoulders",
    );
    // A touch offset and a split's point are chart coordinates of the section like the extents, so at a pole they close in the same pole
    // parameter and every coordinate of a cap section falls together; an angle or a shoulder is no length and keeps its own parameter.
    const touch: AutoMovieLoftViewSourceOutlines | null =
      fullness.touch === undefined
        ? null
        : group(fullness.touch, ends, "touch", findings, "$input.fullness.touch");
    function admit(
      split: IAutoMovieViewPart.ISplit,
      name: string,
      path: string,
    ): AutoMovieLoftViewSourceSplit | null {
      const parts: (IAutoMovieViewOutline.IOutline | null)[] = [
        curve(split.u, ends, `${name} u`, findings, `${path}.u`),
        curve(split.v, ends, `${name} v`, findings, `${path}.v`),
        curve(split.angle, {}, `${name} angle`, findings, `${path}.angle`),
        curve(split.shoulder, {}, `${name} shoulder`, findings, `${path}.shoulder`),
      ];
      return parts.some(
        (p: IAutoMovieViewOutline.IOutline | null): boolean => p === null,
      )
        ? null
        : [parts[0]!, parts[1]!, parts[2]!, parts[3]!];
    }
    const splits: (AutoMovieLoftViewSourceSplit | null)[] | null =
      fullness.splits === undefined
        ? null
        : fullness.splits.map(
            (
              split: IAutoMovieViewPart.ISplit,
              q: number,
            ): AutoMovieLoftViewSourceSplit | null =>
              admit(split, `split ${q}`, `$input.fullness.splits[${q}]`),
          );
    const pieces: (AutoMovieLoftViewSourceSplit | null)[][] | null =
      fullness.pieces === undefined
        ? null
        : fullness.pieces.map(
            (
              list: IAutoMovieViewPart.ISplit[],
              q: number,
            ): (AutoMovieLoftViewSourceSplit | null)[] =>
              list.map(
                (
                  split: IAutoMovieViewPart.ISplit,
                  j: number,
                ): AutoMovieLoftViewSourceSplit | null =>
                  admit(split, `quarter ${q} point ${j}`, `$input.fullness.pieces[${q}][${j}]`),
              ),
          );
    const both: boolean =
      fullness.splits !== undefined && fullness.pieces !== undefined;
    if (both)
      findings.push(readViewOutlineError("outline", "$input.fullness", ["splits", "pieces"],
        "A top fullness declares both one split per quarter and a split list per quarter; it declares one of them.",
      ));
    if (pieces !== null && pieces.length !== 4)
      findings.push(readViewOutlineError("outline", "$input.fullness.pieces", pieces.length, "A top fullness split list needs four quarters."));
    const failed: boolean =
      both ||
      shoulders === null ||
      (fullness.touch !== undefined && touch === null) ||
      (splits !== null &&
        splits.some(
          (s: AutoMovieLoftViewSourceSplit | null): boolean => s === null,
        )) ||
      (pieces !== null &&
        (pieces.length !== 4 ||
          pieces.some(
            (list: (AutoMovieLoftViewSourceSplit | null)[]): boolean =>
              list.some(
                (s: AutoMovieLoftViewSourceSplit | null): boolean =>
                  s === null,
              ),
          )));
    admitted = failed
      ? null
      : {
          kind: "top",
          shoulders: shoulders!,
          touch,
          splits:
            splits === null
              ? null
              : [splits[0]!, splits[1]!, splits[2]!, splits[3]!],
          pieces:
            pieces === null
              ? null
              : [
                  pieces[0] as AutoMovieLoftViewSourceSplit[],
                  pieces[1] as AutoMovieLoftViewSourceSplit[],
                  pieces[2] as AutoMovieLoftViewSourceSplit[],
                  pieces[3] as AutoMovieLoftViewSourceSplit[],
                ],
        };
  } else {
    const owner: IAutoMovieViewOutline.IOutline | null = curve(
      fullness.shoulder,
      {},
      "shoulder",
      findings,
      "$input.fullness.shoulder",
    );
    const departures: AutoMovieLoftViewSourceOutlines | null =
      fullness.departures === undefined
        ? null
        : group(fullness.departures, {}, "departure", findings, "$input.fullness.departures");
    admitted =
      owner === null ||
      (fullness.departures !== undefined && departures === null)
        ? null
        : { kind: "shoulder", owner, departures };
  }
  const warnings: IAutoMovieViewOutline.IError[] = findings.filter(
    (finding: IAutoMovieViewOutline.IError): boolean => finding.severity === "warning",
  );
  if (extents === null || admitted === null)
    return {
      success: false,
      value: null,
      errors: findings.filter(
        (finding: IAutoMovieViewOutline.IError): boolean => finding.severity === "error",
      ),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  const tips: number[] = [ends.bottom, ends.top].flatMap(
    (s: number | undefined): number[] => (s === undefined ? [] : [s]),
  );
  const knots: number[] = original
    .flatMap((o: IAutoMovieViewPart.IOutline): number[] =>
      o.knots.map((k: IAutoMovieViewPart.IKnot): number => k.station),
    )
    .filter((s: number): boolean => !tips.includes(s));
  const caps: IAutoMovieLoftViewSourceCap[] = part.stations.some(
    (s: number): boolean => !tips.includes(s),
  )
    ? tips.map((pole: number): IAutoMovieLoftViewSourceCap => {
        const near: number | null =
          knots.length === 0
            ? null
            : pole === first
              ? Math.min(...knots)
              : Math.max(...knots);
        return {
          pole,
          near,
          span: near === null ? null : Math.abs(near - pole),
        };
      })
    : [];
  return {
    success: true,
    ...(warnings.length === 0 ? {} : { warnings }),
    value: {
      kind: "view",
      extents,
      fullness: admitted,
      domain: [first, last],
      caps,
    },
  };
}
