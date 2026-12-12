import type {
  AutoMovieSolidChartVector4,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTraceLaw,
  IAutoMovieSolidTraceTrialTrial,
} from "@automovie/interface";

import { solidTraceTrial } from "../solid-construction/solidTraceTrial";
import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import type { ISolidTraceSolveSolveOnBudget } from "./ISolidTraceSolveSolveOnBudget";
import { SOLID_TRACE_SOLVE_STEPS } from "./SOLID_TRACE_SOLVE_STEPS";
import { holdSolidTraceMeeting } from "./holdSolidTraceMeeting";
import { recordSolidTraceFailure } from "./recordSolidTraceFailure";
import { rejectSolidTraceTrial } from "./rejectSolidTraceTrial";
import { solidDomainJet } from "./solidDomainJet";
import { solidTraceSolveJacobian } from "./solidTraceSolveJacobian";
import { solidTraceSolvePoint } from "./solidTraceSolvePoint";

/*
 * One meeting point at a parameter, by Newton from a guess, with its jets.
 * Parameter part: The attached part.
 * Parameter host: The host.
 * Parameter law: The parameter's equation.
 * Parameter t: The parameter.
 * Parameter guess: `[s, phi, y, theta]` to start from.
 * Parameter tolerance: Largest gap accepted, mm.
 * Returns: The point, or null when Newton does not reach the tolerance within
 * STEPS or `J` is singular at the solution.
 */
