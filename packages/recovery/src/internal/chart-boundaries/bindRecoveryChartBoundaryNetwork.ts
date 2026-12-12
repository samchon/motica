import type {
  AutoMovieCubicBezierControls3,
  AutoMovieVector3Tuple,
  IAutoMovieCubicBezierCurve64,
  IAutoMovieRecoveryChartBoundary,
  IAutoMovieRecoveryChartBoundaryNetwork,
  IAutoMovieRecoveryChartBoundaryNetworkRegistry,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { isReversedRecoveryWord } from "./isReversedRecoveryWord";

/** Bind the augmented chart sides to fitted maximal physical arcs. */
export function bindRecoveryChartBoundaryNetwork(
  input: IAutoMovieRecoveryChartBoundaryNetwork.IInput,
  context: IAutoMovieRecoveryChartBoundaryNetworkRegistry.IResult,
): IAutoMovieResult<IAutoMovieRecoveryChartBoundaryNetwork.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "An ordered physical chart boundary network with uniquely registered arcs.",
      reason,
      "Correct the named chart bank or source observations before fitting the shared boundary.",
    );
  }
  const {
    points,
    charts,
    canonicalBreaks,
    diagnostics,
    maximumPointChange,
    pair,
    compare,
  }: IAutoMovieRecoveryChartBoundaryNetworkRegistry.IResult = context;
  const graph: Map<string, IRecoveryChartBoundaryNetworkBindingsGraphEntry> =
      new Map(),
    neighbors: Map<string, Set<string>> = new Map();
  for (const [chartIndex, chart] of charts.entries())
    for (const [sideIndex, side] of chart.sides.entries())
      for (let i: number = 0; i + 1 < side.length; i++) {
        const a: string = chart.physicalKeys[side[i]!]!,
          b: string = chart.physicalKeys[side[i + 1]!]!,
          key: string = pair(a, b);
        if (a === b)
          return refuse(`$input.charts[${chartIndex}].sides[${sideIndex}][${i}]`, a, "A physical boundary graph edge is collapsed");
        if (!graph.has(key)) graph.set(key, { a, b, charts: new Set() });
        graph.get(key)!.charts.add(chart.name);
        for (const [first, last] of [
          [a, b],
          [b, a],
        ]) {
          if (!neighbors.has(first!)) neighbors.set(first!, new Set());
          neighbors.get(first!)!.add(last!);
        }
      }
  for (const [key, adjacent] of neighbors) {
    // A regular boundary point joins two edges that border the same charts.
    const [first, second] = [...adjacent].map(
      (other: string): Set<string> => graph.get(pair(key, other))!.charts,
    );
    if (
      adjacent.size !== 2 ||
      first!.size !== second!.size ||
      [...first!].some((chart: string): boolean => !second!.has(chart))
    )
      canonicalBreaks.add(key);
  }
  const examined: Set<string> = new Set(),
    anchors: Set<string> = new Set();
  function follow(first: string, next: string): IAutoMovieResult<string[], IAutoMovieRecoveryError.IAdmission, null> {
    const word: string[] = [first];
    let previous: string = first,
      current: string = next;
    while (true) {
      const key: string = pair(previous, current);
      if (examined.has(key))
        return refuse("$input.charts", { previous, current }, "Boundary anchor traversal revisited a physical edge");
      examined.add(key);
      word.push(current);
      if (current === first || canonicalBreaks.has(current)) return { success: true, value: word };
      const choices: string[] = [...neighbors.get(current)!].filter(
        (value: string): boolean => value !== previous,
      );
      if (choices.length !== 1)
        return refuse("$input.charts", { previous, current, choices }, "Boundary anchor traversal has ambiguous continuation");
      previous = current;
      current = choices[0]!;
    }
  }
  for (const first of [...canonicalBreaks].sort(compare))
    for (const next of [...(neighbors.get(first) ?? [])].sort(compare)) {
      if (examined.has(pair(first, next))) continue;
      const followed: ReturnType<typeof follow> = follow(first, next);
      if (!followed.success) return followed;
      const word: string[] = followed.value;
      if (word.at(-1) === first) {
        const interior: string[] = [...new Set(word.slice(1, -1))].sort(
          compare,
        );
        if (!interior.length)
          return refuse(
            "$input.charts", word,
            "A junction-return boundary has no distinct observed anchor",
          );
        anchors.add(interior[0]!);
      }
    }
  for (const [key, edge] of graph) {
    if (examined.has(key)) continue;
    const followed: ReturnType<typeof follow> = follow(edge.a, edge.b);
    if (!followed.success) return followed;
    const word: string[] = followed.value;
    if (word.at(-1) !== word[0])
      return refuse(
        "$input.charts", word,
        "An unanchored boundary chain does not form a closed cycle",
      );
    const unique: string[] = [...new Set(word.slice(0, -1))].sort(compare);
    if (unique.length < 2)
      return refuse(
        "$input.charts", word,
        "A closed boundary cycle has fewer than two distinct observed anchors",
      );
    anchors.add(unique[0]!);
    anchors.add(unique[1]!);
  }
  for (const anchor of anchors) canonicalBreaks.add(anchor);
  if (anchors.size)
    diagnostics.push(
      `Added ${anchors.size} stable-key existing-observation anchors to closed or junction-return boundary chains; all physical graph edges retained`,
    );
  const visited: Set<string> = new Set(),
    edgeArc: Map<string, number> = new Map(),
    arcs: IRecoveryChartBoundaryNetworkBindingsArc[] = [];
  for (const firstEdge of [...graph.keys()].sort(compare)) {
    if (visited.has(firstEdge)) continue;
    const edge: IRecoveryChartBoundaryNetworkBindingsGraphEntry =
      graph.get(firstEdge)!;
    const possible: string[] = [edge.a, edge.b]
      .filter((key: string): boolean => canonicalBreaks.has(key))
      .sort(compare);
    if (!possible.length) continue;
    const word: string[] = [possible[0]!];
    let previous: string = possible[0]!,
      current: string = previous === edge.a ? edge.b : edge.a;
    while (true) {
      const key: string = pair(previous, current);
      if (visited.has(key))
        return refuse(
          "$input.charts", { previous, current },
          "A maximal boundary arc revisited an owned physical edge",
        );
      visited.add(key);
      word.push(current);
      if (canonicalBreaks.has(current)) break;
      const next: string[] = [...neighbors.get(current)!].filter(
        (key: string): boolean => key !== previous,
      );
      if (next.length !== 1)
        return refuse("$input.charts", { previous, current, next }, "A maximal arc has ambiguous continuation");
      previous = current;
      current = next[0]!;
    }
    if (word[0] === word.at(-1))
      return refuse(
        "$input.charts", word,
        "A closed boundary arc lacks distinct observed-anchor breaks",
      );
    if (isReversedRecoveryWord(word)) word.reverse();
    let length: number = 0;
    for (let i: number = 0; i + 1 < word.length; i++) {
      const part: number = Math.hypot(
        ...points
          .get(word[i + 1]!)!
          .map((v: number, k: number): number => v - points.get(word[i]!)![k]!),
      );
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (part <= 0 || part === Infinity || length + part <= length)
        return refuse(
          "$input.charts", { first: word[i], last: word[i + 1], lengthMm: part },
          "Arc physical polyline length is not strict and finite",
        );
      length += part;
      edgeArc.set(pair(word[i]!, word[i + 1]!), arcs.length);
    }
    const boundary: ReturnType<typeof input.owner.get> = input.owner.get(
      word,
      word.map((key: string): Readonly<AutoMovieVector3Tuple> => points.get(key)!),
    );
    if (!boundary.success) return boundary;
    arcs.push({ word, length, boundary: boundary.value });
  }
  if (visited.size !== graph.size)
    return refuse("$input.charts", { covered: visited.size, edges: graph.size }, "A boundary component lacks complete open-arc ownership");
  for (const [chartIndex, chart] of charts.entries())
    for (let s: number = 0; s < 4; s++) {
      interface ISelectedItem {
        arc: (typeof arcs)[number];
        reverse: boolean;
      }
      const side: number[] = chart.sides[s]!,
        pieces: IRecoveryChartBoundaryNetworkBindingsPiece[] = [],
        selected: ISelectedItem[] = [];
      for (let at: number = 0; at + 1 < side.length; ) {
        const first: string = chart.physicalKeys[side[at]!]!,
          second: string = chart.physicalKeys[side[at + 1]!]!,
          arc: (typeof arcs)[number] = arcs[edgeArc.get(pair(first, second))!]!;
        const reverse: boolean = arc.word[0] !== first,
          word: string[] = reverse ? [...arc.word].reverse() : arc.word;
        if (
          word[0] !== first ||
          at + word.length > side.length ||
          word.some(
            (key: string, i: number): boolean =>
              key !== chart.physicalKeys[side[at + i]!],
          )
        )
          return refuse(
            `$input.charts[${chartIndex}].sides[${s}][${at}]`, { first, second, word },
            "A side is not a complete concatenation of maximal arc registrations",
          );
        selected.push({ arc, reverse });
        at += word.length - 1;
      }
      const total: number = selected.reduce(
        (sum: number, row: (typeof selected)[number]): number =>
          sum + row.arc.length,
        0,
      );
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (total <= 0 || total === Infinity)
        return refuse(`$input.charts[${chartIndex}].sides[${s}]`, total, "A composite boundary has no physical length");
      const spans: AutoMovieCubicBezierControls3[] = [],
        knots: number[] = [0],
        parameters: number[] = [];
      let prefix: number = 0,
        sampleMaximumMm: number = 0,
        polylineUpperEstimateMm: number = 0,
        handleFallbacks: number = 0,
        toleranceMet: boolean = true;
      for (let p: number = 0; p < selected.length; p++) {
        const { arc, reverse }: NonNullable<(typeof selected)[number]> =
            selected[p]!,
          base: IAutoMovieRecoveryChartBoundary.IFittedBoundary = arc.boundary;
        const orientedKnots: number[] = reverse
          ? [...base.knots].reverse().map((v: number): number => 1 - v)
          : [...base.knots];
        const curve: IAutoMovieCubicBezierCurve64 = reverse
          ? {
              ...base.fit.curve,
              spans: [...base.fit.curve.spans]
                .reverse()
                .map(
                  (
                    net: AutoMovieCubicBezierControls3,
                  ): AutoMovieCubicBezierControls3 => [
                    net[3],
                    net[2],
                    net[1],
                    net[0],
                  ],
                ),
              phaseIntervals: orientedKnots
                .slice(1)
                .map((v: number, i: number): number => v - orientedKnots[i]!),
            }
          : base.fit.curve;
        const boundary: IAutoMovieRecoveryChartBoundary.IFittedBoundary = reverse
          ? {
              ...base,
              reversed: !base.reversed,
              corners: [base.corners[1], base.corners[0]],
              knots: orientedKnots,
              parameters: [...base.parameters]
                .reverse()
                .map((v: number): number => 1 - v),
              fit: { ...base.fit, curve },
            }
          : base;
        const start: number = prefix / total;
        prefix += arc.length;
        const end: number = p + 1 === selected.length ? 1 : prefix / total;
        if (end <= start)
          return refuse(
            `$input.charts[${chartIndex}].sides[${s}]`, { arc: arc.word, start, end },
            "A composite arc has no representable positive side interval",
          );
        const pieceKnots: number[] = boundary.knots.map(
          (v: number, i: number): number =>
            i === 0
              ? start
              : i + 1 === boundary.knots.length
                ? end
                : start + (end - start) * v,
        );
        pieces.push({ start, end, knots: [...pieceKnots], boundary });
        for (
          let i: number = p === 0 ? 0 : 1;
          i < boundary.parameters.length;
          i++
        )
          parameters.push(
            i === boundary.parameters.length - 1
              ? end
              : start + (end - start) * boundary.parameters[i]!,
          );
        for (let i: number = 1; i < pieceKnots.length; i++)
          knots.push(pieceKnots[i]!);
        spans.push(...curve.spans);
        toleranceMet &&= boundary.fit.toleranceMet;
        sampleMaximumMm = Math.max(
          sampleMaximumMm,
          boundary.fit.sampleMaximumMm,
        );
        polylineUpperEstimateMm = Math.max(
          polylineUpperEstimateMm,
          boundary.fit.polylineUpperEstimateMm,
        );
        handleFallbacks += boundary.fit.handleFallbacks;
      }
      if (
        parameters.length !== side.length ||
        knots.length !== spans.length + 1 ||
        [knots, parameters].some(
          (values: number[]): boolean =>
            values[0] !== 0 ||
            values.at(-1) !== 1 ||
            values.some(
              (v: number, i: number): boolean => i > 0 && v <= values[i - 1]!,
            ),
        )
      )
        return refuse(
          `$input.charts[${chartIndex}].sides[${s}]`, { parameters, knots },
          "Composite boundary registration lost points or strict normalized phases",
        );
      const id: string = `network.side.${chart.name}.${s}`,
        curve: IAutoMovieCubicBezierCurve64 = {
          type: "cubicBezier",
          name: id,
          closed: false,
          unit: "mm",
          phaseUnit: "normalized",
          spans,
          phaseIntervals: knots
            .slice(1)
            .map((v: number, i: number): number => v - knots[i]!),
        };
      chart.boundaries.push({
        id,
        reversed: false,
        corners: [
          pieces[0]!.boundary.corners[0],
          pieces.at(-1)!.boundary.corners[1],
        ],
        parameters,
        knots,
        canonicalCurve: curve,
        canonicalKnots: [...knots],
        pieces,
        fit: {
          curve,
          toleranceMet,
          sampleMaximumMm,
          polylineUpperEstimateMm,
          handleFallbacks,
          observationsPerSpan: side.length / spans.length,
        },
      });
    }
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (maximumPointChange === Infinity)
    return refuse("$input.charts", maximumPointChange, "Private-bank point displacement accounting overflowed");
  diagnostics.push(
    `Canonical base-edge subdivision maximumPointChangeMm=${maximumPointChange}; binary64 measurements are not exact PL preservation certificates`,
  );
  return { success: true, value: { charts, diagnostics, maximumPointChangeMm: maximumPointChange } };
}

interface IRecoveryChartBoundaryNetworkBindingsGraphEntry {
  a: string;
  b: string;
  charts: Set<string>;
}

interface IRecoveryChartBoundaryNetworkBindingsArc {
  word: string[];
  boundary: IAutoMovieRecoveryChartBoundary.IFittedBoundary;
  length: number;
}

interface IRecoveryChartBoundaryNetworkBindingsPiece {
  start: number;
  end: number;
  knots: number[];
  boundary: IAutoMovieRecoveryChartBoundary.IFittedBoundary;
}
