import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { KeyPropsContext } from "./KeyPropsContext";

/**
 * A wearable and its entry frame before a candidate wrist is fitted.
 */
export type IKeyProps = {
  context: Pick<IAutoMovieMotionHumanActionContext, KeyPropsContext>;
  held: IAutoMovieMotionHumanPropReader;
  world: IAutoMovieRigidTransform;
  at: AutoMovieHumanoidRegion;

  side: AutoMovieHumanSide;
  round?: boolean;
  clear?: (wrist: IAutoMovieMotionHumanHand.IWrist) => number;
};