export function solidTraceSolveSolveOn(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidAtlas,
  law: IAutoMovieSolidTraceLaw.ILaw,
  t: number,
  guess: Readonly<AutoMovieSolidChartVector4>,
  tolerance: number,
  face: number,
  budget: ISolidTraceSolveSolveOnBudget,
  observation?: AutoMovieEngineSolidTraceSolve.IObservation,
): IAutoMovieSolidIntersection.IPoint | null {
  if (observation !== undefined) {
    observation.meeting = null;
    observation.trial = null;
    observation.failure = null;
  }
  let x: AutoMovieSolidChartVector4 = [guess[0], guess[1], guess[2], guess[3]];
  const partStart = solidDomainJet(
    part,
    x[0],
    x[1],
  );
  if (!partStart.success || partStart.value === null)
    return recordSolidTraceFailure(observation, "part-jet-unavailable", x, face, {
      budget: budget.left,
      ...(partStart.success ? {} : { errors: partStart.errors }),
    });
  const initialA: IAutoMovieSolidSurface.IJet = partStart.value;
  const initialB: IAutoMovieSolidTraceTrialTrial | null = solidTraceTrial(
    host,
    face,
    x[2],
    x[3],
    budget.left > 0,
    observation,
  );
  if (initialB === null)
    return recordSolidTraceFailure(observation, "host-trial-unavailable", x, face, {
      part: initialA,
      budget: budget.left,
    });
  if (initialB.crossed) budget.left--;
  let currentFace: number = initialB.face;
  x = [x[0], x[1], initialB.u, initialB.v];
  let a: IAutoMovieSolidSurface.IJet = initialA;
  let b: IAutoMovieSolidSurface.IJet = initialB.jet;
  function residual(
    aj: IAutoMovieSolidSurface.IJet,
    bj: IAutoMovieSolidSurface.IJet,
    xs: AutoMovieSolidChartVector4,
  ): number[] {
    return [
      ...AutoMovieEngineSolidVector.sub(aj.p, bj.p),
      law.g(aj.p, xs[1], t),
    ];
  }
  function size(r: number[]): number {
    return Math.hypot(...r);
  }
  let r: number[] = residual(a, b, x);
  let gap: number = size(r);
  holdSolidTraceMeeting(observation, gap, r, a, b, budget.left);

  for (let step: number = 0; step < SOLID_TRACE_SOLVE_STEPS && gap > tolerance; step++) {
    const J: number[][] = solidTraceSolveJacobian(a, b, law, t);
    if (observation?.meeting !== undefined && observation.meeting !== null)
      observation.meeting.jacobian = J;
    const dx: number[] | null = AutoMovieEngineMath.solveLinearSystem(
      J,
      r.map((v: number): number => -v),
    );
    if (dx === null)
      return recordSolidTraceFailure(
        observation,
        "singular-newton-jacobian",
        x,
        currentFace,
      );

    // A backtracking line search keeps every step a descent of the residual.
    let k: number = 1;
    let moved: boolean = false;
    for (let halving: number = 0; halving < 20; halving++, k /= 2) {
      const y: AutoMovieSolidChartVector4 = [
        x[0] + k * dx[0]!,
        x[1] + k * dx[1]!,
        x[2] + k * dx[2]!,
        x[3] + k * dx[3]!,
      ];
      const partTrial = solidDomainJet(
        part,
        y[0],
        y[1],
      );
      if (!partTrial.success || partTrial.value === null) {
        rejectSolidTraceTrial(
          observation,
          "part-jet-unavailable",
          y,
          currentFace,
          partTrial.success ? undefined : partTrial.errors,
        );
        continue;
      }
      const ay: IAutoMovieSolidSurface.IJet = partTrial.value;
      const by: IAutoMovieSolidTraceTrialTrial | null = solidTraceTrial(
        host,
        currentFace,
        y[2],
        y[3],
        budget.left > 0,
        observation,
      );
      if (by === null) continue;
      const mapped: AutoMovieSolidChartVector4 = [y[0], y[1], by.u, by.v];
      const ry: number[] = residual(ay, by.jet, mapped);
      const candidateGap: number = size(ry);
      if (candidateGap < gap) {
        if (by.crossed) budget.left--;
        currentFace = by.face;
        x = mapped;
        a = ay;
        b = by.jet;
        r = ry;
        gap = size(ry);
        holdSolidTraceMeeting(observation, gap, r, a, b, budget.left);
        moved = true;
        break;
      }
      rejectSolidTraceTrial(
        observation,
        "residual-not-decreasing",
        mapped,
        by.face,
      );
    }
    if (!moved)
      return recordSolidTraceFailure(
        observation,
        "line-search-stalled",
        x,
        currentFace,
      );
  }
  if (gap > tolerance)
    return recordSolidTraceFailure(observation, "newton-iterations", x, currentFace);

  // One more Newton step past the tolerance, kept only if it does not
  // widen the residual: near the root it takes the residual to rounding, so
  // the curve read at neighbouring parameters carries no solver noise for
  // the blend's derivatives to amplify.
  const polish: number[] | null = AutoMovieEngineMath.solveLinearSystem(
    solidTraceSolveJacobian(a, b, law, t),
    r.map((v: number): number => -v),
  );
  if (polish !== null) {
    const y: AutoMovieSolidChartVector4 = [
      x[0] + polish[0]!,
      x[1] + polish[1]!,
      x[2] + polish[2]!,
      x[3] + polish[3]!,
    ];
    const ay: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
      part,
      y[0],
      y[1],
    ).value;
    if (ay !== null) {
      const by: IAutoMovieSolidTraceTrialTrial | null = solidTraceTrial(
        host,
        currentFace,
        y[2],
        y[3],
        budget.left > 0,
        observation,
      );
      if (by !== null) {
        const mapped: AutoMovieSolidChartVector4 = [y[0], y[1], by.u, by.v];
        const polishedResidual: number[] = residual(ay, by.jet, mapped);
        const polishedGap: number = size(polishedResidual);
        if (polishedGap <= gap) {
          if (by.crossed) budget.left--;
          currentFace = by.face;
          x = mapped;
          a = ay;
          b = by.jet;
          holdSolidTraceMeeting(
            observation,
            polishedGap,
            polishedResidual,
            a,
            b,
            budget.left,
          );
        }
      }
    }
  }
  return solidTraceSolvePoint(a, b, law, t, x, currentFace, observation);
}
