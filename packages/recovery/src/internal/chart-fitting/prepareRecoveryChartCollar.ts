import type {
  IAutoMovieRecoveryChartCollar,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Partition the unit UV square into a rectangular boundary collar and local
 * leaves.
 */
export function prepareRecoveryChartCollar(
  input: IAutoMovieRecoveryChartCollar.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartCollar.IResult, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryChartCollar.IResult | null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "An ordered boundary collar and splits that retain coverage within the declared leaf limit.",
      reason,
      "Correct the named collar controls or increase the allowed number of leaves.",
    );
  }
  if (input.knots.length !== 4)
    return refuse(
      "$input.knots", input.knots.length,
      "Four side knot arrays and a positive safe leaf budget are required",
    );
  if (input.maxLeaves < 1)
    return refuse(
      "$input.maxLeaves", input.maxLeaves,
      "Four side knot arrays and a positive safe leaf budget are required",
    );
  for (let side: number = 0; side < 4; side++) {
    const knots: readonly number[] = input.knots[side]!;
    if (knots.length < 2 || knots[0] !== 0 || knots.at(-1) !== 1)
      return refuse(`$input.knots[${side}]`, knots, "Every collar side needs both unit-interval endpoints");
    for (let i: number = 0; i < knots.length; i++)
      if (i > 0 && knots[i]! <= knots[i - 1]!)
        return refuse(`$input.knots[${side}][${i}]`, knots[i], "Collar side knots must be strictly increasing");
  }
  // Selecting existing knots or exact quarter phases avoids half-gap rounding.
  const uL: number = Math.min(0.25, input.knots[0][1]!, input.knots[2][1]!);
  const uR: number = Math.max(
    0.75,
    input.knots[0].at(-2)!,
    input.knots[2].at(-2)!,
  );
  const vD: number = Math.min(0.25, input.knots[1][1]!, input.knots[3][1]!);
  const vU: number = Math.max(
    0.75,
    input.knots[1].at(-2)!,
    input.knots[3].at(-2)!,
  );
  if (uL <= 0 || uL >= uR || uR >= 1 || vD <= 0 || vD >= vU || vU >= 1)
    return refuse("$input.knots", { uL, uR, vD, vU }, "The boundary collar has no representable positive frame");
  const cuts: number[][] = [];
  let initialLeaves: number = 5;
  for (let side: number = 0; side < 4; side++) {
    const lower: number = side % 2 === 0 ? uL : vD,
      upper: number = side % 2 === 0 ? uR : vU;
    const values: number[] = [lower];
    for (const value of input.knots[side]!)
      if (value > lower && value < upper) values.push(value);
    values.push(upper);
    cuts.push(values);
    initialLeaves += values.length - 1;
    if (initialLeaves > input.maxLeaves)
      return refuse(
        "$input.maxLeaves",
        { minimum: initialLeaves, limit: input.maxLeaves },
        "Boundary collar exceeds maxLeaves before leaf allocation",
      );
  }
  const leaves: Map<
    string,
    IAutoMovieRecoveryChartCollar.IResult["leaves"][number]
  > = new Map();
  const roots: IRecoveryChartCollarRoot[] = [
    { id: "corner.bottom-left", bounds: [0, uL, 0, vD] },
    { id: "corner.bottom-right", bounds: [uR, 1, 0, vD] },
    { id: "corner.top-left", bounds: [0, uL, vU, 1] },
    { id: "corner.top-right", bounds: [uR, 1, vU, 1] },
    { id: "center", bounds: [uL, uR, vD, vU] },
  ];
  for (let side: number = 0; side < 4; side++)
    for (let i: number = 0; i + 1 < cuts[side]!.length; i++) {
      const a: number = cuts[side]![i]!,
        b: number = cuts[side]![i + 1]!;
      const bounds: [number, number, number, number] =
        side === 0
          ? [a, b, 0, vD]
          : side === 1
            ? [uR, 1, a, b]
            : side === 2
              ? [a, b, vU, 1]
              : [0, uL, a, b];
      roots.push({
        id: `${["bottom", "right", "top", "left"][side]}.${i}`,
        bounds,
      });
    }
  for (const root of roots) {
    if (
      root.bounds[0] >= root.bounds[1] ||
      root.bounds[2] >= root.bounds[3] ||
      leaves.has(root.id)
    )
      throw new Error(
        "The initial collar has overlapping identities or a nonpositive leaf",
      );
    leaves.set(root.id, {
      id: root.id,
      root: root.id,
      level: 0,
      bounds: root.bounds,
    });
  }
  if (leaves.size !== initialLeaves)
    throw new Error("The initial collar lost a required covering leaf");
  function current(): IAutoMovieRecoveryChartCollar.IResult {
    return {
      frame: { uL, uR, vD, vU },
      leaves: [...leaves.values()],
      initialLeaves,
      diagnostics: [
        "Parameter rectangles preserve the unit domain; physical conditioning, boundary authorities and interface conformity are consumer responsibilities.",
      ],
    };
  }
  for (const [index, split] of (input.splits ?? []).entries()) {
    if (!split || (split.axis !== 0 && split.axis !== 1))
      return { ...refuse(`$input.splits[${index}]`, split, "A collar split needs a retained leaf, an axis and a global parameter"), value: current() };
    const parent:
      | IAutoMovieRecoveryChartCollar.IResult["leaves"][number]
      | undefined = leaves.get(split.leaf);
    if (!parent)
      return { ...refuse(`$input.splits[${index}].leaf`, split.leaf, "A collar split addresses a missing or already split leaf"), value: current() };
    const lowerSlot: number = 2 * split.axis,
      upperSlot: number = lowerSlot + 1;
    if (
      split.parameter <= parent.bounds[lowerSlot]! ||
      split.parameter >= parent.bounds[upperSlot]!
    )
      return { ...refuse(`$input.splits[${index}].parameter`, split.parameter, "A collar split must be representably inside its retained leaf"), value: current() };
    if (leaves.size >= input.maxLeaves)
      return { ...refuse("$input.maxLeaves", { minimum: leaves.size + 1, limit: input.maxLeaves, split }, "A collar split exceeds maxLeaves"), value: current() };
    const lower: [number, number, number, number] = [...parent.bounds],
      upper: [number, number, number, number] = [...parent.bounds];
    lower[upperSlot] = split.parameter;
    upper[lowerSlot] = split.parameter;
    leaves.delete(parent.id);
    leaves.set(`${parent.id}.0`, {
      id: `${parent.id}.0`,
      root: parent.root,
      level: parent.level + 1,
      bounds: lower,
    });
    leaves.set(`${parent.id}.1`, {
      id: `${parent.id}.1`,
      root: parent.root,
      level: parent.level + 1,
      bounds: upper,
    });
  }
  return { success: true, value: current() };
}

interface IRecoveryChartCollarRoot {
  id: string;
  bounds: [number, number, number, number];
}
