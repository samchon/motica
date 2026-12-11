import { prepareScalarProgress } from "../phase-clock/prepareScalarProgress";

/**
 * A rock's angle at a second: risen to its peak, held, and fallen flat again.
 */
export function prepareRocked(
  sign: number,
  angle: number,
  stops: { start: number; peak: number; fall: number; end: number },
): (t: number) => number {
  const rise: ((value: number) => number) | undefined = stops.start === stops.peak
    ? undefined
    : prepareScalarProgress({ from: stops.start, to: stops.peak });
  const fall: ((value: number) => number) | undefined = stops.fall === stops.end
    ? undefined
    : prepareScalarProgress({ from: stops.fall, to: stops.end });
  return (t: number): number =>
    sign *
    angle *
    (t < stops.peak
      ? rise?.(t) ?? 0
      : t < stops.fall || fall === undefined
        ? 1
        : 1 - fall(t));
}
