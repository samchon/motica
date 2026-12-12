import {
  AutoMovieEngineArkitChannels,
  AutoMovieEngineConstruction,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  AutoMovieArkitChannel,
  AutoMovieViseme,
  IAutoMovieConstructionRealization,
  IAutoMovieHumanF1,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSkinPreparationStage,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieMark,
  IAutoMovieMotionSample,
} from "@automovie/interface";
import {
  AutoMovieRenderPreparedModel,
  AutoMovieRenderSceneMotion,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderDrawSubject,
  type IAutoMovieRenderModelInstance,
  type IAutoMovieRenderPreparedModel,
} from "@automovie/render";
import * as THREE from "three";

import { AutoMovieHumanCaptureFigure } from "../capture/AutoMovieHumanCaptureFigure";
import { AutoMovieHumanCaptureSubject } from "../capture/AutoMovieHumanCaptureSubject";
import { AutoMovieHumanCaptureSubjects } from "../capture/AutoMovieHumanCaptureSubjects";
import { buildHumanCaptureContactMatrix } from "../capture/buildHumanCaptureContactMatrix";
import { buildHumanCaptureVisemeMatrix } from "../capture/buildHumanCaptureVisemeMatrix";
import { HUMAN_CAPTURE_CLOSEUPS } from "../capture/HUMAN_CAPTURE_CLOSEUPS";
import { HUMAN_CAPTURE_EXPRESSION_VIEWS } from "../capture/HUMAN_CAPTURE_EXPRESSION_VIEWS";
import { HUMAN_CAPTURE_POSE_MATRIX } from "../capture/HUMAN_CAPTURE_POSE_MATRIX";
import { HUMAN_CAPTURE_TONGUE_POSES } from "../capture/HUMAN_CAPTURE_TONGUE_POSES";
import { humanCaptureBodyDistance } from "../capture/humanCaptureBodyDistance";
import { humanCaptureSphereDistance } from "../capture/humanCaptureSphereDistance";
import type { IHumanCaptureBodyFrame } from "../capture/IHumanCaptureBodyFrame";
import type { IHumanCaptureCloseupEntry } from "../capture/IHumanCaptureCloseupEntry";
import type { IHumanCaptureExpressionFrame } from "../capture/IHumanCaptureExpressionFrame";
import type { IHumanCapturePieceReport } from "../capture/IHumanCapturePieceReport";
import { listHumanCaptureBodyFrames } from "../capture/listHumanCaptureBodyFrames";
import { listHumanCaptureExpressionFrames } from "../capture/listHumanCaptureExpressionFrames";
import { loadHumanCaptureSkin } from "../capture/loadHumanCaptureSkin";
import { poseFromCaptureMatrix } from "../capture/poseFromCaptureMatrix";
import { requireHumanCaptureJoint } from "../capture/requireHumanCaptureJoint";
import { AutoMovieHumanF1 } from "../generation/AutoMovieHumanF1";
import { AutoMovieHumanTonguePose } from "../skeleton/AutoMovieHumanTonguePose";

/*
 * The Human figure as the subjects a draw-only page offers: every person the
 * package defines, by name, in each pose it is drawn in, for
 * `automovie capture --module src/executable/subjects.ts` and the inspector.
 *
 * `f1` draws the static reference realization. `f1@pose-matrix`,
 * `f1@pose-matrix-lbs`, `f1@pose-matrix-nocorrective` and `f1@pose-closeups`
 * prepare one immutable skinned Human once and seek across the 16-pose ROM
 * matrix or 12 tight joint close-up cameras in milliseconds with zero geometry
 * regeneration or rebind. `f1@body-matrix` and `f1@body-closeups` seek the
 * same way across the whole-body comparison (#5118) that
 * `listHumanCaptureBodyFrames` lists, one frame per second. Whole-body
 * views use a fixed distance that includes raised hands. Each closeup
 * follows its region's bone at that region's distance.
 * `f1@expression-matrix` seeks across the face's expression matrix (#5089)
 * that `listHumanCaptureExpressionFrames` lists. It draws neutral, each
 * ARKit channel, the remaining undriven targets and each expression preset,
 * one frame per second. `f1@tongue-matrix` shows the tongue at rest and
 * each field at its extremes with `jawOpen` at 0.8 (#5090). Press has
 * only a positive extreme. Both the front and upper cameras follow the
 * tongue blade. `f1@contact-matrix` seeks across the poses of
 * the skin's self-contact (#5093) that `listHumanCaptureContactPoses` lists,
 * marking each pose's crossing triangles and reporting its region pairs.
 * `f1@contact-matrix-before` draws the same poses without skin contact.
 * `f1@viseme-matrix` draws each viseme and a spoken phrase (#5092).
 */
