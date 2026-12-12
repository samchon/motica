import type { IAutoMovieConstraintError, IAutoMovieResolvedCamera } from "@automovie/interface";

import type { IClearanceClockSample } from "./IClearanceClockSample";
import type { ITake } from "./ITake";

export type IScheduledTake =
  | {
      take: ITake;
      ready: true;
      cameraAt: (t: number) => IAutoMovieResolvedCamera;
      clock: IClearanceClockSample[];
    }
  | { take: ITake; ready: false; errors: readonly IAutoMovieConstraintError[] }
  | { take: ITake; ready: false; error: unknown };
