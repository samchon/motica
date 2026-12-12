import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  AutoMovieViseme,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieHumanSkinInstance,
  IAutoMovieHumanSkinInstanceUpdateResult,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieSignedMeshQueryHit,
} from "@automovie/interface";
import * as THREE from "three";

import { HUMAN_MOUTH_CLOSED } from "../../internal/head/mouth/HUMAN_MOUTH_CLOSED";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { HUMAN_VISEME_TONGUE_CONTACTS } from "../../internal/skin-rig/HUMAN_VISEME_TONGUE_CONTACTS";
import type { IHumanVisemeTongueContact } from "../../internal/skin-rig/IHumanVisemeTongueContact";
import { humanVisemeTongueLandmarks } from "../../internal/skin-rig/humanVisemeTongueLandmarks";
import { readHumanMouthRimSides } from "../../internal/skin-rig/readHumanMouthRimSides";
import { prepareHumanMouthLiningQuery } from "../../internal/skin-rig/prepareHumanMouthLiningQuery";
import type { IHumanVisemeInspection } from "./IHumanVisemeInspection";

/**
 * Measure each isolated viseme on the posed mouth in body coordinates.
 *
 * The lining faces the air, so a negative signed distance places a tongue
 * vertex in flesh. The sign is undefined at an open boundary. Count those
 * queries separately so a missing surface cannot pass as containment.
 * For contact, carry each rest landmark on its actual triangle. For PP,
 * measure each rim vertex against the opposite lip's segments.
 */