export function subjects(): Readonly<
  Record<string, IAutoMovieRenderDrawSubject>
> {
  return Object.fromEntries(
    AutoMovieHumanCaptureSubjects.list().map(
      (name: string): [string, IAutoMovieRenderDrawSubject] => [
        name,
        { create: (): Promise<IAutoMovieRenderDrawScene> => build(name) },
      ],
    ),
  );
}

const RASTER: number = 960;

/**
 * Release the construction and its intermediate surfaces before assembling
 * render geometry. Only the loader needs the realized mesh and frames.
 */
function loadMatrixInputs(
  person: string,
  pose: string,
  phase: (name: string) => void,
): {
  skin: Promise<IAutoMovieHumanPreparedSkin>;
  mouth: IAutoMovieHumanOralAnatomy;
} {
  phase("construction");
  const placed: IAutoMovieHumanF1.IAssembly = AutoMovieHumanF1.assemble();
  const declared: IAutoMovieHumanF1.IConstruction =
    AutoMovieHumanF1.constructionFrom(placed);
  phase("realization");
  const real: IAutoMovieConstructionRealization.IRealization =
    AutoMovieEngineConstruction.realize(
      { name: `${person}.body`, root: declared.root, fills: declared.fills },
      { chord: 0.001, sources: declared.sources },
    );
  phase("pieces");
  const eyes: IAutoMovieHumanF1.IPiece[] = AutoMovieHumanF1.eyePieces(
    placed,
    real.chains,
    0.001,
  );
  const method: "linear" | "dual-quaternion" =
    pose === "pose-matrix-lbs" ? "linear" : "dual-quaternion";
  const correctives: boolean = pose !== "pose-matrix-nocorrective";
  if (declared.mouth === undefined)
    throw new Error(`${person} declares no mouth to prepare its skin with`);
  const mouth: IAutoMovieHumanOralAnatomy = declared.mouth.mouth;
  const mouthPieces: IAutoMovieHumanF1.IPiece[] =
    AutoMovieHumanF1.mouthPieces(declared);
  // A failed source can leave a drawable host without the missing anatomy.
  // Report omissions before the cache can supply an otherwise valid skin.
  console.info("human.skin.stage " + JSON.stringify({
    phase: "geometry",
    diagnostics: real.diagnostics,
    pieces: [...eyes, ...mouthPieces].map(
      (piece: IAutoMovieHumanF1.IPiece): IHumanCapturePieceReport => ({
        name: piece.name,
        triangles: piece.indices.length / 3,
        diagnostics: piece.diagnostics,
      }),
    ),
  }));
  return {
    mouth,
    skin: loadHumanCaptureSkin(real.mesh, placed.frames, {
      revision: person,
      method,
      correctives,
      contact: pose !== "contact-matrix-before",
      ...(pose === "body-matrix" || pose === "body-closeups"
        ? { bodyRig: true }
        : {}),
      onContactProgress: (part: string): void => phase(`contact.${part}`),
      onStage: (stage: IAutoMovieHumanSkinPreparationStage): void =>
        console.info("human.skin.stage " + JSON.stringify(stage)),
      eyePieces: eyes,
      mouthPieces,
      mouth,
      faceLandmarks: AutoMovieHumanF1.faceLandmarks(declared),
    }),
  };
}

