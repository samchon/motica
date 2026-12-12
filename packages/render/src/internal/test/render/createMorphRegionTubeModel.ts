import type {
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieModel,
} from "@automovie/interface";

import { createSkinnedTubeModel } from "./createSkinnedTubeModel";

/**
 * Create the dual quaternion {@link createSkinnedTubeModel} with two morph
 * targets on disjoint rings, both driven by spine flexion: `lower`, sparse,
 * widens ring 3 by 10% and lifts it 0.01 m, full at 60 degrees; `upper`,
 * dense, widens ring 13 by 3%, full at 90 degrees. Ring `r` holds vertices
 * `16 r` to `16 r + 15`.
 */
export function createMorphRegionTubeModel(): IAutoMovieModel {
  const model: IAutoMovieModel = createSkinnedTubeModel("dual-quaternion");
  const geometry = model.parts[0]!.geometry;
  if (geometry.type !== "mesh") throw new Error("tube part is a mesh");
  const mesh: IAutoMovieMesh = geometry.mesh;
  const ring = (r: number): number[] =>
    Array.from({ length: 16 }, (_: unknown, s: number): number => 16 * r + s);
  const driver = (degrees: number): IAutoMovieMeshMorphTarget["driver"] => ({
    bone: "spine",
    axis: "flexion",
    curve: {
      points: [
        { source: 0, output: 0 },
        { source: degrees, output: 1 },
      ],
    },
  });
  const upper: number[] = Array<number>(mesh.positions.length).fill(0);
  for (const v of ring(13)) {
    upper[3 * v] = 0.03 * mesh.positions[3 * v]!;
    upper[3 * v + 2] = 0.03 * mesh.positions[3 * v + 2]!;
  }
  mesh.targets = [
    {
      name: "lower",
      indices: ring(3),
      positions: ring(3).flatMap((v: number): number[] => [
        0.1 * mesh.positions[3 * v]!,
        0.01,
        0.1 * mesh.positions[3 * v + 2]!,
      ]),
      normals: null,
      driver: driver(60),
    },
    { name: "upper", positions: upper, normals: null, driver: driver(90) },
  ];
  return model;
}
