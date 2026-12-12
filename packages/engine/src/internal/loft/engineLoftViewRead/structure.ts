import type { IAutoMovieGeometryError, IAutoMovieLoftViewSource, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Admit the declared station domain and its cap supports. */
export function structure(source: IAutoMovieLoftViewSource.ISource): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (source.domain[1] <= source.domain[0] || source.caps.length > 2)
    return refuseGeometry("surface", "The present view source is malformed.");
  const poles: Set<number> = new Set();
  for (const entry of source.caps) {
    if (!source.domain.includes(entry.pole) || poles.has(entry.pole))
      return refuseGeometry("surface", "A present cap has no unique declared domain endpoint.");
    poles.add(entry.pole);
    if (entry.span === null) {
      if (entry.near !== null)
        return refuseGeometry("surface", "A constant cap has an inconsistent support endpoint.");
    } else if (
      entry.span <= 0 ||
      entry.near === null ||
      entry.span !== Math.abs(entry.near - entry.pole) ||
      !(entry.pole === source.domain[0]
        ? entry.near > entry.pole
        : entry.near < entry.pole)
    )
      return refuseGeometry(
        "surface",
        "A present cap has no consistent positive source-knot span.",
      );
  }
  if (
    source.caps.length === 2 &&
    source.caps.every(
      (entry: IAutoMovieLoftViewSource.ISource["caps"][number]): boolean =>
        entry.span !== null,
    )
  ) {
    const lower: IAutoMovieLoftViewSource.ISource["caps"][number] =
      source.caps.find(
        (entry: IAutoMovieLoftViewSource.ISource["caps"][number]): boolean =>
          entry.pole === source.domain[0],
      )!;
    const upper: IAutoMovieLoftViewSource.ISource["caps"][number] =
      source.caps.find(
        (entry: IAutoMovieLoftViewSource.ISource["caps"][number]): boolean =>
          entry.pole === source.domain[1],
      )!;
    if (lower.near! > upper.near!)
      return refuseGeometry(
        "surface",
        "Present cap supports overlap and do not admit a regular maximum source2.",
      );
  }
  return { success: true, value: null };
}
