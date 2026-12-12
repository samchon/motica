import type { IAutoMovieProductionCheck } from "@automovie/interface";
import {
  AutoMovieRenderInspectionCamera,
  type IAutoMovieRenderFilm,
} from "@automovie/render";
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
} from "three";

const film: IAutoMovieRenderFilm = {
  fps: 24,
  durationSeconds: 1.5,
  width: 400,
  height: 400,
  create: async () => {
    const scene: Scene = new Scene();
    const camera: PerspectiveCamera = new PerspectiveCamera(90, 1, 0.1, 100);
    const box: BoxGeometry = new BoxGeometry(1, 1, 1);
    const material: MeshBasicMaterial = new MeshBasicMaterial();
    const performer: Mesh = new Mesh(box, material);
    const post: Mesh = new Mesh(box, material);
    performer.name = "actor.hero";
    performer.position.z = -5;
    post.name = "hoop.post";
    post.position.z = -3;
    scene.add(performer, post);
    return {
      scene,
      camera,
      seek: (filmTime: number): void => {
        post.visible = filmTime < 1;
      },
      inspectionCamera: () => ({
        targets: [{ path: performer.name, target: performer }],
      }),
      dispose: (): void => {
        box.dispose();
        material.dispose();
      },
    };
  },
};

/** Camera acceptance targets loaded by the installed check command. */
const cameraPrecheckTargets: readonly IAutoMovieProductionCheck[] = [
  {
    id: "court",
    checks: [
      {
        kind: "validate",
        id: "camera",
        title: "Keep the player visible",
        scope: "Wide shot",
        inputs: [],
        validate: () =>
          AutoMovieRenderInspectionCamera.precheckFilm("wide", film),
      },
    ],
    required: { staging: ["camera"] },
  },
];

export default cameraPrecheckTargets;
