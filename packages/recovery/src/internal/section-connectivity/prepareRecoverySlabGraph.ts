import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoverySlabConnectivityGroup,
  IAutoMovieRecoverySlabGraph,
  IAutoMovieResult,
} from "@automovie/interface";

import { findRecoveryComponentRoot } from "../connectivity/findRecoveryComponentRoot";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { joinRecoverySlabComponents } from "./joinRecoverySlabComponents";

/**
 * Prepares millimetre heights for repeated open-slab queries.
 *
 * Keep source arrays unchanged. Candidate faces must cover the open slab in
 * source order. Supports and probes use original face IDs.
 */
export function prepareRecoverySlabGraph(
  source: IAutoMovieRecoverySlabGraph.IPrepareSource,
): IAutoMovieResult<
  (input: Omit<IAutoMovieRecoverySlabGraph.IObserveInput, "triangles" | "canon" | "heights">) =>
    IAutoMovieResult<IAutoMovieRecoverySlabConnectivityGroup[], IAutoMovieRecoveryError.IAdmission, null>,
  IAutoMovieRecoveryError.IAdmission,
  null
> {
  const count: number = source.triangles.length;
  const size: number = source.heights.length;
  if (source.canon.length !== source.heights.length)
    return refuseRecoveryAdmission("$input.canon", { canonical: source.canon.length, heights: size },
      "One canonical source address for each scalar height.", "An aligned scalar chart is required",
      "Use the canonical addresses and heights of the same source vertices.");
  const incidenceError: string =
    "Slab triangle addresses do not align with the scalar chart";
  for (const [face, triangle] of source.triangles.entries()) {
    for (const [corner, address] of triangle.entries()) {
      if (!Number.isInteger(address) || address < 0 || address >= size)
        return refuseRecoveryAdmission(`$input.triangles[${face}][${corner}]`, address,
          `An integer source address in [0, ${size}).`, incidenceError,
          "Use an original vertex address inside the scalar chart.");
      const canonical: number = source.canon[address]!;
      if (canonical < 0 || canonical >= size)
        return refuseRecoveryAdmission(`$input.canon[${address}]`, canonical,
          `A canonical source address in [0, ${size}).`, incidenceError,
          "Use a reference to an existing source vertex.");
    }
  }
  function query(
    input: Omit<
      IAutoMovieRecoverySlabGraph.IObserveInput,
      "triangles" | "canon" | "heights"
    >,
  ): IAutoMovieResult<IAutoMovieRecoverySlabConnectivityGroup[], IAutoMovieRecoveryError.IAdmission, null> {
    if (input.beforeMm >= input.afterMm)
      return refuseRecoveryAdmission("$input.afterMm", { beforeMm: input.beforeMm, afterMm: input.afterMm },
        "An upper slab plane strictly above its lower plane.", "Increasing slab bounds are required",
        "Order the physical slab bounds in millimetres.");
    const capacity: number = input.candidates?.length ?? count;
    const parent: Int32Array = new Int32Array(capacity).fill(-1);
    const rank: Uint8Array = new Uint8Array(capacity);
    const slots: Map<number, number> = new Map();
    const edgeOwner: Map<string, IPrepareEdgeOwnerEntry> = new Map();
    const vertexOwner: Map<number, number> = new Map();
    const invalid: Set<number> = new Set();
    let previous: number = -1;
    for (let ti: number = 0; ti < capacity; ti++) {
      const face: number =
        input.candidates === undefined ? ti : input.candidates[ti]!;
      if (!Number.isInteger(face) || face <= previous || face >= count)
        return refuseRecoveryAdmission(`$input.candidates[${ti}]`, face,
          `An original face address greater than ${previous} and below ${count}.`,
          "Slab candidates must be increasing original face addresses",
          "Use unique source face addresses in increasing order.");
      previous = face;
      slots.set(face, ti);
      const triangle: [number, number, number] = source.triangles[face]!;
      const h: number[] = triangle.map(
        (i: number): number => source.heights[i]!,
      );
      if (Math.max(...h) <= input.beforeMm || Math.min(...h) >= input.afterMm)
        continue;
      parent[ti] = ti;
      if (
        new Set(triangle.map((i: number): number => source.canon[i]!))
          .size !== 3
      )
        invalid.add(ti);
      for (let k: number = 0; k < 3; k++) {
        const vertex: number = source.canon[triangle[k]!]!;
        if (h[k]! > input.beforeMm && h[k]! < input.afterMm) {
          const priorVertex: number | undefined = vertexOwner.get(vertex);
          if (priorVertex === undefined) vertexOwner.set(vertex, ti);
          else joinRecoverySlabComponents(parent, rank, ti, priorVertex);
        }
        if (
          Math.max(h[k]!, h[(k + 1) % 3]!) <= input.beforeMm ||
          Math.min(h[k]!, h[(k + 1) % 3]!) >= input.afterMm
        )
          continue;
        const a: number = source.canon[triangle[k]!]!,
          b: number = source.canon[triangle[(k + 1) % 3]!]!;
        const key: string = a < b ? `${a},${b}` : `${b},${a}`;
        const prior: IPreparePrior | undefined = edgeOwner.get(key);
        if (prior === undefined) edgeOwner.set(key, { triangle: ti, count: 1 });
        else {
          joinRecoverySlabComponents(parent, rank, ti, prior.triangle);
          prior.count++;
          if (prior.count > 2) invalid.add(ti);
        }
      }
    }
    const groups: Map<number, IAutoMovieRecoverySlabConnectivityGroup> =
      new Map();
    function roots(support: ReadonlySet<number>, path: string): IAutoMovieResult<Set<number>, IAutoMovieRecoveryError.IAdmission, null> {
      const result: Set<number> = new Set();
      for (const triangle of support) {
        if (!Number.isInteger(triangle) || triangle < 0 || triangle >= count)
          return refuseRecoveryAdmission(path, triangle, `A source face address in [0, ${count}).`,
            "Slab boundary support contains an invalid source face",
            "Reference a face from the registered source chart.");
        const slot: number | undefined = slots.get(triangle);
        if (slot !== undefined && parent[slot] !== -1) result.add(findRecoveryComponentRoot(parent, slot));
      }
      return { success: true, value: result };
    }
    function ensure(id: number): IAutoMovieRecoverySlabConnectivityGroup {
      if (!groups.has(id))
        groups.set(id, {
          before: [],
          after: [],
          supported: true,
          reason: null,
        });
      return groups.get(id)!;
    }
    let orphan: number = -1;
    for (const side of ["before", "after"] as const) {
      for (let i: number = 0; i < input[side].length; i++) {
        const observed: ReturnType<typeof roots> = roots(input[side][i]!, `$input.${side}[${i}]`);
        if (!observed.success) return observed;
        const found: Set<number> = observed.value;
        if (found.size === 1) ensure([...found][0]!)[side].push(i);
        else {
          const group: IAutoMovieRecoverySlabConnectivityGroup = ensure(
            orphan--,
          );
          group[side].push(i);
          group.supported = false;
          group.reason =
            "Boundary support has no unique clipped-slab component";
          for (const id of found) {
            const affected: IAutoMovieRecoverySlabConnectivityGroup =
              ensure(id);
            affected.supported = false;
            affected.reason =
              "A boundary touches multiple clipped-slab components";
          }
        }
      }
    }
    for (let i: number = 0; i < (input.probes?.length ?? 0); i++) {
      const observed: ReturnType<typeof roots> = roots(input.probes![i]!, `$input.probes[${i}]`);
      if (!observed.success) return observed;
      const found: Set<number> = observed.value;
      if (found.size === 1) {
        const group: IAutoMovieRecoverySlabConnectivityGroup = ensure(
          [...found][0]!,
        );
        (group.probes ??= []).push(i);
      } else {
        const affected: number[] = found.size ? [...found] : [orphan--];
        for (const id of affected) {
          const group: IAutoMovieRecoverySlabConnectivityGroup = ensure(id);
          (group.probes ??= []).push(i);
          group.supported = false;
          group.reason =
            "Observation probe has no unique clipped-slab component";
        }
      }
    }
    for (const [index, support] of input.defects.entries()) {
      const observed: ReturnType<typeof roots> = roots(support, `$input.defects[${index}]`);
      if (!observed.success) return observed;
      for (const id of observed.value) {
        const group: IAutoMovieRecoverySlabConnectivityGroup = ensure(id);
        group.supported = false;
        group.reason =
          "Open, isolated or unrepresented source contour in this slab component";
      }
    }
    for (const triangle of invalid) {
      const group: IAutoMovieRecoverySlabConnectivityGroup = ensure(
        findRecoveryComponentRoot(parent, triangle),
      );
      group.supported = false;
      group.reason =
        "Degenerate or nonmanifold source incidence in this slab component";
    }
    // A component born and lost inside this slab has no saved boundary loops.
    // Retain its omission instead of silently deleting it from the observation.
    for (let ti: number = 0; ti < capacity; ti++)
      if (parent[ti] !== -1) {
        const group: IAutoMovieRecoverySlabConnectivityGroup = ensure(
          findRecoveryComponentRoot(parent, ti),
        );
        if (group.before.length === 0 && group.after.length === 0) {
          group.supported = false;
          group.reason ??=
            "Active source component has no represented slab boundary";
        }
      }
    return { success: true, value: [...groups.values()] };
  }
  return { success: true, value: query };
}

interface IPrepareEdgeOwnerEntry {
  triangle: number;
  count: number;
}

interface IPreparePrior {
  triangle: number;
  count: number;
}
