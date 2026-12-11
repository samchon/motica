import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyRoots,
  IAutoMovieHumanLoftMesh,
  IAutoMovieHumanSurfaceAppendage,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyStripControls } from "../../body-anatomy/body-strip/humanBodyStripControls";
import { humanBodyStripPoint } from "../../body-anatomy/body-strip/humanBodyStripPoint";
import { humanLoftMeshBand } from "../../loft-sampling/loft-mesh/humanLoftMeshBand";
import { humanLoftMeshGroup } from "../../loft-sampling/loft-mesh/humanLoftMeshGroup";
import { humanLoftMeshVertices } from "../../loft-sampling/loft-mesh/humanLoftMeshVertices";
import { humanBodyRootsNormal } from "./humanBodyRootsNormal";
import { humanBodyRootsOriented } from "./humanBodyRootsOriented";
import { humanBodyRootsPhaseSeam } from "./humanBodyRootsPhaseSeam";
import { humanBodyRootsPolygonArea } from "./humanBodyRootsPolygonArea";
import { humanBodyRootsPoint } from "./humanBodyRootsPoint";
import { humanBodyRootsPolygon } from "./humanBodyRootsPolygon";
import { humanBodyRootsSeam } from "./humanBodyRootsSeam";
import { humanBodyRootsWrap } from "./humanBodyRootsWrap";

/**
 * Join an appendage to its base: the strip from the appendage's end ring
 * to the root loop, and the zipper from the loop to the base's hole.
 *
 * @param mesh Mesh buffers to grow.
 * @param coordinates Loft coordinates to grow, `[chain, station, phase]`
 *   per new vertex.
 * @param base Base chain.
 * @param baseIndex Index of the base chain in the calibration.
 * @param appendage Appendage chain.
 * @param root Root description.
 * @param ring The appendage's end ring vertices, in phase order.
 * @param phases Phase of each end ring vertex.
 * @param hole The base's hole edge, a closed vertex loop of grid vertices.
 * @param holeCharts Chart point `[s, t]` of each hole vertex.
 * @param group Optional mesh group to start when the strip is admitted.
 */
export function humanBodyRootsJoin(
  mesh: IAutoMovieHumanLoftMesh.IContext,
  coordinates: number[],
  base: IAutoMovieLoftChain,
  baseIndex: number,
  appendage: IAutoMovieLoftChain,
  root: IAutoMovieHumanSurfaceAppendage,
  ring: readonly number[],
  phases: readonly number[],
  hole: readonly number[],
  holeCharts: IAutoMovieHumanBodyRoots.JoinHoleCharts,
  group?: string,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  // The loop's turning sense in the (phase, station) plane: the outward
  // normal is its tangent turned clockwise for a counter-clockwise loop.
  // A loop winding round the cap pole has its hole toward the pole, so
  // its outward side runs away from the pole's end.
  // Rings of the strip between its edges, plus one.
  const STEPS: number = 8;
  const winding: number = root.winding ?? 0;
  const sense: number =
    winding !== 0
      ? winding * (base.pole?.end === "bottom" ? -1 : 1)
      : humanBodyRootsPolygonArea(
            humanBodyRootsPolygon(root.root, 64).map(
              (p: [number, number]): [number, number] => [p[1], p[0]],
            ),
          ) >= 0
        ? 1
        : -1;

  // Columns: the strip's control rows at each end ring vertex's phase,
  // and the loop's chart point there.
  const warnings: IAutoMovieGeometryError[] = [];
  const columns: AutoMovieVector3Tuple[][] = [];
  for (const u of phases) {
    const column: ReturnType<typeof humanBodyStripControls> = humanBodyStripControls(base, appendage, root, u, sense);
    if (column.warnings !== undefined) warnings.push(...column.warnings);
    if (!column.success) return { ...column, warnings };
    columns.push(column.value);
  }
  const charts: [number, number][] = phases.map(
    (u: number): [number, number] => {
      const p: [number, number, number, number] = humanBodyRootsPoint(
        root.root,
        u,
        winding,
      );
      return [p[0], p[1]];
    },
  );
  const normal: ReturnType<typeof humanBodyRootsNormal> = humanBodyRootsNormal(base, charts[0]![0], charts[0]![1]);
  if (normal.warnings !== undefined) warnings.push(...normal.warnings);
  if (!normal.success) return { ...normal, warnings };
  const reference: AutoMovieVector3Tuple = normal.value;
  if (group !== undefined) humanLoftMeshGroup(mesh, group);

  // Rings of the strip from the appendage (w = 0, its own end ring) to
  // the base (w = 1).
  const rings: number[][] = [[...ring]];
  for (let k: number = 1; k <= STEPS; k++) {
    const points: AutoMovieVector3Tuple[] = columns.map(
      (c: AutoMovieVector3Tuple[]): AutoMovieVector3Tuple =>
        humanBodyStripPoint(c, k / STEPS),
    );
    const vertices: number[] = humanLoftMeshVertices(mesh, points);
    for (const [s, t] of charts)
      if (k === STEPS) coordinates.push(baseIndex, s, humanBodyRootsWrap(t));
      else coordinates.push(Infinity, Infinity, Infinity);
    rings.push(vertices);
  }
  for (let k: number = 0; k < STEPS; k++)
    humanBodyRootsOriented(mesh, reference, (): void =>
      humanLoftMeshBand(mesh, rings[k]!, rings[k + 1]!),
    );

  // The base's hole edge to the loop, in phase order round a cap pole.
  humanBodyRootsOriented(mesh, reference, (): void =>
    (winding !== 0 ? humanBodyRootsPhaseSeam : humanBodyRootsSeam)(
      mesh,
      rings[STEPS]!,
      charts,
      hole,
      holeCharts,
    ),
  );
  return { success: true, warnings, value: null };
}
