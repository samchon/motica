import { AutoMovieEngineBernsteinSubdivision64 } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartLeafControls,
  IAutoMovieRecoveryChartLeafFit,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Prepare fixed outer-collar coefficients from the declared fitted boundary
 * cubics.
 */
export function prepareRecoveryChartLeafBoundary(
  input: IAutoMovieRecoveryChartLeafFit.IInput,
  registry: IAutoMovieRecoveryChartLeafControls.IResult,
): IAutoMovieResult<(Readonly<AutoMovieVector3Tuple> | null)[], IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "An outer collar whose coefficient authorities agree at shared edges and corners.",
      reason,
      "Use consistent boundary coefficients and partition knots at their original authorities.",
    );
  }
  const controls: (Readonly<AutoMovieVector3Tuple> | null)[] = new Array(
      registry.controls,
    ).fill(null),
    endpoints: Map<string, Readonly<AutoMovieVector3Tuple>> = new Map();
  for (const edge of registry.edges) {
    if (edge.line !== 0 && edge.line !== 1) continue;
    const side: number =
      edge.axis === 0 ? (edge.line === 0 ? 0 : 2) : edge.line === 0 ? 3 : 1;
    const knots: readonly number[] = input.knots[side]!;
    const span: number =
      knots.findIndex(
        (end: number, i: number): boolean => i > 0 && edge.start < end,
      ) - 1;
    if (span < 0 || edge.end > knots[span + 1]!)
      return refuse(
        `$input.knots[${side}]`, { start: edge.start, end: edge.end, span },
        "An outer collar edge crosses its canonical boundary cubic",
      );
    const start: number =
      (edge.start - knots[span]!) / (knots[span + 1]! - knots[span]!);
    const end: number =
      (edge.end - knots[span]!) / (knots[span + 1]! - knots[span]!);
    const original: [number, number, number][] = input.curves[
      side
    ]!.curve.spans[span]!.map(
      (p: Readonly<AutoMovieVector3Tuple>): [number, number, number] => [
        p[0],
        p[1],
        p[2],
      ],
    );
    const net: [number, number, number][] =
      AutoMovieEngineBernsteinSubdivision64.restrict(original, start, end);
    for (let k: number = 0; k < 4; k++) {
      let point: Readonly<AutoMovieVector3Tuple> = net[k]!;
      if (k === 0 || k === 3) {
        const phase: number = k === 0 ? edge.start : edge.end,
          local: number = k === 0 ? start : end;
        const uv: [number, number] =
            edge.axis === 0 ? [phase, edge.line] : [edge.line, phase],
          key: string = uv.join(":");
        const canonical: Readonly<AutoMovieVector3Tuple> =
          local === 0
            ? original[0]!
            : local === 1
              ? original[3]!
              : AutoMovieEngineBernsteinSubdivision64.split(
                  original,
                  local,
                )[0][3]!;
        const old: Readonly<AutoMovieVector3Tuple> | undefined =
          endpoints.get(key);
        if (
          old &&
          (uv[0] === 0 || uv[0] === 1) &&
          (uv[1] === 0 || uv[1] === 1) &&
          old.some((x: number, axis: number): boolean => x !== canonical[axis])
        )
          return refuse(
            `$input.curves[${side}]`, { uv, previous: old, canonical },
            "Authoritative chart curves disagree at a shared corner",
          );
        point = old ?? canonical;
        endpoints.set(key, point);
      }
      const id: number = edge.controlIds[k]!,
        old: Readonly<AutoMovieVector3Tuple> | null = controls[id]!;
      if (
        old &&
        old.some((x: number, axis: number): boolean => x !== point[axis])
      )
        return refuse(`$input.curves[${side}]`, { control: id, previous: old, current: point }, "A fixed collar coefficient has conflicting owners");
      controls[id] = point;
    }
  }
  return { success: true, value: controls };
}
