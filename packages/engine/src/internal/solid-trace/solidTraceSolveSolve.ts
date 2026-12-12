import type {
  AutoMovieSolidChartVector4,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTraceLaw,
} from "@automovie/interface";

import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";
import type { ISolidTraceSolveSolveBudget } from "./ISolidTraceSolveSolveBudget";
import { SOLID_TRACE_SOLVE_SWITCHES } from "./SOLID_TRACE_SOLVE_SWITCHES";
import { recordSolidTraceFailure } from "./recordSolidTraceFailure";
import { solidTraceSolveSolveOn } from "./solidTraceSolveSolveOn";

export function solidTraceSolveSolve(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidAtlas,
  law: IAutoMovieSolidTraceLaw.ILaw,
  t: number,
  guess: Readonly<AutoMovieSolidChartVector4>,
  face: number,
  tolerance: number,
  observation?: AutoMovieEngineSolidTraceSolve.IObservation,
): IAutoMovieSolidIntersection.IPoint | null {
  let f: number = face;
  let x: AutoMovieSolidChartVector4 = [guess[0], guess[1], guess[2], guess[3]];
  const budget: ISolidTraceSolveSolveBudget = {
    left: SOLID_TRACE_SOLVE_SWITCHES,
  };
  for (let k: number = 0; k <= SOLID_TRACE_SOLVE_SWITCHES; k++) {
    const p: IAutoMovieSolidIntersection.IPoint | null = solidTraceSolveSolveOn(
      part,
      host,
      law,
      t,
      x,
      tolerance,
      f,
      budget,
      observation,
    );
    if (p === null) return null;
    f = p.face;
    const kept = host.kept(f, p.y, p.theta);
    if (!kept.success)
      return recordSolidTraceFailure(
        observation,
        "host-region-refused",
        [p.s, p.phi, p.y, p.theta],
        f,
        { budget: budget.left, errors: kept.errors },
      );
    if (kept.value) return p;
    if (budget.left === 0)
      return recordSolidTraceFailure(
        observation,
        "host-crossing-budget",
        [p.s, p.phi, p.y, p.theta],
        f,
        { budget: budget.left },
      );
    const crossing = host.across(f, p.y, p.theta);
    if (!crossing.success)
      return recordSolidTraceFailure(
        observation,
        "host-crossing-refused",
        [p.s, p.phi, p.y, p.theta],
        f,
        { budget: budget.left, errors: crossing.errors },
      );
    const next = crossing.value;
    if (next === null)
      return recordSolidTraceFailure(
        observation,
        "host-open-boundary",
        [p.s, p.phi, p.y, p.theta],
        f,
        { budget: budget.left },
      );
    budget.left--;
    f = next.face;
    x = [p.s, p.phi, next.u, next.v];
  }
  return recordSolidTraceFailure(observation, "host-face-limit", x, f, {
    budget: budget.left,
  });
}
