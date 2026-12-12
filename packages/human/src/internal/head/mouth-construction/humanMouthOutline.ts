import { AutoMovieEnginePchip64 } from "@automovie/engine";
import type { IAutoMovieViewPart } from "@automovie/interface";

/**
 * A view outline through measured knots that holds their shape over a run of
 * them: each knot of the run takes the shape-preserving cubic's slope through
 * the run (Fritsch and Butland 1984, `AutoMovieEnginePchip64.slopes`) and zero
 * curvature, so the quintic between two of its knots keeps within their
 * values wherever its neighbours rise or fall with it. The knots outside the
 * run keep the natural cubic's derivatives, as a rounded end closing every
 * outline alike needs. A natural cubic through a step in measured sections,
 * such as the tongue's underside where its free tip leaves the floor, rings
 * past the step by a millimetre and hangs a lobe below it. Zero curvature at
 * every knot shades as bands across a broad visible surface, so the natural
 * cubic keeps every outline without a step.
 *
 * @param site The knots' site label, before each knot's index.
 * @param knots `[station, value]` by strictly increasing station, mm.
 * @param run The first and last index of the run.
 * @returns The outline.
 */
export function humanMouthOutline(
  site: string,
  knots: readonly (readonly [number, number])[],
  run: readonly [number, number],
): IAutoMovieViewPart.IOutline {
  const held: (readonly [number, number])[] = knots.slice(run[0], run[1] + 1);
  const slopes: number[] = AutoMovieEnginePchip64.slopes(
    held.map(([station]: readonly [number, number]): number => station),
    held.map(([, value]: readonly [number, number]): number => value),
  );
  const span: number = knots.at(-1)![0] - knots[0]![0];
  return {
    knots: knots.map(
      (
        [station, value]: readonly [number, number],
        i: number,
      ): IAutoMovieViewPart.IKnot => ({
        site: `${site}.${i}`,
        station,
        value,
        ...(i < run[0] || i > run[1]
          ? {}
          : { jet: { first: slopes[i - run[0]]! * span, second: 0 } }),
      }),
    ),
  };
}
