import type {
  IAutoMovieConvexSupportLoftSpan,
  IAutoMovieEllipticLoftSpan,
  IAutoMoviePhysicalYInterval,
} from "@automovie/interface";

/**
 * Scale saved loft span intervals about the first span's lower anchor,
 * refusing a span whose Y endpoints do not increase.
 */
export function scaleRecoveryLoftIntervals(
  spans: readonly (
    | IAutoMovieConvexSupportLoftSpan
    | IAutoMovieEllipticLoftSpan
  )[],
  scale: number,
): IAutoMoviePhysicalYInterval[] {
  const intervals: IAutoMoviePhysicalYInterval[] = spans.map(
    ({ interval }): IAutoMoviePhysicalYInterval =>
      checkedInterval(interval.lowerY, interval.upperY),
  );
  const anchor: number = intervals[0]!.lowerY;
  return intervals.map(({ lowerY, upperY }): IAutoMoviePhysicalYInterval =>
    checkedInterval(
      anchor + (lowerY - anchor) * scale,
      anchor + (upperY - anchor) * scale,
    ),
  );
}

function checkedInterval(
  lowerY: number,
  upperY: number,
): IAutoMoviePhysicalYInterval {
  if (lowerY >= upperY)
    throw new Error("A saved loft span requires increasing Y endpoints");
  return { lowerY, upperY };
}
