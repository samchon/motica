import type {
  IAutoMovieRecoveryChartLeafControls,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Define bicubic control relations for a complete axis-aligned unit-square
 * leaf partition.
 */
export function createRecoveryChartLeafControls(
  input: IAutoMovieRecoveryChartLeafControls.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartLeafControls.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "A conforming normalized leaf partition and representable affine controls within its budget.",
      reason,
      "Correct the named leaf layout or provide sufficient coefficient capacity.",
    );
  }
  if (input.leaves.length === 0 || input.maxControls < 1)
    return refuse(
      "$input", { leaves: input.leaves.length, limit: input.maxControls },
      "A nonempty leaf partition and a positive safe control budget are required",
    );
  const names: Set<string> = new Set();
  const lines: Map<string, IRecoveryChartLeafControlsLinesEntry> = new Map();
  const sideKeys: string[][] = [];
  for (let p: number = 0; p < input.leaves.length; p++) {
    const leaf: (typeof input.leaves)[number] = input.leaves[p]!;
    if (
      !leaf ||
      !leaf.id.trim() ||
      names.has(leaf.id) ||
      leaf.bounds.length !== 4 ||
      ![0, 1, 2, 3].every(
        (k: number): boolean => leaf.bounds[k]! >= 0 && leaf.bounds[k]! <= 1,
      ) ||
      leaf.bounds[0] >= leaf.bounds[1] ||
      leaf.bounds[2] >= leaf.bounds[3]
    )
      return refuse(
        `$input.leaves[${p}]`, leaf,
        "Leaf names must be unique and every normalized rectangle must have positive widths",
      );
    names.add(leaf.id);
    sideKeys.push([]);
    for (const side of [0, 1, 2, 3] as const) {
      const axis: 0 | 1 = side % 2 === 0 ? 0 : 1;
      const line: number =
        leaf.bounds[side === 0 ? 2 : side === 1 ? 1 : side === 2 ? 3 : 0]!;
      const start: number = leaf.bounds[2 * axis]!,
        end: number = leaf.bounds[2 * axis + 1]!;
      const lineKey: string = `${axis}:${line}`,
        intervalKey: string = `${start}:${end}`;
      if (!lines.has(lineKey))
        lines.set(lineKey, { axis, line, intervals: new Map() });
      const group: IRecoveryChartLeafControlsLinesEntry = lines.get(lineKey)!;
      if (!group.intervals.has(intervalKey))
        group.intervals.set(intervalKey, { start, end, uses: [] });
      group.intervals.get(intervalKey)!.uses.push({ patch: p, side });
      sideKeys[p]![side] = `${lineKey}:${intervalKey}`;
    }
  }
  for (const axis of [0, 1])
    for (const line of [0, 1])
      if (!lines.has(`${axis}:${line}`))
        return refuse(
          "$input.leaves", { axis, line },
          "The leaf partition omits an entire unit-square boundary",
        );
  const masters: IRecoveryChartLeafControlsMaster[] = [];
  let intervalCount: number = 0;
  for (const [lineKey, group] of lines) {
    intervalCount += group.intervals.size;
    const intervals: [
      string,
      typeof group.intervals extends Map<string, infer T> ? T : never,
    ][] = [...group.intervals.entries()];
    intervals.sort(
      (a: (typeof intervals)[number], b: (typeof intervals)[number]): number =>
        a[1].start - b[1].start || b[1].end - a[1].end,
    );
    const stack: (typeof intervals)[number][] = [];
    const events: Map<number, [number, number]> = new Map();
    for (const entry of intervals) {
      const [key, interval]: typeof entry = entry;
      while (stack.length && stack.at(-1)![1].end <= interval.start)
        stack.pop();
      if (stack.length && interval.end > stack.at(-1)![1].end)
        return refuse(
          "$input.leaves", { axis: group.axis, line: group.line, start: interval.start, end: interval.end },
          "Collinear leaf edges overlap without a nested master interval",
        );
      if (!stack.length)
        masters.push({
          key: `${lineKey}:${key}`,
          axis: group.axis,
          line: group.line,
          start: interval.start,
          end: interval.end,
        });
      interval.master = `${lineKey}:${stack.length ? stack[0]![0] : key}`;
      stack.push(entry);
      for (const use of interval.uses)
        for (const [point, delta] of [
          [interval.start, 1],
          [interval.end, -1],
        ]) {
          const event: [number, number] = events.get(point!) ?? [0, 0];
          event[use.side < 2 ? 0 : 1] += delta!;
          events.set(point!, event);
        }
    }
    const points: number[] = [...events.keys()].sort(
      (a: number, b: number): number => a - b,
    );
    const exterior: boolean = group.line === 0 || group.line === 1;
    if (exterior && (points[0] !== 0 || points.at(-1) !== 1))
      return refuse("$input.leaves", { axis: group.axis, line: group.line, range: [points[0], points.at(-1)] }, "The leaf partition leaves an exterior boundary gap");
    let positive: number = 0,
      negative: number = 0;
    for (let i: number = 0; i < points.length; i++) {
      const event: [number, number] = events.get(points[i]!)!;
      positive += event[0];
      negative += event[1];
      if (i + 1 === points.length) break;
      if (
        exterior
          ? positive + negative !== 1
          : positive + negative !== 0 && (positive !== 1 || negative !== 1)
      )
        return refuse(
          "$input.leaves", { axis: group.axis, line: group.line, interval: [points[i], points[i + 1]], positive, negative },
          "Atomic leaf edge coverage has a gap, overlap or unopposed interior incident",
        );
      if (
        exterior &&
        (group.axis === 0
          ? group.line === 0
            ? negative !== 0
            : positive !== 0
          : group.line === 0
            ? positive !== 0
            : negative !== 0)
      )
        return refuse(
          "$input.leaves", { axis: group.axis, line: group.line, positive, negative },
          "An exterior leaf edge has an invalid incident direction",
        );
    }
    if (positive !== 0 || negative !== 0)
      return refuse("$input.leaves", { axis: group.axis, line: group.line, positive, negative }, "Atomic leaf edge events do not close");
  }
  let controls: number = 0;
  const ids: Map<string, number> = new Map();
  function allocate(key: string): number {
    const old: number | undefined = ids.get(key);
    if (old !== undefined) return old;
    ids.set(key, controls);
    return controls++;
  }
  function corner(u: number, v: number): number {
    return allocate(`corner:${u}:${v}`);
  }
  for (const leaf of input.leaves)
    for (const u of [leaf.bounds[0], leaf.bounds[1]])
      for (const v of [leaf.bounds[2], leaf.bounds[3]]) {
        corner(u, v);
        if (controls > input.maxControls)
          return refuse("$input.maxControls", { required: controls, limit: input.maxControls }, "Leaf coefficient assembly exceeds maxControls");
      }
  // Each distinct interval has two handles, and each leaf has four interior controls.
  const required: number = controls + 2 * intervalCount + 4 * input.leaves.length;
  if (required > input.maxControls)
    return refuse("$input.maxControls", { required, limit: input.maxControls }, "Leaf coefficient assembly exceeds maxControls");
  const edges: IAutoMovieRecoveryChartLeafControls.IResult["edges"] = [];
  const masterEdges: Map<string, (typeof edges)[number]> = new Map();
  const relationMap: Map<
    number,
    IRecoveryChartLeafControlsRelationMapEntryItem[]
  > = new Map();
  function register(
    id: number,
    row: readonly number[],
    source: readonly number[],
  ): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> | null {
    const combined: Map<number, number> = new Map();
    for (let k: number = 0; k < 4; k++) {
      const value: number = (combined.get(source[k]!) ?? 0) + row[k]!;
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (Math.abs(value) === Infinity)
        return refuse("$input.leaves", { control: id, source: source[k], coefficient: value }, "A restricted edge coefficient overflowed");
      if (value === 0) combined.delete(source[k]!);
      else combined.set(source[k]!, value);
    }
    const terms: IRecoveryChartLeafControlsTerm[] = [...combined]
      .sort((a: [number, number], b: [number, number]): number => a[0] - b[0])
      .map(
        ([control, weight]: [number, number]): {
          id: number;
          weight: number;
        } => ({ id: control, weight }),
      );
    if (terms.length === 1 && terms[0]!.id === id && terms[0]!.weight === 1)
      return null;
    const previous: IRecoveryChartLeafControlsPreviousItem[] | undefined =
      relationMap.get(id);
    if (
      previous &&
      (previous.length !== terms.length ||
        previous.some(
          (term: { id: number; weight: number }, k: number): boolean =>
            term.id !== terms[k]!.id || term.weight !== terms[k]!.weight,
        ))
    )
      return refuse(
        "$input.leaves", { control: id, previous, terms },
        "One UV corner or edge control has conflicting affine relations",
      );
    if (!previous) relationMap.set(id, terms);
    return null;
  }
  function split(matrix: number[][], t: number): [number[][], number[][]] {
    const triangle: number[][][] = [
      matrix.map((row: number[]): number[] => [...row]),
    ];
    for (let level: number = 1; level < 4; level++) {
      const previous: number[][] = triangle.at(-1)!,
        next: number[][] = [];
      for (let i: number = 0; i + 1 < previous.length; i++)
        next.push(
          [0, 1, 2, 3].map(
            (k: number): number =>
              (1 - t) * previous[i]![k]! + t * previous[i + 1]![k]!,
          ),
        );
      triangle.push(next);
    }
    return [
      triangle.map((row: number[][]): number[] => row[0]!),
      triangle.map((row: number[][]): number[] => row.at(-1)!).reverse(),
    ];
  }
  const identity: number[][] = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  const pointRows: Map<string, number[]> = new Map();
  const boundaryMap: Map<number, IRecoveryChartLeafControlsBoundaryMapEntry> =
    new Map();
  for (const master of masters) {
    const a: number =
      master.axis === 0
        ? corner(master.start, master.line)
        : corner(master.line, master.start);
    const b: number =
      master.axis === 0
        ? corner(master.end, master.line)
        : corner(master.line, master.end);
    const edge: (typeof edges)[number] = {
      id: `edge.${edges.length}`,
      axis: master.axis,
      line: master.line,
      start: master.start,
      end: master.end,
      controlIds: [
        a,
        allocate(`handle:${master.key}:1`),
        allocate(`handle:${master.key}:2`),
        b,
      ],
    };
    edges.push(edge);
    masterEdges.set(master.key, edge);
    if (master.line === 0 || master.line === 1)
      for (let k: number = 0; k < 4; k++) {
        const varying: number =
          k === 0
            ? master.start
            : k === 3
              ? master.end
              : master.start + (master.end - master.start) * (k / 3);
        const value: IRecoveryChartLeafControlsValue = {
          control: edge.controlIds[k]!,
          u: master.axis === 0 ? varying : master.line,
          v: master.axis === 0 ? master.line : varying,
        };
        const previous: typeof value | undefined = boundaryMap.get(
          value.control,
        );
        if (previous && (previous.u !== value.u || previous.v !== value.v))
          return refuse(
            "$input.leaves", { control: value.control, previous, current: value },
            "One outer master control has conflicting UV locations",
          );
        boundaryMap.set(value.control, value);
      }
  }
  const intervalControls: Map<string, [number, number, number, number]> =
    new Map();
  const intervalBindings: Map<
    string,
    IRecoveryChartLeafControlsIntervalBindingsEntry
  > = new Map();
  for (const [lineKey, group] of lines)
    for (const [key, interval] of group.intervals) {
      const fullKey: string = `${lineKey}:${key}`,
        edge: (typeof edges)[number] = masterEdges.get(interval.master!)!;
      const normalized: number[] = [interval.start, interval.end].map(
        (q: number): number =>
          q === edge.start
            ? 0
            : q === edge.end
              ? 1
              : (q - edge.start) / (edge.end - edge.start),
      );
      if (
        normalized[0]! < 0 ||
        normalized[1]! > 1 ||
        normalized[0]! >= normalized[1]! ||
        (interval.start !== edge.start && normalized[0] === 0) ||
        (interval.end !== edge.end && normalized[1] === 1)
      )
        return refuse(
          "$input.leaves", { interval: fullKey, normalized },
          "A nested edge interval has no representable canonical phase mapping",
        );
      intervalBindings.set(fullKey, {
        edge: edge.id,
        start: normalized[0]!,
        end: normalized[1]!,
      });
      if (fullKey === interval.master) {
        intervalControls.set(fullKey, edge.controlIds);
        continue;
      }
      const a: number =
        group.axis === 0
          ? corner(interval.start, group.line)
          : corner(group.line, interval.start);
      const b: number =
        group.axis === 0
          ? corner(interval.end, group.line)
          : corner(group.line, interval.end);
      const target: [number, number, number, number] = [
        a,
        allocate(`fine:${fullKey}:1`),
        allocate(`fine:${fullKey}:2`),
        b,
      ];
      const prefix: number[][] =
        normalized[1] === 1 ? identity : split(identity, normalized[1]!)[0];
      const matrix: number[][] =
        normalized[0] === 0
          ? prefix
          : split(prefix, normalized[0]! / normalized[1]!)[1];
      // Pin both endpoint rows to their one canonical point evaluation path.
      for (const [slot, point, phase] of [
        [0, interval.start, normalized[0]!],
        [3, interval.end, normalized[1]!],
      ]) {
        const pointKey: string = `${edge.id}:${point}`;
        if (!pointRows.has(pointKey))
          pointRows.set(pointKey, split(identity, phase!)[0][3]!);
        matrix[slot!] = pointRows.get(pointKey)!;
      }
      for (let k: number = 0; k < 4; k++) {
        const refusal: ReturnType<typeof register> = register(target[k]!, matrix[k]!, edge.controlIds);
        if (refusal !== null) return refusal;
      }
      intervalControls.set(fullKey, target);
    }
  const patches: IAutoMovieRecoveryChartLeafControls.IResult["patches"] = [],
    bindings: IAutoMovieRecoveryChartLeafControls.IResult["bindings"] = [];
  const sideSlots: readonly (readonly number[])[] = [
    [0, 1, 2, 3],
    [3, 7, 11, 15],
    [12, 13, 14, 15],
    [0, 4, 8, 12],
  ];
  for (let p: number = 0; p < input.leaves.length; p++) {
    const leaf: (typeof input.leaves)[number] = input.leaves[p]!,
      controlIds: number[] = new Array(16).fill(-1);
    for (const side of [0, 1, 2, 3] as const) {
      const key: string = sideKeys[p]![side]!,
        source: [number, number, number, number] = intervalControls.get(key)!;
      for (let k: number = 0; k < 4; k++) {
        const slot: number = sideSlots[side]![k]!;
        if (controlIds[slot] !== -1 && controlIds[slot] !== source[k])
          return refuse(
            `$input.leaves[${p}]`, { side, slot, previous: controlIds[slot], current: source[k] },
            "Patch corner identity conflicts between its incident sides",
          );
        controlIds[slot] = source[k]!;
      }
      bindings.push({ patch: leaf.id, side, ...intervalBindings.get(key)! });
    }
    for (const slot of [5, 6, 9, 10])
      controlIds[slot] = allocate(`interior:${leaf.id}:${slot}`);
    patches.push({ id: leaf.id, controlIds });
  }
  const state: Uint8Array = new Uint8Array(controls);
  for (const id of relationMap.keys())
    if (state[id] !== 2) {
      const stack: IRecoveryChartLeafControlsStackItem[] = [{ id, next: 0 }];
      state[id] = 1;
      while (stack.length) {
        const frame: IRecoveryChartLeafControlsFrame = stack.at(-1)!,
          terms: IRecoveryChartLeafControlsTermsTerm[] = relationMap.get(
            frame.id,
          )!;
        if (frame.next === terms.length) {
          state[frame.id] = 2;
          stack.pop();
          continue;
        }
        const target: number = terms[frame.next++]!.id;
        if (!relationMap.has(target)) continue;
        if (state[target] === 1)
          return refuse(
            "$input.leaves", { control: frame.id, target },
            "Leaf coefficient relations contain a dependency cycle",
          );
        if (state[target] === 0) {
          state[target] = 1;
          stack.push({ id: target, next: 0 });
        }
      }
    }
  for (const control of boundaryMap.keys())
    if (relationMap.has(control))
      return refuse(
        "$input.leaves", control,
        "An outer master control is dependent and cannot be fixed independently",
      );
  return {
    success: true,
    value: {
      controls,
      patches,
      relations: [...relationMap].map(
        ([id, terms]: [number, { id: number; weight: number }[]]): {
          id: number;
          terms: { id: number; weight: number }[];
        } => ({ id, terms }),
      ),
      edges,
      bindings,
      boundary: [...boundaryMap.values()],
    },
  };
}

