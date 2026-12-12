import type { IAutoMovieViolationAppendRangeSink } from "@automovie/interface";

import { validateBufferLength } from "./validateBufferLength";

/**
 * Require four joint references and weights per vertex, each reference an
 * integer index into a palette of `jointCount` joints, each weight in `[0,1]`
 * and each vertex's four weights summing to one within `1e-6`.
 *
 * A skeleton skin and a part skin share this packing; each owner checks what
 * its joints name.
 *
 * Zero-valued influences still require valid joint references; a vertex whose
 * weights are short is diagnosed by length and left out of the sum check.
 */
export function validateSkinInfluences(
  influences: { boneIndices: number[]; weights: number[] },
  jointCount: number,
  vertexCount: number,
  path: string,
  collector: IAutoMovieViolationAppendRangeSink,
): void {
  const expected: number = vertexCount * 4;
  validateBufferLength(
    influences.boneIndices,
    expected,
    `${path}.boneIndices`,
    "boneIndices must contain four joint references per position vertex",
    collector,
  );
  validateBufferLength(
    influences.weights,
    expected,
    `${path}.weights`,
    "weights must contain four influence values per position vertex",
    collector,
  );

  for (let i: number = 0; i < influences.boneIndices.length; ++i) {
    const index: number = influences.boneIndices[i]!;
    const valid: boolean =
      Number.isInteger(index) && index >= 0 && index < jointCount;
    if (!valid)
      collector.push(
        "range",
        `${path}.boneIndices[${i}]`,
        `bone index must be an integer skin joint reference in [0, ${jointCount - 1}], but was ${index}`,
        index,
      );
  }

  for (let i: number = 0; i < influences.weights.length; ++i)
    collector.range(
      `${path}.weights[${i}]`,
      influences.weights[i]!,
      0,
      1,
      "weight",
    );

  for (let vertex: number = 0; vertex < vertexCount; ++vertex) {
    const offset: number = vertex * 4;
    const weights: number[] = influences.weights.slice(offset, offset + 4);
    if (weights.length === 4) {
      const sum: number = weights.reduce(
        (a: number, b: number): number => a + b,
        0,
      );
      if (Math.abs(sum - 1) > 1e-6)
        collector.push(
          "range",
          `${path}.weights[${offset}]`,
          `vertex ${vertex} skin weights must sum to 1, but summed to ${sum}`,
          weights,
        );
    }
  }
}
