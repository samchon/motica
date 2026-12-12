import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { FEET_FIRST_WATER_BODY } from "./FEET_FIRST_WATER_BODY";
import { FEET_FIRST_WATER_FEET } from "./FEET_FIRST_WATER_FEET";
import type { FeetFirstFootSocket } from "./FeetFirstFootSocket";
import type { IFeetFirstWaterMarkers } from "./IFeetFirstWaterMarkers";
import { feetFirstWaterRefusal } from "./feetFirstWaterRefusal";

/** Prepare the displayed sole and body marker demand and its angular lever. */
export function prepareFeetFirstWaterMarkers(
  body: IAutoMovieMotionHumanBody,
): IAutoMovieResult<IFeetFirstWaterMarkers, IAutoMovieMotionError, null> {
  const sites: Readonly<Record<FeetFirstFootSocket, IAutoMovieMotionHumanBody["surfaces"]["sockets"][FeetFirstFootSocket]>> = body.surfaces.sockets;
  const bones: readonly AutoMovieHumanoidBone[] = [
    ...new Set([...FEET_FIRST_WATER_BODY, ...FEET_FIRST_WATER_FEET.map((name) => sites[name].bone)]),
  ];
  const levers = new Map<AutoMovieHumanoidBone, number>();
  for (const marker of bones) {
    const length = boneLever(marker);
    if (length === undefined)
      return feetFirstWaterRefusal("affordance", "rig", marker, "the marker must descend from the hips to certify dry clearance");
    levers.set(marker, length);
  }
  const lever: number = Math.max(
    ...FEET_FIRST_WATER_BODY.map((bone) => levers.get(bone)!),
    ...FEET_FIRST_WATER_FEET.map((name) => levers.get(sites[name].bone)! + AutoMovieEngineVector3.length(sites[name].point)),
  );
  return { success: true, value: { bones, lever, height, socket } };

  function socket(shown: IAutoMovieResolvedBones, name: FeetFirstFootSocket): IAutoMovieVector3 {
    const site: IAutoMovieMotionHumanBody["surfaces"]["sockets"][FeetFirstFootSocket] =
      sites[name];
    const bone: IAutoMovieResolvedBone = shown[AutoMovieEngineBoneIndex[site.bone]]!;
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, site.point),
    );
  }

  function height(shown: IAutoMovieResolvedBones): number {
    return Math.min(
      ...FEET_FIRST_WATER_BODY.map((bone) => shown[AutoMovieEngineBoneIndex[bone]]!.worldPosition.y),
      ...FEET_FIRST_WATER_FEET.map((name) => socket(shown, name).y),
    );
  }

  function boneLever(marker: AutoMovieHumanoidBone): number | undefined {
    let length: number = 0;
    let name: AutoMovieHumanoidBone = marker;
    while (name !== "hips") {
      const bone: IAutoMovieMotionHumanBody["bones"][number] =
        body.bones[AutoMovieEngineBoneIndex[name]]!;
      if (bone.parent === null) return undefined;
      length += AutoMovieEngineVector3.length(bone.rest.translation);
      name = bone.parent;
    }
    return length;
  }
}
