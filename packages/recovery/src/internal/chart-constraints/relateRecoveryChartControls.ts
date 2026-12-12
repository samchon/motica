import type {
  IAutoMovieRecoveryChartControlRelations,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Flattens acyclic affine relations over original control IDs.
 *
 * Fixed coordinates and constants use millimetres. Signed terms combine by ID
 * and exact zeros vanish. A refusal identifies the original control or policy.
 */
export function relateRecoveryChartControls(
  input: IAutoMovieRecoveryChartControlRelations.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartControlRelations.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path,
      value,
      "An acyclic and representable affine coefficient registry within its declared work bounds.",
      reason,
      "Correct the named control ownership or supply a sufficient representable affine budget.",
    );
  }
  if (
    input.controls < 0 ||
    input.controls > 0xffffffff ||
    input.maxTerms < 1 ||
    input.maxDepth < 0
  )
    return refuse(
      "$input",
      { controls: input.controls, maxTerms: input.maxTerms, maxDepth: input.maxDepth },
      "A representable control count and sparse/depth budgets are required",
    );
  const fixed: Map<number, readonly [number, number, number]> = new Map();
  const relations: Map<
    number,
    readonly IRecoveryChartControlRelationsEntryItem[]
  > = new Map();
  for (const [index, entry] of input.fixed.entries()) {
    if (entry.id < 0 || entry.id >= input.controls || fixed.has(entry.id))
      return refuse(`$input.fixed[${index}].id`, entry.id, "Fixed controls require unique valid IDs");
    fixed.set(entry.id, entry.pointMm);
  }
  for (const [index, entry] of input.relations.entries()) {
    if (
      entry.id < 0 ||
      entry.id >= input.controls ||
      fixed.has(entry.id) ||
      relations.has(entry.id)
    )
      return refuse(
        `$input.relations[${index}].id`,
        entry.id,
        "A control may have one fixed owner or one valid affine relation",
      );
    for (const [at, term] of entry.terms.entries())
      if (term.id < 0 || term.id >= input.controls)
        return refuse(`$input.relations[${index}].terms[${at}].id`, term.id, "Affine terms require valid original control IDs");
    relations.set(entry.id, entry.terms);
  }
  function relationPath(id: number): string {
    const index: number = input.relations.findIndex((entry) => entry.id === id);
    return `$input.relations[${index}]`;
  }
  const independent: number[] = [],
    flattened: Map<number, number>[] = new Array(input.controls);
  const states: Uint8Array = new Uint8Array(input.controls),
    depths: Float64Array = new Float64Array(input.controls);
  for (let id: number = 0; id < input.controls; id++)
    if (!relations.has(id)) {
      flattened[id] = new Map([[id, 1]]);
      states[id] = 2;
      if (!fixed.has(id)) independent.push(id);
    }
  let maximumDepth: number = 0;
  for (const id of relations.keys()) {
    if (states[id] === 2) continue;
    if (input.maxDepth === 0)
      return refuse("$input.maxDepth", { control: id, limit: input.maxDepth }, "An affine relation exceeds maxDepth");
    const stack: IRecoveryChartControlRelationsStackItem[] = [{ id, next: 0 }];
    states[id] = 1;
    while (stack.length) {
      const frame: IRecoveryChartControlRelationsFrame = stack.at(-1)!;
      const terms: readonly IRecoveryChartControlRelationsTerm[] =
        relations.get(frame.id)!;
      if (frame.next < terms.length) {
        const at: number = frame.next++;
        const target: number = terms[at]!.id;
        if (states[target] === 1)
          return refuse(
            `${relationPath(frame.id)}.terms[${at}].id`,
            target,
            "Affine control relations contain a dependency cycle",
          );
        if (states[target] === 0) {
          if (stack.length >= input.maxDepth)
            return refuse("$input.maxDepth", { control: target, limit: input.maxDepth }, "Affine dependency traversal exceeds maxDepth");
          states[target] = 1;
          stack.push({ id: target, next: 0 });
        }
        continue;
      }
      const result: Map<number, number> = new Map();
      let depth: number = 1;
      for (const term of terms) {
        depth = Math.max(depth, depths[term.id]! + 1);
        if (depth > input.maxDepth)
          return refuse("$input.maxDepth", { control: frame.id, depth, limit: input.maxDepth }, "An affine expression exceeds maxDepth");
        for (const [source, weight] of flattened[term.id]!) {
          const product: number = term.weight * weight,
            combined: number = (result.get(source) ?? 0) + product;
          // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
          if (
            [product, combined].some(
              (value: number): boolean => Math.abs(value) === Infinity,
            )
          )
            return refuse(relationPath(frame.id), { source, product, combined }, "Affine coefficient composition overflowed");
          if (combined === 0) result.delete(source);
          else result.set(source, combined);
          if (result.size > input.maxTerms)
            return refuse("$input.maxTerms", { control: frame.id, terms: result.size, limit: input.maxTerms }, "Affine provenance composition exceeds maxTerms");
        }
      }
      flattened[frame.id] = result;
      depths[frame.id] = depth;
      maximumDepth = Math.max(maximumDepth, depth);
      states[frame.id] = 2;
      stack.pop();
    }
  }
  const expressions: IAutoMovieRecoveryChartControlRelations.IResult["expressions"] =
    [];
  let maximumTerms: number = 0,
    minimumWeight: number = Infinity,
    maximumWeightSumError: number = 0;
  for (let id: number = 0; id < input.controls; id++) {
    const sources: [number, number][] = [...flattened[id]!.entries()].sort(
      (a: [number, number], b: [number, number]): number => a[0] - b[0],
    );
    const constant: [number, number, number] = [0, 0, 0],
      terms: IRecoveryChartControlRelationsTermsTerm[] = [];
    let weightSum: number = 0;
    if (!sources.length) minimumWeight = Math.min(minimumWeight, 0);
    for (const [source, weight] of sources) {
      minimumWeight = Math.min(minimumWeight, weight);
      weightSum += weight;
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (Math.abs(weightSum) === Infinity)
        return refuse(relationPath(id), { source, weightSum }, "An affine source-weight sum overflowed");
      const point: readonly [number, number, number] | undefined =
        fixed.get(source);
      if (point)
        for (let axis: number = 0; axis < 3; axis++) {
          const product: number = weight * point[axis]!,
            sum: number = constant[axis]! + product;
          // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
          if (
            [product, sum].some(
              (value: number): boolean => Math.abs(value) === Infinity,
            )
          )
            return refuse(relationPath(id), { source, axis, product, sum }, "A folded affine position overflowed");
          constant[axis] = sum;
        }
      else terms.push({ id: source, weight });
    }
    if (terms.length > input.maxTerms)
      return refuse("$input.maxTerms", { control: id, terms: terms.length, limit: input.maxTerms }, "An independent affine expression exceeds maxTerms");
    maximumWeightSumError = Math.max(
      maximumWeightSumError,
      Math.abs(weightSum - 1),
    );
    maximumTerms = Math.max(maximumTerms, terms.length);
    expressions.push({ constant, terms });
  }
  return {
    success: true,
    value: {
      independent,
      expressions,
      maximumTerms,
      maximumDepth,
      minimumWeight: minimumWeight === Infinity ? 0 : minimumWeight,
      maximumWeightSumError,
    },
  };
}

interface IRecoveryChartControlRelationsEntryItem {
  id: number;
  weight: number;
}

interface IRecoveryChartControlRelationsStackItem {
  id: number;
  next: number;
}

interface IRecoveryChartControlRelationsFrame {
  id: number;
  next: number;
}

interface IRecoveryChartControlRelationsTerm {
  id: number;
  weight: number;
}

interface IRecoveryChartControlRelationsTermsTerm {
  id: number;
  weight: number;
}
