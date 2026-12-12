import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieViseme,
  IAutoMovieBone,
  IAutoMovieCaptureInstant,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMark,
  IAutoMovieMotionSample,
} from "@automovie/interface";
import {
  AutoMovieRenderSceneMotion,
  type IAutoMovieRenderDrawScene,
} from "@automovie/render";
import * as THREE from "three";

import { HUMAN_CAPTURE_VISEMES } from "./viseme/HUMAN_CAPTURE_VISEMES";
import type { IHumanVisemeScene } from "./viseme/IHumanVisemeScene";
import type { IHumanVisemeStill } from "./viseme/IHumanVisemeStill";
import { HUMAN_CAPTURE_BODY_VIEWS } from "./HUMAN_CAPTURE_BODY_VIEWS";
import { HUMAN_CAPTURE_EXPRESSION_VIEWS } from "./HUMAN_CAPTURE_EXPRESSION_VIEWS";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import { prepareHumanCapturePhrase } from "./viseme/prepareHumanCapturePhrase";
import { prepareHumanVisemeInspection } from "./viseme/prepareHumanVisemeInspection";

/**
 * Draw each viseme at full weight, then a phrase on the dialogue clock.
 *
 * Each isolated pose has front, three-quarter, side and low views. The
 * next two seconds show the coarticulated phrase from the front at 24 fps.
 * Four final views show the jaw at its anatomical opening limit.
 * All cameras share a fixed centre midway through the opening range.
 * The front still of each pose records the posed tongue and lip distances.
 */
export function buildHumanCaptureVisemeMatrix(
  input: IHumanVisemeScene,
): IAutoMovieRenderDrawScene {
  const { person, prepared, instance, root, scene, camera, mouth }: IHumanVisemeScene = input;
  const views: IHumanCaptureBodyView[] = [
    ...HUMAN_CAPTURE_BODY_VIEWS.filter((view: IHumanCaptureBodyView): boolean => view.name === "front" || view.name === "front-right"),
    ...HUMAN_CAPTURE_EXPRESSION_VIEWS.filter((view: IHumanCaptureBodyView): boolean => view.name === "right" || view.name === "below"),
  ];
  const stills: IHumanVisemeStill[] = HUMAN_CAPTURE_VISEMES.flatMap((viseme: AutoMovieViseme): IHumanVisemeStill[] =>
    views.map((view: IHumanCaptureBodyView): IHumanVisemeStill => ({ viseme, view })),
  );
  const phrase: ReturnType<typeof prepareHumanCapturePhrase> = prepareHumanCapturePhrase(person);
  const opening: number = stills.length + phrase.frames;
  const duration: number = opening + views.length;
  const limit: number = prepared.skeleton.bones.find(
    (bone: IAutoMovieBone): boolean => bone.bone === "jaw",
  )!.constraint!.flexion!.max;
  const resolve: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveExpressionJoints> = AutoMovieEngineKinematics.prepareResolveExpressionJoints(
    prepared.skeleton,
    prepared.model.expressionJoints ?? [],
    prepared.model.visemeJoints ?? [],
  );
  const look: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveLookAt> = AutoMovieEngineKinematics.prepareResolveLookAt(prepared.model.lookAt);
  const neutral: IAutoMovieMotionSample = {
    pose: { skeleton: prepared.skeleton.id, root: null, joints: [] },
    expression: null,
  };
  const inspection: ReturnType<typeof prepareHumanVisemeInspection> = prepareHumanVisemeInspection(prepared, mouth);
  // Derived: the lower incisor travels a chord 2 r sin(angle / 2).
  // Centre the vertical field halfway down that excursion in millimetres.
  const half: number = prepared.jaw.reach * Math.sin(limit * Math.PI / 360);
  const centre: THREE.Vector3 = root.localToWorld(
    new THREE.Vector3(mouth.front / 1000, (mouth.stomion - half) / 1000, 0),
  );
  // A square field four half-widths across leaves a half-width on either side.
  const distance: number = (2 * mouth.width) / (1000 * Math.tan(camera.fov * Math.PI / 360));
  let shown: number = 0;
  return {
    scene,
    camera,
    durationSeconds: duration / phrase.fps,
    fps: phrase.fps,
    width: input.raster,
    height: input.raster,
    instants: Array.from({ length: duration }, (_: unknown, frame: number): IAutoMovieCaptureInstant => {
      const still: IHumanVisemeStill | undefined = stills[frame];
      return {
        seconds: frame / phrase.fps,
        label: still !== undefined
          ? `${still.viseme} ${still.view.name}`
          : frame < opening
            ? `phrase ${frame - stills.length}`
            : `maximum opening ${views[frame - opening]!.name}`,
      };
    }),
    marks: (): readonly IAutoMovieMark[] => [],
    inspectPlaced: (sample: IAutoMovieRenderDrawScene.IPlacedSample): IAutoMovieInspectionDiagnostics => {
      const still: IHumanVisemeStill | undefined = stills[shown];
      const findings: IAutoMovieInspectionDiagnostics.IFinding[] =
        still?.view.name === "front" ? inspection.measure(still.viseme) : [];
      return {
        scope: `${person}@viseme-matrix`,
        time: sample.time,
        findings,
        coverage: findings.map(({ check, key }: IAutoMovieInspectionDiagnostics.IFinding): IAutoMovieInspectionDiagnostics.ICoverage => ({
          check, key, required: true, success: true,
        })),
      };
    },
    seek: async (seconds: number): Promise<void> => {
      shown = Math.max(0, Math.min(duration - 1, Math.round(seconds * phrase.fps)));
      const still: IHumanVisemeStill | undefined = stills[shown];
      const weights: IAutoMovieHumanVisemeWeights = still !== undefined
        ? { [still.viseme]: 1 }
        : shown < opening ? phrase.at(shown - stills.length) : {};
      const sample: IAutoMovieMotionSample = shown < opening
        ? look(resolve(neutral, weights))
        : {
            pose: {
              ...neutral.pose,
              joints: [{ bone: "jaw", flexion: limit, abduction: 0, twist: 0 }],
            },
            expression: null,
          };
      instance.applyPose(sample.pose);
      AutoMovieRenderSceneMotion.applyExpression(instance.model, sample.expression, weights);
      root.updateMatrixWorld(true);
      const view: IHumanCaptureBodyView = still === undefined
        ? views[Math.max(0, shown - opening)]!
        : still.view;
      const [x, y, z]: IHumanCaptureBodyView["direction"] = view.direction;
      camera.up.set(...view.up);
      camera.position.set(centre.x + distance * x, centre.y + distance * y, centre.z + distance * z);
      camera.lookAt(centre);
      camera.updateMatrixWorld(true);
    },
    dispose: (): void => {
      inspection.dispose();
      input.dispose();
    },
  };
}
