import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { witnessSolidChartTriangle } from "../solid-chart-mesh/witnessSolidChartTriangle";
import { isOnSolidChartSegment } from "../solid-construction/isOnSolidChartSegment";
import type { ISolidMeshPlanComponent } from "./ISolidMeshPlanComponent";
import { solidMeshConstraintsMidpoint } from "./solidMeshConstraintsMidpoint";
import { solidMeshPlanClear } from "./solidMeshPlanClear";

/**
 * Find the shortest visible bridge from the selected component to another.
 *
 * Length is the face's uniform metric `du^2 + (scale dv)^2`, the one free
 * diagonals are legalized in (`legalizeSolidMesh`; George and Borouchaki
 * 1998); on a periodic annulus that bridges straight across the band. IDs
 * and turn only break exact ties. Ranking by ID instead once left a split band
 * untriangulated (2026-11-08).
 *
 * The search is exact without ranking every pair: each selected vertex's own
 * shortest candidate is tested first, then only candidates strictly shorter
 * than the first visible one. Each keeps its shortest allowed phase image
 * (both at a half-period tie).
 */
export function solidMeshPlanBridge(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  edges: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  boundaries: readonly ISolidMeshPlanComponent[],
  selected: number,
  keeps: (u: number, v: number) => boolean,
  period: number | undefined,
  occupied: ReadonlySet<string> | undefined,
  scale: number,
): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment, IAutoMovieGeometryError, null> {
  /** A bridge candidate with its squared metric length. */
  type Ranked = { candidate: IAutoMovieSolidMeshConstraints.ISegment; length: number };
  /** Whether a pair already holds a prior edge, which no bridge may reuse. */
  function taken(a: number, b: number): boolean {
    return occupied?.has(`${Math.min(a, b)}/${Math.max(a, b)}`) === true;
  }
  /**
   * Visit each bridge candidate of a pair with its squared metric length.
   *
   * The visitor checks occupancy only for candidates it would retain.
   */
  function each(
    visit: (a: number, b: number, turn: number, length: number) => void,
  ): void {
    const span: number = period ?? 0;
    for (const a of boundaries[selected]!.walk.vertices) {
      const first: Readonly<AutoMovieVector2Tuple> = vertices.get(a)!;
      for (let j: number = 0; j < boundaries.length; j++) {
        if (j === selected) continue;
        for (const b of boundaries[j]!.walk.vertices) {
          if (a === b) continue;
          const last: Readonly<AutoMovieVector2Tuple> = vertices.get(b)!;
          const nearest: number =
            period === undefined
              ? 0
              : Math.round((first[1] - last[1]) / period);
          for (
            let turn: number = period === undefined ? 0 : nearest - 1;
            turn <= (period === undefined ? 0 : nearest + 1);
            turn++
          ) {
            const phase: number = last[1] + turn * span;
            if (period !== undefined && Math.abs(phase - first[1]) > period / 2)
              continue;
            const length: number =
              (last[0] - first[0]) ** 2 + (scale * (phase - first[1])) ** 2;
            visit(a, b, turn, length);
          }
        }
      }
    }
  }
  /** Whether a candidate strictly precedes a ranked one in total order. */
  function sooner(
    a: number,
    b: number,
    turn: number,
    length: number,
    than: Ranked,
  ): boolean {
    return (
      (length - than.length ||
        a - than.candidate.a ||
        b - than.candidate.b ||
        turn - than.candidate.turn) < 0
    );
  }
  /** Compare in the exact total order: length, then IDs and turn. */
  function before(x: Ranked, y: Ranked): number {
    return (
      x.length - y.length ||
      x.candidate.a - y.candidate.a ||
      x.candidate.b - y.candidate.b ||
      x.candidate.turn - y.candidate.turn
    );
  }
  /**
   * Admit the first visible bridge of a ranked list.
   *
   * Null lets the search try another list when this one has none.
   */
  function admit(list: Ranked[]): IAutoMovieResult<Ranked | null, IAutoMovieGeometryError, null> {
    list.sort(before);
    for (const ranked of list) {
      const candidate: IAutoMovieSolidMeshConstraints.ISegment = ranked.candidate;
      const first: Readonly<AutoMovieVector2Tuple> = vertices.get(candidate.a)!;
      const last: Readonly<AutoMovieVector2Tuple> = vertices.get(candidate.b)!;
      const end: Readonly<AutoMovieVector2Tuple> = [
        last[0],
        last[1] + candidate.turn * (period ?? 0),
      ];
      const visible: IAutoMovieResult<boolean, IAutoMovieGeometryError, null> = solidMeshPlanClear(
        vertices,
        edges,
        candidate,
        period,
      );
      if (!visible.success) return visible;
      if (!visible.value) continue;
      const middle: Readonly<AutoMovieVector2Tuple> =
        solidMeshConstraintsMidpoint(first, end);
      if (
        (middle[0] === first[0] && middle[1] === first[1]) ||
        (middle[0] === end[0] && middle[1] === end[1])
      )
        continue;
      if (!isOnSolidChartSegment(first, end, middle)) {
        const witness: IAutoMovieResult<boolean, IAutoMovieGeometryError, null> = witnessSolidChartTriangle(
          vertices,
          edges,
          candidate,
          middle,
          period,
        );
        if (!witness.success) return witness;
        if (!witness.value) continue;
      }
      if (keeps(middle[0], middle[1])) return { success: true, value: ranked };
    }
    return { success: true, value: null };
  }

  // Each selected vertex's own shortest candidate.
  const own: Map<number, Ranked> = new Map();
  each((a: number, b: number, turn: number, length: number): void => {
    const known: Ranked | undefined = own.get(a);
    if (known !== undefined && !sooner(a, b, turn, length, known)) return;
    if (taken(a, b)) return;
    own.set(a, { candidate: { a, b, turn }, length });
  });
  /** Key a candidate by its IDs and turn. */
  function label(c: IAutoMovieSolidMeshConstraints.ISegment): string {
    return `${c.a}/${c.b}/${c.turn}`;
  }
  const tested: Set<string> = new Set(
    [...own.values()].map((r: Ranked): string => label(r.candidate)),
  );
  const first: IAutoMovieResult<Ranked | null, IAutoMovieGeometryError, null> = admit([...own.values()]);
  if (!first.success) return first;
  const found: Ranked | null = first.value;

  // Every other candidate that could still be shorter than it.
  const shorter: Ranked[] = [];
  each((a: number, b: number, turn: number, length: number): void => {
    if (found !== null && !sooner(a, b, turn, length, found)) return;
    if (taken(a, b)) return;
    const candidate: IAutoMovieSolidMeshConstraints.ISegment = { a, b, turn };
    if (!tested.has(label(candidate))) shorter.push({ candidate, length });
  });
  const better: IAutoMovieResult<Ranked | null, IAutoMovieGeometryError, null> = admit(shorter);
  if (!better.success) return better;
  const chosen: Ranked | null = better.value ?? found;
  return chosen === null
    ? refuseGeometry("mesh", "visibility left a kept boundary without an admitted component bridge")
    : { success: true, value: chosen.candidate };
}
