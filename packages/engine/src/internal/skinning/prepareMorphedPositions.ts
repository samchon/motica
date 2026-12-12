import type {
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";

/**
 * Prepare a morph evaluator that returns `p + sum(w_t * positions_t)` as a new
 * array, reading each target's dense or sparse form.
 */
export function prepareMorphedPositions(
  mesh: IAutoMovieMesh,
): (
  morphWeights: readonly (number | undefined)[] | undefined,
) => readonly number[] {
  return (
    morphWeights: readonly (number | undefined)[] | undefined,
  ): readonly number[] => {
    const positions: number[] = [...mesh.positions];
    if (morphWeights === undefined) return positions;
    (mesh.targets ?? []).forEach(
      (target: IAutoMovieMeshMorphTarget, at: number): void => {
        const weight: number = morphWeights[at] ?? 0;
        if (weight === 0) return;
        const indices: readonly number[] | null = target.indices ?? null;
        if (indices === null) {
          for (let i: number = 0; i < positions.length; ++i)
            positions[i] = positions[i]! + weight * target.positions[i]!;
          return;
        }
        for (let k: number = 0; k < indices.length; ++k) {
          const v: number = 3 * indices[k]!;
          positions[v] = positions[v]! + weight * target.positions[3 * k]!;
          positions[v + 1] =
            positions[v + 1]! + weight * target.positions[3 * k + 1]!;
          positions[v + 2] =
            positions[v + 2]! + weight * target.positions[3 * k + 2]!;
        }
      },
    );
    return positions;
  };
}
