import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryOpenArcIncidence,
  IAutoMovieRecoveryOpenSlabGraph,
  IAutoMovieResult,
} from "@automovie/interface";

import { findRecoveryComponentRoot } from "../connectivity/findRecoveryComponentRoot";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { joinRecoverySlabComponents } from "./joinRecoverySlabComponents";
import { prepareRecoverySlabGraph } from "./prepareRecoverySlabGraph";

/**
 * Prepares open-slab incidence queries over borrowed millimetre arrays.
 *
 * Provide idempotent canonical addresses, complete ordered face candidates and
 * support for known defects or critical events. Ordinary pairs retain saved arc
 * ordinals and reversal. Winding warnings and unsupported groups stay separate.
 */
export function prepareRecoveryOpenSlabGraph(
  source: IAutoMovieRecoveryOpenSlabGraph.ISource,
): IAutoMovieResult<
  (input: IAutoMovieRecoveryOpenSlabGraph.IQuery) => IAutoMovieResult<IAutoMovieRecoveryOpenSlabGraph.IResult, IAutoMovieRecoveryError.IAdmission, null>,
  IAutoMovieRecoveryError.IAdmission,
  null
> {
  const size: number = source.vertices.length;
  if (source.canon.length !== size || source.heights.length !== size)
    return refuseRecoveryAdmission("$input.vertices", { vertices: size, canonical: source.canon.length, heights: source.heights.length },
      "One canonical address and one height per source position.", "Open slab source arrays must align",
      "Supply position, alias and height arrays from the same registered mesh.");
  for (let i: number = 0; i < size; i++) {
    const c: number = source.canon[i]!;
    if (c < 0 || c >= size || source.canon[c] !== c)
      return refuseRecoveryAdmission(`$input.canon[${i}]`, c,
        `An existing source address in [0, ${size}) that maps to itself.`,
        "Open slab source needs positions and idempotent canonical addresses",
        "Point the alias directly to its registered canonical vertex.");
  }
  for (let i: number = 0; i < size; i++) {
    const p: readonly number[] = source.vertices[i]!;
    const c: number = source.canon[i]!;
    if (
      source.heights[i] !== source.heights[c] ||
      p.some((x: number, k: number): boolean => x !== source.vertices[c]![k])
    )
      return refuseRecoveryAdmission(`$input.canon[${i}]`, {
        alias: i, canonical: c, position: p, canonicalPosition: source.vertices[c],
        height: source.heights[i], canonicalHeight: source.heights[c],
      }, "Identical registered positions and heights for an exact alias.",
      "Open slab aliases must have identical positions and scalar heights",
      "Use an independent canonical address for a distinct source point.");
  }
  const sheet: ReturnType<typeof prepareRecoverySlabGraph> = prepareRecoverySlabGraph(source);
  if (!sheet.success) return sheet;
  const observeSheet: (typeof sheet)["value"] = sheet.value;
  const invalid: Set<number> = new Set();
  const invalidVertices: Set<number> = new Set();
  const invalidEdges: Set<string> = new Set();
  const winding: Set<number> = new Set();
  const edges: Map<string, IPrepareEdgesEntry> = new Map();
  const links: Map<number, Map<number, Set<number>>> = new Map();
  const faces: Map<string, number> = new Map();
  function edgeKey(a: number, b: number): string {
    return a < b ? `${a},${b}` : `${b},${a}`;
  }
  for (let ti: number = 0; ti < source.triangles.length; ti++) {
    const triangle: readonly number[] = source.triangles[ti]!;
    const ids: number[] = triangle.map((i: number): number => source.canon[i]!);
    const face: string = [...ids]
      .sort((a: number, b: number): number => a - b)
      .join(",");
    const prior: number | undefined = faces.get(face);
    if (prior !== undefined) {
      invalid.add(prior);
      invalid.add(ti);
    } else faces.set(face, ti);
    const a: readonly number[] = source.vertices[triangle[0]!]!;
    const u: number[] = source.vertices[triangle[1]!]!.map(
      (x: number, k: number): number => x - a[k]!,
    );
    const v: number[] = source.vertices[triangle[2]!]!.map(
      (x: number, k: number): number => x - a[k]!,
    );
    const area: number = Math.hypot(
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    );
    if (new Set(ids).size !== 3 || area === 0) invalid.add(ti);
    for (let k: number = 0; k < 3; k++) {
      const at: number = ids[k]!,
        next: number = ids[(k + 1) % 3]!,
        other: number = ids[(k + 2) % 3]!;
      const key: string = edgeKey(at, next);
      if (!edges.has(key))
        edges.set(key, {
          a: Math.min(at, next),
          b: Math.max(at, next),
          faces: [],
          sign: 0,
        });
      const edge: IPrepareEdgesEntry = edges.get(key)!;
      edge.faces.push(ti);
      edge.sign += at < next ? 1 : at > next ? -1 : 0;
      if (!links.has(at)) links.set(at, new Map());
      const link: Map<number, Set<number>> = links.get(at)!;
      if (!link.has(next)) link.set(next, new Set());
      if (!link.has(other)) link.set(other, new Set());
      link.get(next)!.add(other);
      link.get(other)!.add(next);
    }
  }
  for (const [key, edge] of edges) {
    if (edge.faces.length > 2 || edge.a === edge.b) invalidEdges.add(key);
    if (edge.faces.length === 2 && edge.sign !== 0)
      for (const face of edge.faces) winding.add(face);
  }
  for (const [vertex, link] of links) {
    const first: number = link.keys().next().value!;
    const seen: Set<number> = new Set([first]),
      queue: number[] = [first];
    for (let i: number = 0; i < queue.length; i++)
      for (const next of link.get(queue[i]!)!)
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
    const ends: number = [...link.values()].filter(
      (neighbors: Set<number>): boolean => neighbors.size === 1,
    ).length;
    if (
      seen.size !== link.size ||
      (ends !== 0 && ends !== 2) ||
      [...link.values()].some(
        (neighbors: Set<number>): boolean =>
          neighbors.size < 1 || neighbors.size > 2,
      )
    )
      invalidVertices.add(vertex);
  }
  const boundary: IPrepareBoundaryItem[] = [];
  const byFace: Map<number, number[]> = new Map();
  for (const [key, edge] of edges)
    if (edge.faces.length === 1) {
      const face: number = edge.faces[0]!;
      if (!byFace.has(face)) byFace.set(face, []);
      byFace.get(face)!.push(boundary.length);
      boundary.push({ a: edge.a, b: edge.b, face, key });
    }
  function query(
    input: IAutoMovieRecoveryOpenSlabGraph.IQuery,
  ): IAutoMovieResult<IAutoMovieRecoveryOpenSlabGraph.IResult, IAutoMovieRecoveryError.IAdmission, null> {
    if (input.beforeMm >= input.afterMm)
      return refuseRecoveryAdmission("$input.afterMm", { beforeMm: input.beforeMm, afterMm: input.afterMm },
        "An upper slab plane strictly above its lower plane.", "Open slab bounds must be increasing",
        "Order the physical slab bounds in millimetres.");
    const active: number[] = [];
    const localInvalid: Set<number> = new Set();
    let previous: number = -1,
      orientationWarnings: number = 0;
    for (const [index, face] of input.candidates.entries()) {
      if (!Number.isInteger(face) || face <= previous || face >= source.triangles.length)
        return refuseRecoveryAdmission(`$input.candidates[${index}]`, face,
          `An original face address greater than ${previous} and below ${source.triangles.length}.`,
          "Open slab candidates must be increasing original face addresses",
          "Use unique source face addresses in increasing order.");
      previous = face;
      const heights: number[] = source.triangles[face]!.map(
        (i: number): number => source.heights[i]!,
      );
      if (
        Math.max(...heights) <= input.beforeMm ||
        Math.min(...heights) >= input.afterMm
      )
        continue;
      if (invalid.has(face)) localInvalid.add(face);
      const vertices: number[] = source.triangles[face]!.map(
        (i: number): number => source.canon[i]!,
      );
      for (let k: number = 0; k < 3; k++) {
        if (
          invalidVertices.has(vertices[k]!) &&
          heights[k]! > input.beforeMm &&
          heights[k]! < input.afterMm
        )
          localInvalid.add(face);
        if (
          invalidEdges.has(edgeKey(vertices[k]!, vertices[(k + 1) % 3]!)) &&
          Math.max(heights[k]!, heights[(k + 1) % 3]!) > input.beforeMm &&
          Math.min(heights[k]!, heights[(k + 1) % 3]!) < input.afterMm
        )
          localInvalid.add(face);
      }
      if (winding.has(face)) orientationWarnings++;
      for (const ei of byFace.get(face) ?? []) {
        const edge: (typeof boundary)[number] = boundary[ei]!;
        if (
          Math.max(source.heights[edge.a]!, source.heights[edge.b]!) >
            input.beforeMm &&
          Math.min(source.heights[edge.a]!, source.heights[edge.b]!) <
            input.afterMm
        )
          active.push(ei);
      }
    }
    const parent: Int32Array = Int32Array.from(
      active,
      (_: number, i: number): number => i,
    );
    const rank: Uint8Array = new Uint8Array(active.length);
    const vertexOwner: Map<number, number> = new Map();
    const nodes: [string, string][] = [];
    const contacts: Map<string, number[]> = new Map();
    const ends: IPrepareEnd[] = [];
    for (let slot: number = 0; slot < active.length; slot++) {
      const edge: (typeof boundary)[number] = boundary[active[slot]!]!;
      const pair: string[] = [];
      for (const vertex of [edge.a, edge.b]) {
        const h: number = source.heights[vertex]!;
        if (h > input.beforeMm && h < input.afterMm) {
          pair.push(`v:${vertex}`);
          const prior: number | undefined = vertexOwner.get(vertex);
          if (prior === undefined) vertexOwner.set(vertex, slot);
          else joinRecoverySlabComponents(parent, rank, slot, prior);
        } else {
          const side: "before" | "after" =
            h <= input.beforeMm ? "before" : "after";
          const level: number =
            side === "before" ? input.beforeMm : input.afterMm;
          // Cut-plane vertices remain distinct contacts per edge: only strict-interior vertices join.
          pair.push(`${side}:${active[slot]}`);
          const address: string = `${side}:${h === level ? `v:${vertex}` : `e:${edge.key}`}`;
          if (!contacts.has(address)) contacts.set(address, []);
          contacts.get(address)!.push(slot);
          ends.push({ side, slot });
        }
      }
      nodes.push([pair[0]!, pair[1]!]);
    }
    const components: IPrepareComponent[] = [];
    const ordinal: Map<number, number> = new Map();
    for (let slot: number = 0; slot < active.length; slot++) {
      const r: number = findRecoveryComponentRoot(parent, slot);
      if (!ordinal.has(r)) {
        ordinal.set(r, components.length);
        components.push({
          faces: new Set(),
          degrees: new Map(),
          edges: 0,
          before: 0,
          after: 0,
        });
      }
      const component: (typeof components)[number] =
        components[ordinal.get(r)!]!;
      const edge: (typeof boundary)[number] = boundary[active[slot]!]!;
      component.faces.add(edge.face);
      component.edges++;
      for (const node of nodes[slot]!)
        component.degrees.set(node, (component.degrees.get(node) ?? 0) + 1);
    }
    for (const end of ends)
      components[ordinal.get(findRecoveryComponentRoot(parent, end.slot))!]![end.side]++;
    const valid: boolean[] = components.map(
      (component: (typeof components)[number]): boolean =>
        component.before === 1 &&
        component.after === 1 &&
        component.degrees.size === component.edges + 1 &&
        [...component.degrees.values()].every(
          (degree: number): boolean => degree === 1 || degree === 2,
        ) &&
        [...component.degrees.values()].filter(
          (degree: number): boolean => degree === 1,
        ).length === 2,
    );
    function endpoint(
      end: IAutoMovieRecoveryOpenArcIncidence["ends"][number],
      side: "before" | "after",
    ): number | undefined {
      const key: string = `${side}:${end.a === end.b ? `v:${end.a}` : `e:${edgeKey(end.a, end.b)}`}`;
      const found: Set<number> = new Set(
        (contacts.get(key) ?? []).map(
          (slot: number): number => ordinal.get(findRecoveryComponentRoot(parent, slot))!,
        ),
      );
      return found.size === 1 ? found.values().next().value : undefined;
    }
    for (const side of ["before", "after"] as const)
      for (const [index, arc] of input[side].entries())
        for (const [ordinal, end] of arc.ends.entries())
          if (source.canon[end.a] !== end.a || source.canon[end.b] !== end.b)
            return refuseRecoveryAdmission(`$input.${side}[${index}].ends[${ordinal}]`, end,
              "Two canonical addresses in the registered source mesh.",
              "Open arc endpoints must be canonical source addresses",
              "Bind the endpoints to their registered canonical vertices.");
    const observed: ReturnType<typeof observeSheet> = observeSheet({
      beforeMm: input.beforeMm,
      afterMm: input.afterMm,
      before: input.before.map(
        (arc: IAutoMovieRecoveryOpenArcIncidence): ReadonlySet<number> =>
          arc.faces,
      ),
      after: input.after.map(
        (arc: IAutoMovieRecoveryOpenArcIncidence): ReadonlySet<number> =>
          arc.faces,
      ),
      defects: [...input.defects, localInvalid],
      candidates: input.candidates,
      probes: components.map(
        (component: (typeof components)[number]): ReadonlySet<number> =>
          component.faces,
      ),
    });
    if (!observed.success) return observed;
    const result: IAutoMovieRecoveryOpenSlabGraph.IResult = {
      pairs: [],
      unresolved: [],
      diagnostics: orientationWarnings
        ? [
            `Source material orientation is inconsistent on ${orientationWarnings} candidate faces; generated parameter normals do not establish source outwardness.`,
          ]
        : [],
    };
    for (const group of observed.value) {
      let reason: string | null = group.supported
        ? null
        : (group.reason ?? "Unsupported source sheet component");
      const probes: number[] = group.probes ?? [];
      if (
        reason === null &&
        (group.before.length !== 1 || group.after.length !== 1)
      )
        reason = "Ordinary open transport requires one arc on each cut";
      if (
        reason === null &&
        (probes.length !== 2 ||
          probes[0] === probes[1] ||
          probes.some((i: number): boolean => !valid[i]))
      )
        reason =
          "Ordinary open transport requires exactly two simple boundary paths across the slab";
      if (reason === null) {
        const before: IAutoMovieRecoveryOpenArcIncidence =
            input.before[group.before[0]!]!,
          after: IAutoMovieRecoveryOpenArcIncidence =
            input.after[group.after[0]!]!;
        const a: number | undefined = endpoint(before.ends[0], "before"),
          b: number | undefined = endpoint(before.ends[1], "before");
        const c: number | undefined = endpoint(after.ends[0], "after"),
          d: number | undefined = endpoint(after.ends[1], "after");
        if (
          a === undefined ||
          b === undefined ||
          c === undefined ||
          d === undefined ||
          a === b ||
          c === d ||
          !probes.includes(a) ||
          !probes.includes(b)
        )
          reason =
            "Open endpoints have no unique pair of source-boundary paths";
        else if (a === c && b === d)
          result.pairs.push({
            before: group.before[0]!,
            after: group.after[0]!,
            reverseAfter: false,
          });
        else if (a === d && b === c)
          result.pairs.push({
            before: group.before[0]!,
            after: group.after[0]!,
            reverseAfter: true,
          });
        else
          reason =
            "Open endpoint transport does not preserve its two boundary paths";
      }
      if (reason !== null)
        result.unresolved.push({
          before: [...group.before],
          after: [...group.after],
          reason,
        });
    }
    result.pairs.sort(
      (
        a: IAutoMovieRecoveryOpenSlabGraph.IResult["pairs"][number],
        b: IAutoMovieRecoveryOpenSlabGraph.IResult["pairs"][number],
      ): number => a.before - b.before || a.after - b.after,
    );
    return { success: true, value: result };
  }
  return { success: true, value: query };
}

interface IPrepareEdgesEntry {
  a: number;
  b: number;
  faces: number[];
  sign: number;
}

interface IPrepareBoundaryItem {
  a: number;
  b: number;
  face: number;
  key: string;
}

interface IPrepareEnd {
  side: "before" | "after";
  slot: number;
}

interface IPrepareComponent {
  faces: Set<number>;
  degrees: Map<string, number>;
  edges: number;
  before: number;
  after: number;
}