export function prepareHumanVisemeInspection(
  prepared: IAutoMovieHumanPreparedSkin,
  mouth: IAutoMovieHumanOralAnatomy,
): IHumanVisemeInspection {
  const body: IAutoMovieMesh = prepared.bodyMesh;
  const triangles: number[] = body.indices!;
  const sides: Int8Array = readHumanMouthRimSides(
    triangles,
    prepared.coordinates,
    prepared.owners,
  );
  const upper: number[] = [];
  const lower: number[] = [];
  for (let v: number = 0; v < sides.length; ++v)
    if (sides[v] !== 0) (sides[v] === 1 ? upper : lower).push(v);
  for (const edge of [upper, lower])
    edge.sort((a: number, b: number): number =>
      body.positions[3 * a + 2]! - body.positions[3 * b + 2]!,
    );

  // Each commissure closes both sides even when the incident band triangles
  // assign it a side. Include the shared endpoints in both polylines.
  for (const [from, to] of [[upper, lower], [lower, upper]] as const) {
    if (body.positions[3 * from[0]! + 2]! < body.positions[3 * to[0]! + 2]!)
      to.unshift(from[0]!);
    if (body.positions[3 * from.at(-1)! + 2]! > body.positions[3 * to.at(-1)! + 2]!)
      to.push(from.at(-1)!);
  }
  const lining: ReturnType<typeof prepareHumanMouthLiningQuery> =
    prepareHumanMouthLiningQuery(prepared);
  const mesh: IAutoMovieMesh = prepared.mouthMeshes.find(
    (part: IAutoMovieHumanPreparedSkinMouthPart): boolean =>
      part.name === "mouth.tongue",
  )!.mesh;
  const landmarks: ReturnType<typeof humanVisemeTongueLandmarks> =
    humanVisemeTongueLandmarks(mouth.tongue, mouth);
  const nearest: ReturnType<typeof AutoMovieEngineGeometry.createSignedMeshQuery> = AutoMovieEngineGeometry.createSignedMeshQuery(mesh);
  function track(point: AutoMovieVector3Tuple): (posed: Float64Array) => THREE.Vector3 {
    const hit: IAutoMovieSignedMeshQueryHit = nearest(point);
    const corners: number[] = mesh.indices!.slice(3 * hit.triangle, 3 * hit.triangle + 3);
    const rest: THREE.Vector3[] = corners.map((v: number): THREE.Vector3 =>
      new THREE.Vector3().fromArray(mesh.positions, 3 * v),
    );
    const weights: number[] = THREE.Triangle.getBarycoord(
      new THREE.Vector3().fromArray(hit.point),
      rest[0]!, rest[1]!, rest[2]!, new THREE.Vector3(),
    )!.toArray();
    return (posed: Float64Array): THREE.Vector3 => {
      const result: THREE.Vector3 = new THREE.Vector3();
      corners.forEach((v: number, i: number): void => {
        result.addScaledVector(new THREE.Vector3().fromArray(posed, 3 * v), weights[i]!);
      });
      return result;
    };
  }
  const tip: (posed: Float64Array) => THREE.Vector3 = track(landmarks.points.tip);
  const dorsum: (posed: Float64Array) => THREE.Vector3 = track(landmarks.points.dorsum);
  const targets: IAutoMovieMeshMorphTarget[] = (body.targets ?? []).filter(
    (target: IAutoMovieMeshMorphTarget): boolean => target.name.startsWith("viseme_"),
  );
  const probe: IAutoMovieHumanSkinInstance = prepared.instantiate();
  return {
    measure: (viseme: AutoMovieViseme): IAutoMovieInspectionDiagnostics.IFinding[] => {
      const expressionWeights: Record<string, number> = {};
      for (const target of targets)
        expressionWeights[target.name] =
          viseme !== "sil" && target.name === `viseme_${viseme}` ? 1 : 0;
      const update: IAutoMovieHumanSkinInstanceUpdateResult = probe.patch({ expressionWeights });
      if (!update.success) throw new Error(update.reason);
      const posed: Float64Array = probe.positions();
      const tongue: Float64Array = probe.partPositions("mouth.tongue");
      const query: ReturnType<typeof lining> = lining(posed);
      let outside: number = 0;
      let boundary: number = 0;
      let penetration: number = 0;
      for (let i: number = 0; i < tongue.length; i += 3) {
        const hit: IAutoMovieSignedMeshQueryHit =
          query([tongue[i]!, tongue[i + 1]!, tongue[i + 2]!]);
        if (hit.boundary) ++boundary;
        else if (hit.signedDistance < 0) {
          ++outside;
          penetration = Math.max(penetration, -1000 * hit.signedDistance);
        }
      }
      const measurements: IAutoMovieInspectionDiagnostics.IMeasurement[] = [
        { name: "outside", value: outside, unit: "vertices", limit: 0 },
        { name: "boundary", value: boundary, unit: "vertices", limit: 0 },
        { name: "penetration", value: penetration, unit: "mm", limit: 0 },
      ];
      const contact: IHumanVisemeTongueContact | undefined =
        HUMAN_VISEME_TONGUE_CONTACTS[viseme];
      if (contact !== undefined) {
        const point: THREE.Vector3 = (contact.point === "tip" ? tip : dorsum)(tongue);
        const place: THREE.Vector3 = new THREE.Vector3().fromArray(landmarks.places[contact.place]);
        measurements.push({
          name: `${contact.point} to ${contact.place}`,
          value: 1000 * point.distanceTo(place),
          unit: "mm",
          limit: HUMAN_MOUTH_PRIOR_MUCOSA,
        });
      }
      if (viseme === "PP") {
        const line: THREE.Line3 = new THREE.Line3();
        const sample: THREE.Vector3 = new THREE.Vector3();
        const closest: THREE.Vector3 = new THREE.Vector3();
        function gap(from: number[], to: number[]): number {
          let worst: number = 0;
          for (const v of from) {
            sample.fromArray(posed, 3 * v);
            let distance: number = Infinity;
            for (let j: number = 1; j < to.length; ++j) {
              line.start.fromArray(posed, 3 * to[j - 1]!);
              line.end.fromArray(posed, 3 * to[j]!);
              line.closestPointToPoint(sample, true, closest);
              distance = Math.min(distance, sample.distanceTo(closest));
            }
            worst = Math.max(worst, distance);
          }
          return worst;
        }
        // Use the skin's nanometre seam resolution. The two reconstructed
        // rim heights can differ by subnanometre round-off at closure.
        const separation: number = Math.max(gap(upper, lower), gap(lower, upper));
        measurements.push({
          name: "lip separation",
          value: Math.round(1e9 * separation) / 1e6,
          unit: "mm",
          limit: 2 * HUMAN_MOUTH_CLOSED,
        });
      }
      const defect: boolean = measurements.some(
        (m: IAutoMovieInspectionDiagnostics.IMeasurement): boolean =>
          Number(m.value) > Number(m.limit),
      );
      return [{
        check: "human.viseme",
        key: viseme,
        code: defect ? "viseme.contact.failed" : "viseme.contact.measured",
        paths: [],
        category: defect ? "error" : "warning",
        confidence: "confirmed",
        message: `${viseme} tongue containment and oral contact`,
        witness: { measurements },
      }];
    },
    dispose: (): void => probe.dispose(),
  };
}
