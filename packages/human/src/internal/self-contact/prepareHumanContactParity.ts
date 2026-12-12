import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMesh,
} from "@automovie/interface";

import type { HumanContactPieceVisitor } from "./HumanContactPieceVisitor";

/**
 * Compare the GPU pieces of one pose with their source positions in metres.
 *
 * The reader visits each piece synchronously, borrowing its packed positions
 * and its optional piece-to-source indices for the duration of that call.
 * The draw and measurement agree to within one micrometre only when all
 * referenced vertices were read and every comparison was finite.
 */
export function prepareHumanContactParity(
  prepared: Pick<IAutoMovieHumanPreparedSkin, "bodyMesh" | "mouthMeshes">,
): (
  key: string,
  positionsOf: (part: string) => ArrayLike<number>,
  read: (visit: HumanContactPieceVisitor) => void,
) => IAutoMovieInspectionDiagnostics.IFinding {
  // Split pieces duplicate seam vertices and omit unreferenced positions.
  // Count source indices so duplicates cannot hide an unmeasured triangle.
  const parts: Map<string, [referenced: Uint8Array, visited: Uint8Array]> =
    new Map();
  let required: number = 0;
  function include(name: string, mesh: IAutoMovieMesh): void {
    const referenced: Uint8Array = new Uint8Array(mesh.positions.length / 3);
    const indices: readonly number[] | null = mesh.indices;
    if (indices === null) {
      referenced.fill(1);
      required += referenced.length;
    } else
      for (const vertex of indices) {
        if (referenced[vertex] === 1) continue;
        referenced[vertex] = 1;
        ++required;
      }
    parts.set(name, [referenced, new Uint8Array(referenced.length)]);
  }
  include("body", prepared.bodyMesh);
  for (const part of prepared.mouthMeshes) include(part.name, part.mesh);
  return (
    key: string,
    positionsOf: (part: string) => ArrayLike<number>,
    read: (visit: HumanContactPieceVisitor) => void,
  ): IAutoMovieInspectionDiagnostics.IFinding => {
    let worst: number = 0;
    let count: number = 0;
    let location: string = "body";
    let compared: number = 0;
    let distinct: number = 0;
    for (const [, visited] of parts.values()) visited.fill(0);
    read(
      (
        part: string,
        sources: Int32Array | undefined,
        positions: Float32Array,
      ): void => {
        const coverage: [Uint8Array, Uint8Array] | undefined = parts.get(part);
        if (coverage === undefined)
          throw new Error(`Unknown skinned contact part "${part}".`);
        const [referenced, visited]: [Uint8Array, Uint8Array] = coverage;
        const expected: ArrayLike<number> = positionsOf(part);
        for (let i: number = 0; i < positions.length; i += 3) {
          const vertex: number = sources === undefined ? i / 3 : sources[i / 3]!;
          ++count;
          if (referenced[vertex] === undefined) continue;
          const error: number = Math.hypot(
            expected[3 * vertex]! - positions[i]!,
            expected[3 * vertex + 1]! - positions[i + 1]!,
            expected[3 * vertex + 2]! - positions[i + 2]!,
          );
          // A GPU sample counts only when its distance fits a numeric
          // measurement in the inspection record.
          if (error <= Number.MAX_VALUE) {
            ++compared;
            if (referenced[vertex] === 1 && visited[vertex] === 0) {
              visited[vertex] = 1;
              ++distinct;
            }
          }
          if (error > worst) {
            worst = error;
            location = `${part}[${vertex}]`;
          }
        }
      },
    );
    const complete: boolean =
      required > 0 && distinct === required && count === compared;
    const aligned: boolean = complete && worst <= 1e-6;
    return {
      check: "human.self-contact.gpu",
      key,
      code: !complete ? "incomplete" : aligned ? "aligned" : "mismatch",
      paths: [],
      category: aligned ? "warning" : "error",
      confidence: "confirmed",
      message: complete
        ? `Largest GPU position error at ${location}`
        : `GPU comparison covered ${distinct} of ${required} skinned vertices and ${compared} of ${count} drawn vertices`,
      witness: {
        measurements: [
          ...(complete
            ? [
                {
                  name: "maximum error",
                  value: worst,
                  limit: 1e-6,
                  unit: "m",
                },
              ]
            : []),
          { name: "compared vertices", value: compared, unit: "vertices" },
          { name: "drawn vertices", value: count, unit: "vertices" },
          { name: "distinct skinned vertices", value: distinct, unit: "vertices" },
          { name: "required skinned vertices", value: required, unit: "vertices" },
        ],
      },
    };
  };
}
