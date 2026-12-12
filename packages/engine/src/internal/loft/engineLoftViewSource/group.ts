import type {
  AutoMovieLoftViewSourceOutlines,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { readViewOutlineError } from "../../curve/engineViewOutline/readViewOutlineError";
import { curve } from "./curve";

/** Admit every quarter, even after another fails. */
export function group(
  outlines: readonly IAutoMovieViewPart.IOutline[],
  ends: IAutoMovieViewOutline.IEnds,
  name: string,
  findings: IAutoMovieViewOutline.IError[],
  path: string = "$input",
): AutoMovieLoftViewSourceOutlines | null {
  const values: (IAutoMovieViewOutline.IOutline | null)[] = outlines.map(
    (
      outline: IAutoMovieViewPart.IOutline,
      q: number,
    ): IAutoMovieViewOutline.IOutline | null =>
      curve(outline, ends, `${name} ${q}`, findings, `${path}[${q}]`),
  );
  if (values.length !== 4) {
    findings.push(readViewOutlineError("outline", path, values.length, `${name} requires four quarter outlines`));
    return null;
  }
  if (
    values.some(
      (value: IAutoMovieViewOutline.IOutline | null): boolean => value === null,
    )
  )
    return null;
  return [values[0]!, values[1]!, values[2]!, values[3]!];
}
