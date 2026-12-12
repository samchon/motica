import { AutoMovieRenderFilm, type AutoMovieRenderDrawSubjects, type IAutoMovieRenderFilm } from "@automovie/render";
import {
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
} from "three";

const moving: IAutoMovieRenderFilm = {
  fps: 30,
  durationSeconds: 4,
  create: async () => {
    const scene: Scene = new Scene();
    scene.background = new Color(0xf5f5f5);
    const camera: PerspectiveCamera = new PerspectiveCamera(42, 16 / 9, 0.03, 100);
    camera.position.set(3, 2, 4);
    camera.lookAt(0, 0.65, 0);
    const body: BoxGeometry = new BoxGeometry(0.55, 1.3, 0.8);
    const ink: MeshBasicMaterial = new MeshBasicMaterial({ color: 0xd51e9d });
    const actor: Mesh = new Mesh(body, ink);
    actor.name = "actor";
    actor.position.y = 0.65;
    scene.add(actor);
    return {
      scene,
      camera,
      seek: (seconds: number): void => {
        actor.position.z = (seconds - 2.5) * 2;
        actor.rotation.y = seconds * 0.65;
      },
      dispose: (): void => {
        body.dispose();
        ink.dispose();
      },
    };
  },
};

/** A moving subject whose colour and authored motion identify it in decoded drafts. */
export const subjects: AutoMovieRenderDrawSubjects =
  AutoMovieRenderFilm.subjects({ moving });
