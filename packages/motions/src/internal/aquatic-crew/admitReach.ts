import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { SCULL_CATCH_LEAN as PREPARE_SCULL_STATION_SCULL_CATCH_LEAN } from "../aquatic-ensemble/prepare-scull-station/SCULL_CATCH_LEAN";
import { SCULL_FINISH_LEAN as PREPARE_SCULL_STATION_SCULL_FINISH_LEAN } from "../aquatic-ensemble/prepare-scull-station/SCULL_FINISH_LEAN";
import { prepareScullStretcher } from "../aquatic-ensemble/prepare-scull-station/prepareScullStretcher";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { prepareRoot as seatedPrepareRoot } from "../seated-placement/seated/prepareRoot";
import { prepareResolveHumanTrunk } from "../trunk-pose/prepareResolveHumanTrunk";
import { band as sitPlaceBand } from "../vehicle-transfers/sit-place/band";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Check the wrists and sole balls against the seated body's key reach. */
export function admitReach(
  station: IAutoMovieMotionHumanAquaticCrew.IStation,
  first: IAutoMovieMotionHumanAquaticCrew.IStationFrame,
  finish: IAutoMovieMotionHumanAquaticCrew.IStationFrame,
  catchTime?: number,
  extractionTime?: number,
): readonly IAutoMovieMotionError[] {
  const { body } = station;
  const root: ReturnType<typeof seatedPrepareRoot> = seatedPrepareRoot(body);
  const pose: ReturnType<typeof prepareResolveHumanTrunk> =
    prepareResolveHumanTrunk(body, [
      "leftUpperLeg",
      "rightUpperLeg",
      "leftUpperArm",
      "rightUpperArm",
    ]);
  const keys: readonly IAutoMovieResolvedBones[] = [
    pose(posture(first, PREPARE_SCULL_STATION_SCULL_CATCH_LEAN)),
    pose(posture(finish, PREPARE_SCULL_STATION_SCULL_FINISH_LEAN)),
  ];
  const frames: readonly IAutoMovieMotionHumanAquaticCrew.IStationFrame[] = [
    first,
    finish,
  ];
  const armLength: number = body.measure.upperArm + body.measure.forearm;
  const errors: IAutoMovieMotionError[] = [];
  function posture(
    frame: IAutoMovieMotionHumanAquaticCrew.IStationFrame,
    lean: number,
  ): IAutoMovieMotionHumanPosture {
    const heading: ReturnType<typeof humanPostureHeadingAngles> =
      humanPostureHeadingAngles(frame.seat.rotation);
    return {
      ...heading,
      root: root(frame.seatPoint, heading),
      joints: {
        ...body.relaxed,
        spine: [0.6 * lean, 0, 0],
        chest: [0.4 * lean, 0, 0],
      },
      limbs: {},
    };
  }

  for (const side of ["left", "right"] as const) {
    const foot: keyof IAutoMovieMotionHumanAquaticCrew.IStationIdentity = `${side}Foot`;
    const grip: keyof IAutoMovieMotionHumanAquaticCrew.IStationIdentity = `${side}Grip`;
    const footAt: ReturnType<typeof prepareScullStretcher> =
      prepareScullStretcher(body, side);
    const wristAt: ReturnType<typeof AutoMovieMotionHumanGrip.prepareCylinder> =
      AutoMovieMotionHumanGrip.prepareCylinder(body, side);
    const hip: number = AutoMovieEngineBoneIndex[`${side}UpperLeg`];
    const shoulder: number = AutoMovieEngineBoneIndex[`${side}UpperArm`];
    const [near, far] = sitPlaceBand(body, side);
    for (const [i, frame] of frames.entries()) {
      const key: IAutoMovieResolvedBones = keys[i]!;
      const ankle: IAutoMovieRigidTransform = frame[foot];
      const wrist: IAutoMovieRigidTransform = frame[grip];
      const distance: number = AutoMovieEngineVector3.distance(
        key[hip]!.worldPosition,
        footAt(ankle.position, ankle.rotation).ankle,
      );
      if (distance < near || distance > far) refuse(foot, i, ankle);
      if (
        AutoMovieEngineVector3.distance(
          key[shoulder]!.worldPosition,
          wristAt(wrist.position, wrist.rotation).point,
        ) > armLength
      )
        refuse(grip, i, wrist);
    }
  }
  return errors;

  function refuse(
    contact: keyof IAutoMovieMotionHumanAquaticCrew.IStationIdentity,
    key: number,
    frame: IAutoMovieRigidTransform,
  ): void {
    const site: string = station[contact];
    errors.push(toHumanMotionError({
      kind: "reach",
      performer: station.performer,
      axis: "hull.site",
      value: site,
      reason: `the seated performer cannot reach ${site} at ${key === 0 ? "the catch" : "extraction"}`,
      fix: "move this site within the performer's seated reach",
    }, key === 0 ? catchTime : extractionTime, frame.position));
  }
}
