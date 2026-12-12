import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMoviePose,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandFrame } from "../../../authoring/AutoMovieMotionHumanHandFrame";

/** Place the fixture rim under the displayed grip sites and their normals. */
export function prepareLedgeFixtureGrips(
  body: IAutoMovieMotionHumanBody,
  pose: IAutoMoviePose,
): (shift?: number) => Record<AutoMovieHumanSide, IAutoMovieMotionFrameTargetWorld> {
  const left: IAutoMovieMotionFrameTargetWorld = atGrip("left");
  const right: IAutoMovieMotionFrameTargetWorld = atGrip("right");
  return (shift: number = 0): Record<AutoMovieHumanSide, IAutoMovieMotionFrameTargetWorld> => ({
    left: translate(left, shift),
    right: translate(right, shift),
  });

  function atGrip(side: AutoMovieHumanSide): IAutoMovieMotionFrameTargetWorld {
    const grip: IAutoMovieMotionHumanHand.IFrame =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, side, "grip")(pose);
    return {
      type: "world",
      transform: {
        position: grip.point,
        rotation: AutoMovieEngineMath.rotationBetween(
          { x: 0, y: 1, z: 0 },
          AutoMovieEngineVector3.scale(grip.normal, -1),
        ),
      },
    };
  }

  function translate(
    target: IAutoMovieMotionFrameTargetWorld,
    shift: number,
  ): IAutoMovieMotionFrameTargetWorld {
    const { position, rotation }: IAutoMovieMotionFrameTargetWorld["transform"] = target.transform;
    return {
      type: "world",
      transform: { position: { ...position, x: position.x + shift }, rotation },
    };
  }
}
