import { AutoMovieEngineConstruction } from "@automovie/engine";
import type {
  IAutoMovieConstructionRealization,
  IAutoMovieHumanF1,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieMark,
} from "@automovie/interface";
import {
  AutoMovieRenderPreparedModel,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderDrawSubject,
  type IAutoMovieRenderModelInstance,
  type IAutoMovieRenderPreparedModel,
} from "@automovie/render";
import * as THREE from "three";

import { AutoMovieHumanCaptureFigure } from "../capture/AutoMovieHumanCaptureFigure";
import { AutoMovieHumanCaptureSubject } from "../capture/AutoMovieHumanCaptureSubject";
import { AutoMovieHumanCaptureSubjects } from "../capture/AutoMovieHumanCaptureSubjects";
import { HUMAN_CAPTURE_CLOSEUPS } from "../capture/HUMAN_CAPTURE_CLOSEUPS";
import { HUMAN_CAPTURE_POSE_MATRIX } from "../capture/HUMAN_CAPTURE_POSE_MATRIX";
import type { IHumanCaptureCloseupEntry } from "../capture/IHumanCaptureCloseupEntry";
import { poseFromCaptureMatrix } from "../capture/poseFromCaptureMatrix";
import { AutoMovieHumanF1 } from "../generation/AutoMovieHumanF1";
import { AutoMovieHumanPreparedSkin } from "../skeleton/AutoMovieHumanPreparedSkin";

/*
 * The Human figure as the subjects a draw-only page offers: every person the
 * package defines, by name, in each pose it is drawn in, for
 * `automovie capture --module src/executable/subjects.ts` and the inspector.
 *
 * `f1` draws the static reference realization. `f1@pose-matrix`,
 * `f1@pose-matrix-lbs`, `f1@pose-matrix-nocorrective` and `f1@pose-closeups`
 * prepare one immutable skinned Human once and seek across the 16-pose ROM
 * matrix or 12 tight joint close-up cameras in milliseconds with zero geometry
 * regeneration or rebind.
 */
export function subjects(): Readonly<
  Record<string, IAutoMovieRenderDrawSubject>
> {
  return Object.fromEntries(
    AutoMovieHumanCaptureSubjects.list().map(
      (name: string): [string, IAutoMovieRenderDrawSubject] => [
        name,
        { create: async (): Promise<IAutoMovieRenderDrawScene> => build(name) },
      ],
    ),
  );
}

const RASTER: number = 960;

