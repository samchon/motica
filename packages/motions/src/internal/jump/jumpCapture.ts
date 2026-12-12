import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { IJumpCaptureCapture } from "./IJumpCaptureCapture";
import type { IJumpCaptureScope } from "./IJumpCaptureScope";
import type { IJumpEndpointsEnds } from "./IJumpEndpointsEnds";
import type { IJumpFlightFlight } from "./IJumpFlightFlight";
import type { IJumpLandingLanding } from "./IJumpLandingLanding";
import { prepareJumpFlightSolve } from "./prepareJumpFlightSolve";

/**
 * A jump's ballistics and the landing's capture (`jump.plan`): the centre of
 * mass at the achieved take-off and touchdown poses, the flight between them,
 * the touchdown root moved behind the footprints so the extrapolated centre of
 * mass lies over the feet as they land, and the flight solved again to that
 * caught landing. Read from the plan's body, mass model, parameters, heights,
 * landing and endpoint states.
 * Parameter scope: What the plan solves the flight from.
 * Returns: The caught landing and its flight, or an apex finding.
 */
export function jumpCapture(
  scope: IJumpCaptureScope,
): IAutoMovieResult<IJumpCaptureCapture, IAutoMovieMotionError, null> {
  const {
    body,
    model,
    context,
    l,
    rise,
    landingHeading,
    landing,
    endpoints,
    startState,
    endState,
  }: IJumpCaptureScope = scope;
  // Ballistics and free goals inherit these same achieved endpoint poses.
  const readMassBones: IHumanPoseBones = preparePoseBones(
    body,
    model.segments.map((segment): AutoMovieHumanoidBone => segment.bone),
  );
  const centre: (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(model);
  const comT: IAutoMovieVector3 = centre(readMassBones(startState.pose));
  const comL: IAutoMovieVector3 = centre(readMassBones(endState.pose));
  const solve: ReturnType<typeof prepareJumpFlightSolve> =
    prepareJumpFlightSolve(comT, context.params.apex, l, rise);
  const provisional: IAutoMovieResult<IJumpFlightFlight, IAutoMovieMotionError, null> =
    solve(comL);
  if (!provisional.success) return provisional;
  // The landing's capture (Hof 2008, Hum Mov Sci 27:112; Pratt et al. 2006,
  // the capture point): the root touches down behind the footprints by the
  // flight's horizontal speed over the body's pendulum frequency, the one
  // the balance audit reads (`AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassPendulum`), so
  // the extrapolated centre of mass, the centre plus its speed over that
  // frequency, lies over the feet as they land: the place a body can stop
  // over. The speed is the flight's own, the distance its centre covers
  // over its time; the offset shortens that distance, so with `D` the
  // distance to a landing over the feet and `T` the flight's time (set by
  // the heights alone) the speed is `D / (T + 1 / omega)` in closed form.
  const omega: number =
    AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassFrequency(
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassPendulum(l),
    );
  const ahead: number = Math.max(
    0,
    (comL.x - comT.x) * Math.sin((landingHeading * Math.PI) / 180) +
      (comL.z - comT.z) * Math.cos((landingHeading * Math.PI) / 180),
  );
  const caught: IJumpLandingLanding = landing(
    ahead / (provisional.value.T + 1 / omega) / omega,
  );
  const caughtEnds: IJumpEndpointsEnds = endpoints(caught.touched);
  const caughtCentre: IAutoMovieVector3 = centre(
    readMassBones(caughtEnds.end.pose),
  );
  const captured: IAutoMovieResult<IJumpFlightFlight, IAutoMovieMotionError, null> =
    solve(caughtCentre);
  if (!captured.success) return captured;
  const { vy, T, launch, land }: IJumpFlightFlight = captured.value;

  return {
    ...captured,
    value: { comT, caught, caughtEnds, caughtCentre, vy, T, launch, land },
  };
}
