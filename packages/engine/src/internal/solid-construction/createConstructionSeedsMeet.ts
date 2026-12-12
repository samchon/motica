import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSeedTrace,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidDomainJet } from "../solid-trace/solidDomainJet";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { CONSTRUCTION_SEEDS_STEPS } from "./CONSTRUCTION_SEEDS_STEPS";
import { CREATE_CONSTRUCTION_SEEDS_BACKTRACKINGS } from "./CREATE_CONSTRUCTION_SEEDS_BACKTRACKINGS";
import { CREATE_CONSTRUCTION_SEEDS_DECREASE } from "./CREATE_CONSTRUCTION_SEEDS_DECREASE";
import { emitConstructionSeedTrace } from "./emitConstructionSeedTrace";

/**
 * Solve the meeting by Armijo-Newton on the residual P(s,phase)-H(y,theta).
 *
 * The exact Newton direction makes the directional derivative of |F|^2/2
 * equal -|F|^2, so the test gapTrial <= gap_sqrt(1-2_c*alpha) avoids
 * squaring mm residuals. Alpha halves per
 * https://petsc.org/release/manualpages/SNES/SNESLINESEARCHBT/. Forty updates
 * of twenty trials are work limits, not a convergence certificate.
 */
export function createConstructionSeedsMeet(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidSurface,
  phase: number,
  x0: AutoMovieVector3Tuple,
  tolerance: number,
  trace?: IAutoMovieConstructionSeedTrace.Sink,
): IAutoMovieResult<AutoMovieVector3Tuple | null, IAutoMovieGeometryError, null> {
  let x: AutoMovieVector3Tuple = [...x0];
  const initialPart: ReturnType<typeof solidDomainJet> = solidDomainJet(part, x[0], phase);
  const initialHost: ReturnType<typeof solidDomainJet> = solidDomainJet(host, x[1], x[2]);
  if (initialPart.value === null || initialHost.value === null) {
    if (trace !== undefined)
      emitConstructionSeedTrace(trace, {
        kind: "meet-end",
        phase,
        start: x0[0],
        chart: x,
        gap: null,
        iteration: 0,
        reason: "unavailable-jet",
      });
    return !initialPart.success ? initialPart
      : !initialHost.success ? initialHost
      : { success: true, value: null };
  }
  let p: IAutoMovieSolidSurface.IJet = initialPart.value;
  let h: IAutoMovieSolidSurface.IJet = initialHost.value;
  let f: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(p.p, h.p);
  let gap: number = AutoMovieEngineSolidVector.norm(f);
  for (let k: number = 0; k < CONSTRUCTION_SEEDS_STEPS; k++) {
    if (gap <= tolerance) {
      if (trace !== undefined)
        emitConstructionSeedTrace(trace, {
          kind: "meet-end",
          phase,
          start: x0[0],
          chart: x,
          gap,
          iteration: k,
          reason: "converged",
        });
      return { success: true, value: x };
    }
    const dx: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.solve3(
      p.u,
      AutoMovieEngineSolidVector.scale(h.u, -1),
      AutoMovieEngineSolidVector.scale(h.v, -1),
      AutoMovieEngineSolidVector.scale(f, -1),
    );
    if (dx === null) {
      if (trace !== undefined)
        emitConstructionSeedTrace(trace, {
          kind: "meet-end",
          phase,
          start: x0[0],
          chart: x,
          gap,
          iteration: k,
          reason: "singular-step",
        });
      return { success: true, value: null };
    }
    let weight: number = 1;
    let moved: boolean = false;
    let failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null = null;
    for (let trial: number = 0; trial < CREATE_CONSTRUCTION_SEEDS_BACKTRACKINGS; trial++, weight /= 2) {
      const next: AutoMovieVector3Tuple = [
        x[0] + weight * dx[0],
        x[1] + weight * dx[1],
        x[2] + weight * dx[2],
      ];
      const partRead: ReturnType<typeof solidDomainJet> = solidDomainJet(part, next[0], phase);
      if (!partRead.success) {
        failure ??= partRead;
        continue;
      }
      const hostRead: ReturnType<typeof solidDomainJet> = solidDomainJet(host, next[1], next[2]);
      if (!hostRead.success) {
        failure ??= hostRead;
        continue;
      }
      const partJet: IAutoMovieSolidSurface.IJet | null = partRead.value;
      const hostJet: IAutoMovieSolidSurface.IJet | null = hostRead.value;
      if (partJet === null || hostJet === null) continue;
      const residual: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        partJet.p,
        hostJet.p,
      );
      const distance: number = AutoMovieEngineSolidVector.norm(residual);
      if (distance > gap * Math.sqrt(1 - 2 * CREATE_CONSTRUCTION_SEEDS_DECREASE * weight)) continue;
      x = next;
      p = partJet;
      h = hostJet;
      f = residual;
      gap = distance;
      moved = true;
      if (trace !== undefined)
        emitConstructionSeedTrace(trace, {
          kind: "iteration",
          phase,
          start: x0[0],
          chart: x,
          gap,
          iteration: k + 1,
          reason: "accepted-step",
        });
      break;
    }
    if (!moved) {
      if (trace !== undefined)
        emitConstructionSeedTrace(trace, {
          kind: "meet-end",
          phase,
          start: x0[0],
          chart: x,
          gap,
          iteration: k,
          reason: "armijo-exhausted",
        });
      return failure ?? { success: true, value: null };
    }
  }
  if (trace !== undefined)
    emitConstructionSeedTrace(trace, {
      kind: "meet-end",
      phase,
      start: x0[0],
      chart: x,
      gap,
      iteration: CONSTRUCTION_SEEDS_STEPS,
      reason: gap <= tolerance ? "converged" : "updates-exhausted",
    });
  return { success: true, value: gap <= tolerance ? x : null };
}