async function buildPoseMatrix(
  person: string,
  pose: string,
): Promise<IAutoMovieRenderDrawScene> {
  const start: number = performance.now();
  // Realization runs before both cold and cached skin loads. Mark phase
  // entry so a timeout still identifies the last operation that started.
  function phase(name: string): void {
    console.info("human.skin.stage " + JSON.stringify({
      phase: name,
      subjectElapsedMs: performance.now() - start,
    }));
  }
  const { skin, mouth } = loadMatrixInputs(person, pose, phase);
  const prepared: IAutoMovieHumanPreparedSkin = await skin;
  phase("render");
  const template: IAutoMovieRenderPreparedModel =
    AutoMovieRenderPreparedModel.prepare(prepared.model);
  phase("instance");
  const instance: IAutoMovieRenderModelInstance = template.instantiate(
    prepared.jointAxes,
    prepared.restFrames,
  );
  function dispose(): void {
    instance.dispose();
    template.dispose();
  }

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
  phase("bounds");
  const box: THREE.Box3 = new THREE.Box3().setFromObject(rootGroup);
  const centre: THREE.Vector3 = box.getCenter(new THREE.Vector3());
  const size: number = box.getSize(new THREE.Vector3()).length();
  const neutralDistance: number = humanCaptureSphereDistance(size / 2);
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
    35,
    1,
    0.05,
    size * 10,
  );
  camera.position
    .copy(centre)
    .add(new THREE.Vector3(0.6, 0.1, 1).normalize().multiplyScalar(neutralDistance));
  camera.lookAt(centre);
  camera.updateMatrixWorld(true);

  phase("matrix");
  if (
    pose === "contact-matrix" ||
    pose === "contact-matrix-before" ||
    pose === "viseme-matrix"
  ) {
    const input: Omit<
      Parameters<typeof buildHumanCaptureContactMatrix>[0],
      "centre" | "neutralDistance"
    > = {
      person,
      prepared,
      instance,
      root: rootGroup,
      scene,
      camera,
      raster: RASTER,
      dispose,
    };
    try {
      return pose === "viseme-matrix"
        ? buildHumanCaptureVisemeMatrix({ ...input, mouth })
        : buildHumanCaptureContactMatrix({ ...input, centre, neutralDistance });
    } catch (error) {
      dispose();
      throw error;
    }
  }

  if (pose === "body-matrix" || pose === "body-closeups") {
    const frames: IHumanCaptureBodyFrame[] = listHumanCaptureBodyFrames(
      prepared.skeleton,
      pose === "body-matrix" ? "matrix" : "closeups",
    );
    // Fit the same view sphere at every orientation, including raised arms.
    const fullDistance: number =
      pose === "body-matrix"
        ? humanCaptureBodyDistance(
            prepared,
            frames,
            rootGroup.worldToLocal(centre.clone()),
            size,
          )
        : neutralDistance;
    const framed: THREE.Vector3 = new THREE.Vector3();
    return {
      scene,
      camera,
      durationSeconds: frames.length,
      fps: 1,
      width: RASTER,
      height: RASTER,
      marks: (): readonly IAutoMovieMark[] => [],
      seek: async (seconds: number): Promise<void> => {
        const frame: IHumanCaptureBodyFrame =
          frames[
            Math.max(0, Math.min(frames.length - 1, Math.floor(seconds)))
          ]!;
        instance.applyPose({
          skeleton: prepared.skeleton.id,
          root: null,
          joints: frame.entry.joints.map((joint) => ({ ...joint })),
        });
        rootGroup.updateMatrixWorld(true);
        const distance: number = frame.region?.distance ?? fullDistance;
        if (frame.region === null) framed.copy(centre);
        else
          requireHumanCaptureJoint(
            instance.model.bones,
            frame.region.centre,
          ).getWorldPosition(framed);
        const [dx, dy, dz] = frame.view.direction;
        camera.up.set(...frame.view.up);
        camera.position.set(
          framed.x + dx * distance,
          framed.y + dy * distance,
          framed.z + dz * distance,
        );
        camera.lookAt(framed);
        camera.updateMatrixWorld(true);
      },
      dispose,
    };
  }

  if (pose === "expression-matrix") {
    const undriven: string[] = [
      ...new Set(
        prepared.model.parts.flatMap((part): string[] =>
          part.geometry.type === "mesh"
            ? (part.geometry.mesh.targets ?? [])
                .filter((target) => (target.driver ?? null) === null)
                .map((target) => target.name)
            : [],
        ),
      ),
    ];
    // Every ARKit channel, then the other undriven targets: a channel a joint
    // carries keeps its frame though its target became a driven corrective.
    const extra: string[] = undriven.filter(
      (name: string): boolean =>
        !AutoMovieEngineArkitChannels.has(name as AutoMovieArkitChannel),
    );
    const manual: string[] = extra.filter(
      (name: string): boolean => !name.startsWith("viseme_"),
    );
    // The player owns ARKit and speech. Bind any remaining shapes once
    // across the mesh pieces to avoid a second traversal on each seek.
    const setShapes: Array<(target: string | null) => void> = [];
    if (manual.length !== 0)
      instance.model.object.traverse((object: THREE.Object3D): void => {
        if (!(object instanceof THREE.Mesh)) return;
        const mesh: THREE.Mesh = object;
        const weights: number[] | undefined = mesh.morphTargetInfluences;
        if (mesh.morphTargetDictionary === undefined || weights === undefined)
          return;
        for (const name of manual) {
          const index: number | undefined = mesh.morphTargetDictionary[name];
          if (index !== undefined)
            setShapes.push((target: string | null): void => {
              weights[index] = name === target ? 1 : 0;
            });
        }
      });
    const frames: IHumanCaptureExpressionFrame[] =
      listHumanCaptureExpressionFrames([
        ...AutoMovieEngineArkitChannels,
        ...extra,
      ]);
    const express: ReturnType<
      typeof AutoMovieEngineKinematics.prepareResolveExpressionJoints
    > = AutoMovieEngineKinematics.prepareResolveExpressionJoints(
      prepared.skeleton,
      prepared.model.expressionJoints ?? [],
      prepared.model.visemeJoints ?? [],
    );
    const look: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveLookAt> =
      AutoMovieEngineKinematics.prepareResolveLookAt(prepared.model.lookAt);
    const head: THREE.Vector3 = new THREE.Vector3();
    return {
      scene,
      camera,
      durationSeconds: frames.length,
      fps: 1,
      width: RASTER,
      height: RASTER,
      marks: (): readonly IAutoMovieMark[] => [],
      seek: async (seconds: number): Promise<void> => {
        const frame: IHumanCaptureExpressionFrame =
          frames[
            Math.max(0, Math.min(frames.length - 1, Math.floor(seconds)))
          ]!;
        const channel: AutoMovieArkitChannel | null =
          frame.target !== null &&
          AutoMovieEngineArkitChannels.has(frame.target as AutoMovieArkitChannel)
            ? (frame.target as AutoMovieArkitChannel)
            : null;
        const visemes: IAutoMovieHumanVisemeWeights | undefined =
          frame.target?.startsWith("viseme_")
            ? { [frame.target.slice("viseme_".length) as AutoMovieViseme]: 1 }
            : undefined;
        // The frame as the render player resolves a sample: the joints its
        // channels move, then gaze; the helpers follow where it is placed.
        const sample: IAutoMovieMotionSample = look(
          express(
            {
              pose: { skeleton: prepared.skeleton.id, root: null, joints: [] },
              expression:
                frame.preset === null && channel === null
                  ? null
                  : {
                      preset: frame.preset ?? "neutral",
                      intensity: 1,
                      blendshapes:
                        channel === null ? null : [{ channel, weight: 1 }],
                    },
            },
            visemes,
          ),
        );
        instance.applyPose(sample.pose);
        AutoMovieRenderSceneMotion.applyExpression(
          instance.model,
          sample.expression,
          visemes,
        );
        for (const setShape of setShapes) setShape(frame.target);
        rootGroup.updateMatrixWorld(true);
        requireHumanCaptureJoint(instance.model.bones, "head").getWorldPosition(
          head,
        );
        const [dx, dy, dz] = frame.view.direction;
        camera.up.set(...frame.view.up);
        camera.position.set(
          head.x + dx * 0.5,
          head.y + dy * 0.5,
          head.z + dz * 0.5,
        );
        camera.lookAt(head);
        camera.updateMatrixWorld(true);
      },
      dispose,
    };
  }

  if (pose === "tongue-matrix") {
    // Resolve the jaw through the same expression bindings as the player.
    const frames = HUMAN_CAPTURE_TONGUE_POSES.flatMap((entry) =>
      HUMAN_CAPTURE_EXPRESSION_VIEWS.filter(
        (view): boolean => view.name === "front" || view.name === "above",
      ).map((view) => ({ entry, view })),
    );
    const tongue = AutoMovieHumanTonguePose.prepare(prepared);
    const express = AutoMovieEngineKinematics.prepareResolveExpressionJoints(
      prepared.skeleton,
      prepared.model.expressionJoints ?? [],
    );
    const look = AutoMovieEngineKinematics.prepareResolveLookAt(
      prepared.model.lookAt,
    );
    const aim: THREE.Vector3 = new THREE.Vector3();
    return {
      scene,
      camera,
      durationSeconds: frames.length,
      fps: 1,
      width: RASTER,
      height: RASTER,
      marks: (): readonly IAutoMovieMark[] => [],
      seek: async (seconds: number): Promise<void> => {
        const { entry, view } =
          frames[
            Math.max(0, Math.min(frames.length - 1, Math.floor(seconds)))
          ]!;
        const sample: IAutoMovieMotionSample = look(
          express({
            pose: {
              skeleton: prepared.skeleton.id,
              root: null,
              joints: [],
              helpers: tongue(entry.tongue),
            },
            expression: {
              preset: "neutral",
              intensity: 1,
              blendshapes: [{ channel: "jawOpen", weight: 0.8 }],
            },
          }),
        );
        instance.applyPose(sample.pose);
        AutoMovieRenderSceneMotion.applyExpression(
          instance.model,
          sample.expression,
        );
        rootGroup.updateMatrixWorld(true);
        requireHumanCaptureJoint(
          instance.model.helpers,
          "tongueBlade",
        ).getWorldPosition(aim);
        const [dx, dy, dz] = view.direction;
        camera.up.set(...view.up);
        camera.position.set(
          aim.x + dx * 0.22,
          aim.y + dy * 0.22,
          aim.z + dz * 0.22,
        );
        camera.lookAt(aim);
        camera.updateMatrixWorld(true);
      },
      dispose,
    };
  }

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
    dispose,
  };
}

async function build(name: string): Promise<IAutoMovieRenderDrawScene> {
  const resolved = AutoMovieHumanCaptureSubject.resolve({ name });
  if (resolved.pose !== "reference")
    return buildPoseMatrix(resolved.person, resolved.pose);

  const figure: AutoMovieHumanCaptureFigure.IOutput =
    AutoMovieHumanCaptureFigure.build({ name: name });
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
    .add(
      new THREE.Vector3(0.6, 0.1, 1)
        .normalize()
        .multiplyScalar(humanCaptureSphereDistance(size / 2)),
    );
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
