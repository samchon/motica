import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";
import { AutoMovieMotionHumanBody } from "../../../../index";

import { humanFixture } from "../../human/fixtures/humanFixture";
import type { IAnkleCrossFixture } from "./IAnkleCrossFixture";

/** The ordinary canonical rig and the sweep's popliteal chair. */
export function ankleCrossFixture(name: humanFixture.Name = "m-average"): IAnkleCrossFixture {
  const { skeleton, profile, anthropometry } = humanFixture.rig(name);
  const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
    skeleton,
    profile,
    anthropometry,
  );
  const { ankleHeight, shank, thighRadius } = body.measure;
  return {
    body,
    seat: {
      at: {
        x: 0,
        y: ankleHeight + shank - thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    },
  };
}
