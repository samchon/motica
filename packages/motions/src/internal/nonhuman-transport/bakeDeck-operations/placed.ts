import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieVector3,
} from "@automovie/interface";

import { RATE } from "./RATE";

/**
 * Use the actual rigid model and its authored first velocity as native inputs.
 * Parameter rigid: The placed one-segment model.
 * Parameter steps: Number of cached physics intervals.
 * Parameter dynamic: Whether solver motion owns the object.
 * Parameter velocity: World metres per second at the release, at rest when absent.
 * Returns: A sampled body specification.
 */
export function placed(
  rigid: IAutoMovieMotionHumanPrecisionDeck.IRigid,
  steps: number,
  dynamic: boolean,
  velocity?: IAutoMovieVector3,
): IAutoMoviePhysicalSimulationInput.IBody {
  const root: string = rigid.profile.segments[0]!.bone;
  const target: IAutoMoviePhysicalSimulationInput.ITarget = {
    strength: 0,
    ...(dynamic ? { dynamicSegments: [root] } : {}),
    segments: { [root]: rigid.pose },
  };
  const targets: IAutoMoviePhysicalSimulationInput.ITarget[] =
    new Array<IAutoMoviePhysicalSimulationInput.ITarget>(steps + 1).fill(
      target,
    );
  if (velocity !== undefined)
    targets[1] = {
      ...target,
      segments: {
        [root]: {
          ...rigid.pose,
          position: AutoMovieEngineVector3.add(
            rigid.pose.position,
            AutoMovieEngineVector3.scale(velocity, 1 / RATE),
          ),
        },
      },
    };
  return {
    id: rigid.id,
    profile: rigid.profile,
    mode: { kind: dynamic ? "simulated" : "kinematic" },
    targets,
    rootStiffness: 0,
    rootDamping: 0,
    maximumRootForce: 0,
    complianceDuration: 0,
    complianceStrength: 0,
  };
}