interface IRecoveryChartLeafControlsLinesEntryIntervalsEntryUse {
  patch: number;
  side: 0 | 1 | 2 | 3;
}

interface IRecoveryChartLeafControlsMaster {
  key: string;
  axis: 0 | 1;
  line: number;
  start: number;
  end: number;
}

interface IRecoveryChartLeafControlsRelationMapEntryItem {
  id: number;
  weight: number;
}

interface IRecoveryChartLeafControlsTerm {
  id: number;
  weight: number;
}

interface IRecoveryChartLeafControlsPreviousItem {
  id: number;
  weight: number;
}

interface IRecoveryChartLeafControlsBoundaryMapEntry {
  control: number;
  u: number;
  v: number;
}

interface IRecoveryChartLeafControlsValue {
  control: number;
  u: number;
  v: number;
}

interface IRecoveryChartLeafControlsIntervalBindingsEntry {
  edge: string;
  start: number;
  end: number;
}

interface IRecoveryChartLeafControlsStackItem {
  id: number;
  next: number;
}

interface IRecoveryChartLeafControlsFrame {
  id: number;
  next: number;
}

interface IRecoveryChartLeafControlsLinesEntryIntervalsEntry {
  start: number;
  end: number;
  uses: IRecoveryChartLeafControlsLinesEntryIntervalsEntryUse[];
  master?: string;
}

interface IRecoveryChartLeafControlsLinesEntry {
  axis: 0 | 1;
  line: number;
  intervals: Map<string, IRecoveryChartLeafControlsLinesEntryIntervalsEntry>;
}

interface IRecoveryChartLeafControlsTermsTerm {
  id: number;
  weight: number;
}
