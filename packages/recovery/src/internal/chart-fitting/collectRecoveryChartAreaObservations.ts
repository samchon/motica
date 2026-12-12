import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartAreaObservations,
  IAutoMovieRecoveryChartFit,
  IAutoMovieRecoveryChartPhysicalJet,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { createRecoveryChartPhysicalJet } from "./createRecoveryChartPhysicalJet";

/**
 * Integrate physical-area weighted positions from affine source triangles
 * over a bounded, nonoverlapping unit-chart partition.
 */
export function collectRecoveryChartAreaObservations(
  input: IAutoMovieRecoveryChartAreaObservations.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartAreaObservations.IResult, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryChartAreaObservations.IResult | null> {
  if (
    input.maxObservations < 49 ||
    input.parameters.length !== input.verticesMm.length
  )
    return refuseRecoveryAdmission("$input", { observations: input.parameters.length, vertices: input.verticesMm.length, maxObservations: input.maxObservations },
      "One chart parameter per source vertex and at least 49 observation slots.", "Aligned private observations and a positive quadrature budget are required",
      "Supply paired source positions and chart parameters with space for one quadrature batch.");
  if (
    input.physicalGradientLengthMm !== undefined &&
    input.physicalGradientLengthMm < 0
  )
    return refuseRecoveryAdmission("$input.physicalGradientLengthMm", input.physicalGradientLengthMm,
      "A nonnegative exchange length in millimetres.", "The physical-gradient exchange length must be nonnegative",
      "Use a positive derivative exchange length or omit the derivative objective.");
  for (const axis of ["u", "v"] as const) {
    const knots: readonly number[] = input[axis];
    if (
      knots.length < 2 ||
      knots[0] !== 0 ||
      knots.at(-1) !== 1 ||
      knots.some((x: number, i: number): boolean => i > 0 && x <= knots[i - 1]!)
    )
      return refuseRecoveryAdmission(`$input.${axis}`, knots,
        "Strictly increasing chart knots including zero and one.", "Increasing unit-chart tensor knots are required",
        "Order the original knot edges across the complete unit chart.");
  }
  const rectangles: readonly (readonly [number, number, number, number])[] =
    input.rectangles ??
    input.v
      .slice(0, -1)
      .flatMap((v: number, j: number): [number, number, number, number][] =>
        input.u
          .slice(0, -1)
          .map((u: number, i: number): [number, number, number, number] => [
            u,
            input.u[i + 1]!,
            v,
            input.v[j + 1]!,
          ]),
      );
  if (
    !rectangles.length ||
    rectangles.some(
      (r: readonly number[]): boolean =>
        r.length !== 4 ||
        0 > r[0]! ||
        r[0]! >= r[1]! ||
        r[1]! > 1 ||
        0 > r[2]! ||
        r[2]! >= r[3]! ||
        r[3]! > 1,
    )
  )
    return refuseRecoveryAdmission("$input.rectangles", rectangles,
      "Nonempty rectangles with positive widths inside the unit chart.", "Positive unit-chart rectangles are required",
      "Use positive ordered leaf bounds spanning the normalized chart.");
  const cuts: number[] = [
    ...new Set(
      rectangles.flatMap((r: readonly number[]): number[] => [r[0]!, r[1]!]),
    ),
  ].sort((a: number, b: number): number => a - b);
  if (cuts[0] !== 0 || cuts.at(-1) !== 1)
    return refuseRecoveryAdmission("$input.rectangles", { left: cuts[0], right: cuts.at(-1) },
      "A complete unit-square cover.", "Observation rectangles do not cover the unit square",
      "Supply a partition that reaches both chart edges.");
  for (let i: number = 1; i < cuts.length; i++) {
    const intervals: readonly (readonly [number, number, number, number])[] =
      rectangles
        .filter(
          (r: readonly number[]): boolean =>
            r[0]! <= cuts[i - 1]! && r[1]! >= cuts[i]!,
        )
        .sort(
          (a: readonly number[], b: readonly number[]): number => a[2]! - b[2]!,
        );
    let previous: number = 0;
    for (const r of intervals) {
      if (r[2] !== previous)
        return refuseRecoveryAdmission("$input.rectangles", { u: [cuts[i - 1], cuts[i]], prior: previous, current: r[2] },
          "Contiguous, disjoint intervals within each chart stripe.", "Observation rectangles overlap or leave an open gap",
          "Correct the adjacent leaf bounds at the reported stripe.");
      previous = r[3]!;
    }
    if (previous !== 1)
      return refuseRecoveryAdmission("$input.rectangles", { u: [cuts[i - 1], cuts[i]], last: previous },
        "Coverage through the top chart edge in every stripe.", "Observation rectangles leave an uncovered stripe",
        "Add the missing normalized chart coverage.");
  }
  type Vertex = {
    uv: [number, number];
    point: Readonly<AutoMovieVector3Tuple>;
  };
  const nodes: readonly number[] = [
    0.025446043828620757, 0.12923440720030277, 0.2970774243113014, 0.5,
    0.7029225756886985, 0.8707655927996972, 0.9745539561713792,
  ];
  const weights: readonly number[] = [
    0.06474248308443485, 0.1398526957446383, 0.19091502525255946,
    0.2089795918367347, 0.19091502525255946, 0.1398526957446383,
    0.06474248308443485,
  ];
  function area(
    a: Readonly<AutoMovieVector3Tuple>,
    b: Readonly<AutoMovieVector3Tuple>,
    c: Readonly<AutoMovieVector3Tuple>,
  ): number {
    const x: number[] = b.map(
      (value: number, k: number): number => value - a[k]!,
    ),
      y: number[] = c.map((value: number, k: number): number => value - a[k]!);
    return (
      Math.hypot(
        x[1]! * y[2]! - x[2]! * y[1]!,
        x[2]! * y[0]! - x[0]! * y[2]!,
        x[0]! * y[1]! - x[1]! * y[0]!,
      ) / 2
    );
  }
  function clip(
    polygon: Vertex[],
    axis: number,
    bound: number,
    greater: boolean,
  ): Vertex[] {
    const output: Vertex[] = [];
    for (let i: number = 0; i < polygon.length; i++) {
      const a: Vertex = polygon[i]!,
        b: Vertex = polygon[(i + 1) % polygon.length]!;
      const insideA: boolean = greater
        ? a.uv[axis]! >= bound
        : a.uv[axis]! <= bound,
        insideB: boolean = greater
          ? b.uv[axis]! >= bound
          : b.uv[axis]! <= bound;
      if (insideA) output.push(a);
      if (insideA !== insideB) {
        const t: number = (bound - a.uv[axis]!) / (b.uv[axis]! - a.uv[axis]!);
        const uv: [number, number] = [
          a.uv[0] + t * (b.uv[0] - a.uv[0]),
          a.uv[1] + t * (b.uv[1] - a.uv[1]),
        ];
        uv[axis] = bound;
        output.push({
          uv,
          point: [
            a.point[0]! + t * (b.point[0]! - a.point[0]!),
            a.point[1]! + t * (b.point[1]! - a.point[1]!),
            a.point[2]! + t * (b.point[2]! - a.point[2]!),
          ],
        });
      }
    }
    return output;
  }
  const observations: IAutoMovieRecoveryChartFit.IInput["observations"][number][] =
    [];
  let sourceAreaMm2: number = 0,
    integratedAreaMm2: number = 0,
    children: number = 0,
    maximumRelativeAreaDiscrepancy: number = 0;
  for (const [face, triangle] of input.triangles.entries()) {
    const source: Vertex[] = [];
    for (const [corner, id] of triangle.entries()) {
      if (!Number.isInteger(id) || id < 0 || id >= input.verticesMm.length)
        return retain(refuseRecoveryAdmission(`$input.triangles[${face}][${corner}]`, id,
          "An original source vertex address.", "Private source triangle address is invalid",
          "Use a triangle addressed into the supplied chart vertices."));
      const uv: readonly number[] = input.parameters[id]!,
        point: Readonly<AutoMovieVector3Tuple> = input.verticesMm[id]!;
      if (uv.length !== 2 || uv.some((x: number): boolean => x < 0 || x > 1))
        return retain(refuseRecoveryAdmission(`$input.parameters[${id}]`, uv,
          "One coordinate pair inside the unit chart.", "Unit-chart source observations are required",
          "Use the source vertex's registered normalized UV pair."));
      source.push({ uv: [uv[0]!, uv[1]!], point });
    }
    const determinant: number =
      (source[1]!.uv[0] - source[0]!.uv[0]) *
        (source[2]!.uv[1] - source[0]!.uv[1]) -
      (source[1]!.uv[1] - source[0]!.uv[1]) *
        (source[2]!.uv[0] - source[0]!.uv[0]);
    const sourceArea: number = area(
      source[0]!.point,
      source[1]!.point,
      source[2]!.point,
    );
    if (determinant <= 0 || sourceArea <= 0)
      return retain(refuseRecoveryAdmission(`$input.triangles[${face}]`, { determinant, areaMm2: sourceArea },
        "Positive UV orientation and physical area.", "Positive private UV and physical source triangles are required for area fitting",
        "Correct the source winding or remove the degenerate triangle."));
    sourceAreaMm2 += sourceArea;
    let retainedArea: number = 0,
      retainedChildren: number = 0;
    const minimum: number[] = [0, 1].map((k: number): number =>
      Math.min(...source.map((p: Vertex): number => p.uv[k]!)),
    ),
      maximum: number[] = [0, 1].map((k: number): number =>
        Math.max(...source.map((p: Vertex): number => p.uv[k]!)),
      );
    for (let patch: number = 0; patch < rectangles.length; patch++) {
      const [u0, u1, v0, v1]: readonly [number, number, number, number] =
        rectangles[patch]!;
      if (
        maximum[0]! <= u0 ||
        minimum[0]! >= u1 ||
        maximum[1]! <= v0 ||
        minimum[1]! >= v1
      )
        continue;
      const jet: ReturnType<typeof createRecoveryChartPhysicalJet> | undefined = input.physicalGradientLengthMm
          ? createRecoveryChartPhysicalJet({
              pointsMm: [source[0]!.point, source[1]!.point, source[2]!.point],
              parameters: [source[0]!.uv, source[1]!.uv, source[2]!.uv],
              bounds: [u0, u1, v0, v1],
              lengthMm: input.physicalGradientLengthMm,
            })
          : undefined;
      if (jet?.success === false)
        return retain({
          ...jet,
          errors: jet.errors.map((finding): IAutoMovieRecoveryError.IAdmission => ({
            ...finding,
            path: finding.path === "$input.lengthMm"
              ? "$input.physicalGradientLengthMm"
              : `$input.triangles[${face}]`,
            value: { patch, measured: finding.value },
          })),
        });
      const physicalJet: IAutoMovieRecoveryChartPhysicalJet.IResult | undefined = jet?.value;
      let polygon: Vertex[] = clip(source, 0, u0, true);
      polygon = clip(polygon, 0, u1, false);
      polygon = clip(polygon, 1, v0, true);
      polygon = clip(polygon, 1, v1, false);
      for (let k: number = 1; k + 1 < polygon.length; k++) {
        const a: Vertex = polygon[0]!,
          b: Vertex = polygon[k]!,
          c: Vertex = polygon[k + 1]!;
        const childArea: number = area(a.point, b.point, c.point);
        if (childArea === 0) continue;
        if (childArea <= 0)
          return retain(refuseRecoveryAdmission(
            `$input.triangles[${face}]`, { areaMm2: childArea, patch },
            "A representable positive clipped source area.",
            "Clipped observation area is not representable",
            "Use source triangle coordinates and a partition that retain physical area.",
          ));
        if (observations.length + 49 > input.maxObservations)
          return retain(refuseRecoveryAdmission("$input.maxObservations", { required: observations.length + 49, limit: input.maxObservations, face, patch },
            "Capacity for the next complete quadrature batch.", "Private chart area-observation budget exhausted before fitting",
            "Increase the observation budget or use a smaller admitted chart partition."),
          Math.max(maximumRelativeAreaDiscrepancy, Math.abs(retainedArea - sourceArea) / sourceArea));
        const previousRows: number = observations.length;
        for (let r: number = 0; r < 7; r++)
          for (let s: number = 0; s < 7; s++) {
            const x: number = nodes[r]!,
              y: number = nodes[s]!,
              beta: number = x * (1 - y),
              gamma: number = x * y;
            const uv: number[] = [0, 1].map(
              (axis: number): number =>
                a.uv[axis]! +
                beta * (b.uv[axis]! - a.uv[axis]!) +
                gamma * (c.uv[axis]! - a.uv[axis]!),
            );
            const pointMm: Readonly<AutoMovieVector3Tuple> = [
              a.point[0]! +
                beta * (b.point[0]! - a.point[0]!) +
                gamma * (c.point[0]! - a.point[0]!),
              a.point[1]! +
                beta * (b.point[1]! - a.point[1]!) +
                gamma * (c.point[1]! - a.point[1]!),
              a.point[2]! +
                beta * (b.point[2]! - a.point[2]!) +
                gamma * (c.point[2]! - a.point[2]!),
            ];
            const weight: number =
              2 * childArea * x * weights[r]! * weights[s]!;
            if (weight <= 0) {
              observations.length = previousRows;
              return retain(refuseRecoveryAdmission(
                `$input.triangles[${face}]`, { patch, areaMm2: childArea, weight },
                "Positive representable weights over one complete clipped quadrature batch.",
                "A positive source-area quadrature weight is not representable",
                "Use a physical scale and partition that preserve quadrature weights.",
              ));
            }
            observations.push({
              patch,
              u: (uv[0]! - u0) / (u1 - u0),
              v: (uv[1]! - v0) / (v1 - v0),
              pointMm,
              weight,
              physicalJet,
            });
          }
        children++;
        retainedChildren++;
        integratedAreaMm2 += childArea;
        retainedArea += childArea;
      }
    }
    if (!retainedChildren)
      return retain(refuseRecoveryAdmission(`$input.triangles[${face}]`, { areaMm2: sourceArea, integratedMm2: retainedArea },
        "A positive source triangle retaining interior quadrature coverage.", "A positive source triangle lost all representable interior observations",
        "Use a better scaled chart partition for this source triangle."), 1);
    maximumRelativeAreaDiscrepancy = Math.max(
      maximumRelativeAreaDiscrepancy,
      Math.abs(retainedArea - sourceArea) / sourceArea,
    );
  }
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    !observations.length ||
    sourceAreaMm2 === Infinity ||
    integratedAreaMm2 === Infinity
  )
    return refuseRecoveryAdmission("$input.triangles", { sourceAreaMm2, integratedAreaMm2 },
      "Positive representable source and integrated area.", "Positive source-area coverage is required",
      "Use a registered source chart whose physical areas fit the numerical range.");
  return { success: true, value: measured(maximumRelativeAreaDiscrepancy) };

  function measured(discrepancy: number): IAutoMovieRecoveryChartAreaObservations.IResult {
    return { observations, sourceAreaMm2, integratedAreaMm2, children, maximumRelativeAreaDiscrepancy: discrepancy };
  }
  function retain(refusal: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission>, discrepancy: number = maximumRelativeAreaDiscrepancy): IAutoMovieResult.IFailure<IAutoMovieRecoveryChartAreaObservations.IResult | null, IAutoMovieRecoveryError.IAdmission> {
    return { ...refusal, value: observations.length === 0 ? null : measured(discrepancy) };
  }
}
