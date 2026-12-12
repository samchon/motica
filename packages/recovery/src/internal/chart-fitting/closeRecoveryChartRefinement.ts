import { AutoMovieEngineText } from "@automovie/engine";
import type {
  IAutoMovieRecoveryChartRefinementClosure,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Split a unit-square rectangular leaf and propagate opposite interface
 * endpoints until every shared interval is nested or disjoint.
 */
export function closeRecoveryChartRefinement(
  input: IAutoMovieRecoveryChartRefinementClosure.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartRefinementClosure.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  type Leaf =
    IAutoMovieRecoveryChartRefinementClosure.IResult["leaves"][number];
  type Split =
    IAutoMovieRecoveryChartRefinementClosure.IResult["splits"][number];
  type Edge = { leaf: string; start: number; end: number };
  type Line = {
    axis: 0 | 1;
    value: number;
    positive: Edge[];
    negative: Edge[];
  };
  function refuse(
    path: string,
    value: unknown,
    reason: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path,
      value,
      "A complete unit-square partition and a representable split within its leaf limit.",
      reason,
      "Correct the indicated partition or split, or increase the allowed number of leaves.",
    );
  }
  if (input.leaves.length === 0)
    return refuse("$input.leaves", input.leaves, "A covering private partition is required");
  if (!Number.isSafeInteger(input.maxLeaves) || input.maxLeaves < input.leaves.length)
    return refuse("$input.maxLeaves", input.maxLeaves, "The private partition requires a safe leaf budget");
  const leaves: Map<string, Leaf> = new Map(),
    names: Set<string> = new Set(),
    splits: Split[] = [];
  for (const [index, leaf] of input.leaves.entries()) {
    if (
      !leaf.id.trim() ||
      names.has(leaf.id) ||
      !leaf.root.trim() ||
      !Number.isSafeInteger(leaf.level) ||
      leaf.level < 0 ||
      !leaf.bounds.every((x: number): boolean => x >= 0 && x <= 1) ||
      leaf.bounds[0] >= leaf.bounds[1] ||
      leaf.bounds[2] >= leaf.bounds[3]
    )
      return refuse(
        `$input.leaves[${index}]`,
        leaf,
        "Private leaves need unique names, roots, safe levels and positive unit rectangles",
      );
    names.add(leaf.id);
    leaves.set(leaf.id, {
      id: leaf.id,
      root: leaf.root,
      level: leaf.level,
      bounds: [leaf.bounds[0], leaf.bounds[1], leaf.bounds[2], leaf.bounds[3]],
    });
  }
  function coverage(): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> | undefined {
    const rows: Leaf[] = [...leaves.values()];
    const ys: number[] = [
      ...new Set(
        rows.flatMap((leaf: Leaf): number[] => [
          leaf.bounds[2],
          leaf.bounds[3],
        ]),
      ),
    ].sort((a: number, b: number): number => a - b);
    const indices: Map<number, number> = new Map(
      ys.map((y: number, i: number): [number, number] => [y, i]),
    );
    const events: IRecoveryChartRefinementClosureEvent[] = rows.flatMap(
      (leaf: Leaf): { x: number; lo: number; hi: number; delta: number }[] =>
        [1, -1].map(
          (
            delta: number,
            side: number,
          ): { x: number; lo: number; hi: number; delta: number } => ({
            x: leaf.bounds[side]!,
            lo: indices.get(leaf.bounds[2])!,
            hi: indices.get(leaf.bounds[3])! - 1,
            delta,
          }),
        ),
    );
    events.sort(
      (a: (typeof events)[number], b: (typeof events)[number]): number =>
        a.x - b.x,
    );
    if (
      ys[0] !== 0 ||
      ys.at(-1) !== 1 ||
      events[0]!.x !== 0 ||
      events.at(-1)!.x !== 1
    )
      return refuse(
        "$input.leaves",
        input.leaves,
        "Private rectangles do not reach every unit-square boundary",
      );
    const minimum: number[] = new Array(4 * ys.length).fill(0),
      maximum: number[] = minimum.slice(),
      lazy: number[] = minimum.slice();
    function add(
      node: number,
      lo: number,
      hi: number,
      a: number,
      b: number,
      delta: number,
    ): void {
      if (a <= lo && hi <= b) {
        minimum[node]! += delta;
        maximum[node]! += delta;
        lazy[node]! += delta;
        return;
      }
      const middle: number = Math.floor((lo + hi) / 2);
      if (a <= middle) add(2 * node, lo, middle, a, b, delta);
      if (b > middle) add(2 * node + 1, middle + 1, hi, a, b, delta);
      minimum[node] =
        lazy[node]! + Math.min(minimum[2 * node]!, minimum[2 * node + 1]!);
      maximum[node] =
        lazy[node]! + Math.max(maximum[2 * node]!, maximum[2 * node + 1]!);
    }
    for (let at: number = 0; at < events.length; ) {
      const x: number = events[at]!.x;
      do {
        const event: (typeof events)[number] = events[at++]!;
        add(1, 0, ys.length - 2, event.lo, event.hi, event.delta);
      } while (at < events.length && events[at]!.x === x);
      if (
        at < events.length
          ? minimum[1] !== 1 || maximum[1] !== 1
          : minimum[1] !== 0 || maximum[1] !== 0
      )
        return refuse(
          "$input.leaves",
          { x, next: events[at]?.x ?? null },
          "Private rectangle coverage has a positive-area gap or overlap",
        );
    }
  }
  const invalidCover: ReturnType<typeof coverage> = coverage();
  if (invalidCover) return invalidCover;
  function split(request: Split): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> | undefined {
    const parent: Leaf | undefined = leaves.get(request.leaf);
    if (!parent || (request.axis !== 0 && request.axis !== 1))
      return refuse(
        "$input.request",
        request,
        "A closure split requires a retained leaf, axis and global phase",
      );
    const lower: number = 2 * request.axis,
      upper: number = lower + 1;
    if (
      !(request.parameter > parent.bounds[lower]! &&
        request.parameter < parent.bounds[upper]!)
    )
      return refuse("$input.request.parameter", request, "A closure split is not representably inside its leaf");
    if (leaves.size >= input.maxLeaves)
      return refuse(
        "$input.maxLeaves",
        { limit: input.maxLeaves, required: leaves.size + 1, split: request },
        "Private interface closure exceeds maxLeaves",
      );
    if (
      !Number.isSafeInteger(parent.level + 1) ||
      names.has(`${parent.id}.0`) ||
      names.has(`${parent.id}.1`)
    )
      return refuse(
        "$input.request",
        request,
        "Closure child levels or names cannot be represented uniquely",
      );
    leaves.delete(parent.id);
    for (const side of [0, 1] as const) {
      const id: string = `${parent.id}.${side}`,
        bounds: Leaf["bounds"] = [...parent.bounds];
      bounds[side === 0 ? upper : lower] = request.parameter;
      names.add(id);
      leaves.set(id, {
        id,
        root: parent.root,
        level: parent.level + 1,
        bounds,
      });
    }
    splits.push({ ...request });
  }
  const invalidRequest: ReturnType<typeof split> = split({
    ...input.request,
    reason: "requested",
  });
  if (invalidRequest) return invalidRequest;
  for (;;) {
    const lines: Map<string, Line> = new Map();
    for (const leaf of leaves.values())
      for (const side of [0, 1, 2, 3] as const) {
        const axis: 0 | 1 = side % 2 === 0 ? 0 : 1,
          value: number =
            leaf.bounds[side === 0 ? 2 : side === 1 ? 1 : side === 2 ? 3 : 0]!;
        if (value === 0 || value === 1) continue;
        const key: string = `${axis}:${value}`;
        if (!lines.has(key))
          lines.set(key, { axis, value, positive: [], negative: [] });
        lines
          .get(key)!
          [
            side < 2 ? "positive" : "negative"
          ].push({ leaf: leaf.id, start: leaf.bounds[2 * axis]!, end: leaf.bounds[2 * axis + 1]! });
      }
    let next: Split | undefined;
    for (const line of [...lines.values()].sort(
      (a: Line, b: Line): number => a.axis - b.axis || a.value - b.value,
    )) {
      function order(a: Edge, b: Edge): number {
        return (
          a.start - b.start ||
          a.end - b.end ||
          AutoMovieEngineText.compareCodeUnits(a.leaf, b.leaf)
        );
      }
      line.positive.sort(order);
      line.negative.sort(order);
      for (
        let a: number = 0, b: number = 0;
        a < line.positive.length && b < line.negative.length;
      ) {
        const first: Edge = line.positive[a]!,
          second: Edge = line.negative[b]!;
        if (
          first.start < second.start &&
          second.start < first.end &&
          first.end < second.end
        )
          next = {
            leaf: second.leaf,
            axis: line.axis,
            parameter: first.end,
            reason: "interface-closure",
          };
        else if (
          second.start < first.start &&
          first.start < second.end &&
          second.end < first.end
        )
          next = {
            leaf: first.leaf,
            axis: line.axis,
            parameter: second.end,
            reason: "interface-closure",
          };
        if (next) break;
        if (first.end <= second.end) a++;
        if (second.end <= first.end) b++;
      }
      if (next) break;
    }
    if (!next) break;
    const invalidPropagation: ReturnType<typeof split> = split(next);
    if (invalidPropagation) return invalidPropagation;
  }
  const invalidClosure: ReturnType<typeof coverage> = coverage();
  if (invalidClosure) return invalidClosure;
  return {
    success: true,
    value: {
      leaves: [...leaves.values()].sort((a: Leaf, b: Leaf): number =>
        AutoMovieEngineText.compareCodeUnits(a.id, b.id),
      ),
      splits,
      diagnostics: [
        `Private interface closure applied ${splits.length - 1} propagated splits after one requested split; exact rectangle coverage and opposed laminar intervals checked`,
        "Coefficient C0 constraints, field prolongation, added degrees of freedom and source correspondence require separate consumer validation",
      ],
    },
  };
}

interface IRecoveryChartRefinementClosureEvent {
  x: number;
  lo: number;
  hi: number;
  delta: number;
}
