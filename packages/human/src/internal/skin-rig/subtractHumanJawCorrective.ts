import type { IHumanJawTargetShape } from "./IHumanJawTargetShape";

/**
 * Remove the opening driven by a channel's jaw turn from its skin target.
 *
 * Merge the two ascending supports. A vertex that only the driven target
 * moves needs the opposite delta, even when its position stays fixed and
 * only its incident triangles change the normal.
 */
export function subtractHumanJawCorrective(
  target: IHumanJawTargetShape,
  opening: IHumanJawTargetShape,
  weight: number,
): IHumanJawTargetShape {
  const indices: number[] = [];
  const positions: number[] = [];
  const normals: number[] = [];
  let a: number = 0;
  let b: number = 0;
  while (a < target.indices.length || b < opening.indices.length) {
    const v: number = Math.min(
      target.indices[a] ?? Infinity,
      opening.indices[b] ?? Infinity,
    );
    const own: boolean = target.indices[a] === v;
    const driven: boolean = opening.indices[b] === v;
    indices.push(v);
    for (let k: number = 0; k < 3; ++k) {
      positions.push(
        (own ? target.positions[3 * a + k]! : 0) -
          (driven ? weight * opening.positions[3 * b + k]! : 0),
      );
      normals.push(
        (own ? target.normals[3 * a + k]! : 0) -
          (driven ? weight * opening.normals[3 * b + k]! : 0),
      );
    }
    if (own) ++a;
    if (driven) ++b;
  }
  return { indices, positions, normals };
}
