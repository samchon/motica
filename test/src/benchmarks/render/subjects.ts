import type {
  AutoMovieRenderDrawSubjects,
  IAutoMovieRenderDrawScene,
  IAutoMovieRenderDrawSubject,
} from "@automovie/render";

import { subjects as archetypeSubjects } from "../../../../packages/archetypes/src/executable/subjects";

const START: number = 2;
const END: number = 3;

/** Expose the same one-second trolley interval for opaque and alpha publication. */
export const subjects: AutoMovieRenderDrawSubjects = (): Readonly<
  Record<string, IAutoMovieRenderDrawSubject>
> => ({
  "ride-trolley": {
    async create(): Promise<IAutoMovieRenderDrawScene> {
      const trolley: IAutoMovieRenderDrawSubject | undefined = archetypeSubjects()["ride-trolley"];
      if (trolley === undefined) throw new Error("The stock ride-trolley subject is missing");
      const ride: IAutoMovieRenderDrawScene = await trolley.create();
      if (ride.durationSeconds < END) {
        ride.dispose();
        throw new Error("The stock ride-trolley subject ends before the benchmark window");
      }
      return {
        scene: ride.scene,
        camera: ride.camera,
        durationSeconds: END - START,
        fps: ride.fps,
        width: ride.width,
        height: ride.height,
        seek: (seconds: number): Promise<void> => ride.seek(START + seconds),
        dispose: (): void => ride.dispose(),
      };
    },
  },
});