function buildPoseMatrix(
  person: string,
  pose: string,
): IAutoMovieRenderDrawScene {
  const placed: IAutoMovieHumanF1.IAssembly = AutoMovieHumanF1.assemble();
  const declared: IAutoMovieHumanF1.IConstruction =
    AutoMovieHumanF1.constructionFrom(placed);
  const real: IAutoMovieConstructionRealization.IRealization =
    AutoMovieEngineConstruction.realize(
      { name: `${person}.body`, root: declared.root, fills: declared.fills },
      { chord: 0.001, sources: declared.sources },
    );
  const eyes: IAutoMovieHumanF1.IPiece[] = AutoMovieHumanF1.eyePieces(
    placed,
    real.chains,
    0.001,
  );
  const method: "linear" | "dual-quaternion" =
    pose === "pose-matrix-lbs" ? "linear" : "dual-quaternion";
  const correctives: boolean = pose !== "pose-matrix-nocorrective";
  const prepared: IAutoMovieHumanPreparedSkin =
    AutoMovieHumanPreparedSkin.prepare(real.mesh, placed.frames, {
      revision: `${person}.${pose}`,
      method,
      correctives,
      eyePieces: eyes,
    });
  const template: IAutoMovieRenderPreparedModel =
    AutoMovieRenderPreparedModel.prepare(prepared.model);
  const instance: IAutoMovieRenderModelInstance = template.instantiate(
    prepared.jointAxes,
    prepared.restFrames,
  );

  const rootGroup: THREE.Group = new THREE.Group();
  rootGroup.name = person;
  rootGroup.rotation.y = -Math.PI / 2;
  rootGroup.add(instance.model.object);

  const scene: THREE.Scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f5);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key: THREE.DirectionalLight = new THREE.DirectionalLight(
    0xffffff,
    1.65,
  );
  key.position.set(1.5, 3, 2.5);
  const rearFill: THREE.DirectionalLight = new THREE.DirectionalLight(
    0xffffff,
    1.25,
  );
  rearFill.position.set(-1.5, 2.5, -2.5);
  scene.add(key, key.target, rearFill, rearFill.target, rootGroup);

  rootGroup.updateMatrixWorld(true);
  const box: THREE.Box3 = new THREE.Box3().setFromObject(rootGroup);
  const centre: THREE.Vector3 = box.getCenter(new THREE.Vector3());
  const size: number = box.getSize(new THREE.Vector3()).length();
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
    35,
    1,
    0.05,
    size * 10,
  );
  camera.position
    .copy(centre)
    .add(new THREE.Vector3(0.6, 0.1, 1).normalize().multiplyScalar(size * 1.8));
  camera.lookAt(centre);
  camera.updateMatrixWorld(true);

  const isCloseups: boolean = pose === "pose-closeups";
  return {
    scene,
    camera,
    durationSeconds: isCloseups
      ? HUMAN_CAPTURE_CLOSEUPS.length
      : HUMAN_CAPTURE_POSE_MATRIX.length,
    fps: 1,
    width: RASTER,
    height: RASTER,
    marks: (): readonly IAutoMovieMark[] => [],
    seek: async (seconds: number): Promise<void> => {
      if (isCloseups) {
        const idx: number = Math.max(
          0,
          Math.min(HUMAN_CAPTURE_CLOSEUPS.length - 1, Math.round(seconds)),
        );
        const shot: IHumanCaptureCloseupEntry = HUMAN_CAPTURE_CLOSEUPS[idx]!;
        instance.applyPose(
          poseFromCaptureMatrix(prepared.skeleton.id, shot.poseIndex),
        );
        rootGroup.updateMatrixWorld(true);
        camera.position.set(shot.eye[0], shot.eye[1], shot.eye[2]);
        camera.lookAt(shot.target[0], shot.target[1], shot.target[2]);
        camera.updateMatrixWorld(true);
        return;
      }
      instance.applyPose(poseFromCaptureMatrix(prepared.skeleton.id, seconds));
      rootGroup.updateMatrixWorld(true);
    },
    dispose: (): void => {
      instance.dispose();
      template.dispose();
    },
  };
}

function build(name: string): IAutoMovieRenderDrawScene {
  const resolved = AutoMovieHumanCaptureSubject.resolve({ name });
  if (resolved.pose !== "reference")
    return buildPoseMatrix(resolved.person, resolved.pose);

  const built: ReturnType<typeof AutoMovieHumanCaptureFigure.build> =
    AutoMovieHumanCaptureFigure.build({ name });
  if (!built.success) for (const error of built.errors) console.error(error);
  for (const warning of built.warnings ?? []) console.warn(warning);
  const figure: AutoMovieHumanCaptureFigure.IOutput = built.value;
  const scene: THREE.Scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f5);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const key: THREE.DirectionalLight = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(1.5, 3, 2.5);
  scene.add(key, key.target, figure.object);

  const box: THREE.Box3 = new THREE.Box3().setFromObject(figure.object);
  const centre: THREE.Vector3 = box.getCenter(new THREE.Vector3());
  const size: number = box.getSize(new THREE.Vector3()).length();
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
    35,
    1,
    0.05,
    size * 10,
  );
  camera.position
    .copy(centre)
    .add(new THREE.Vector3(0.6, 0.1, 1).normalize().multiplyScalar(size * 1.8));
  camera.lookAt(centre);
  camera.updateMatrixWorld(true);
  return {
    scene,
    camera,
    durationSeconds: 1 / 30,
    fps: 30,
    width: RASTER,
    height: RASTER,
    marks: (): readonly IAutoMovieMark[] => figure.marks,
    seek: async (): Promise<void> => {},
    dispose: (): void => figure.dispose(),
  };
}
