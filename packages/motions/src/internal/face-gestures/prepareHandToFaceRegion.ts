import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandToFaceRows,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanCollidersPlaced } from "../collider-placement/prepareHumanCollidersPlaced";
import { prepareTouchRegionFrame } from "../touch-placement/prepareTouchRegionFrame";
import { isHumanTargetTrunk } from "../trunk-pose/isHumanTargetTrunk";
import type { ISeat } from "./hand-to-face-region/ISeat";
import { MIDLINE } from "./hand-to-face-region/MIDLINE";
import type { Place } from "./hand-to-face-region/Place";
import type { ReadPlace } from "./hand-to-face-region/ReadPlace";
import { prepareSeated } from "./hand-to-face-region/prepareSeated";
import { seat } from "./hand-to-face-region/seat";
import { preparePlace as handToFaceSheetPreparePlace } from "./hand-to-face-sheet/preparePlace";

/**
 * The place a hand-to-face task aims a hand at, as a reader of the posture and
 * the action's second: the face region the row names, read on the performer's
 * own body, or the sheet held before the eyes when the row names no region.
 *
 * Over a carrier the face travels with the body, so the region is read on the
 * bones the posture of that instant gives: posed only when the region lies on a
 * bone the reader asks them for (a region on the trunk is read from the posture
 * itself). Limbs are fitted after the trunk and move no bone of the midline, so
 * a region on a midline bone is read with no limb fitted; a bone of a side
 * keeps the whole solve. A row that stands its effector upright reads the
 * region's normal level, so its tangent `up` is the world's up. A hand that
 * brings a held tool's flat face to the region (a phone's screen to the ear)
 * reads the normal the face rests on there: the supporting plane of the
 * region's collider nearest the region's own normal
 * (`AutoMovieEnginePhysics.physicalShapeSupportingNormal`), since a rigid face
 * square to any other normal cuts the body.
 *
 * @param context The action's context.
 * @param row The task's row.
 * @param bones The entry pose's bones, the reading of a performer no carrier
 * moves.
 * @param flat The hand that brings a held tool's flat face to its region;
 * none when no hand does.
 * @returns For a hand's side and the region it aims at (null for the sheet),
 * the place at a posture and a second of the action.
 */
export function prepareHandToFaceRegion(
  context: IAutoMovieMotionHumanActionContext,
  row: IAutoMovieMotionHumanHandToFaceRows.IRow,
  bones: IAutoMovieResolvedBones,
  flat?: AutoMovieHumanSide,
): (
  side: AutoMovieHumanSide,
  name: AutoMovieHumanoidRegion | null,
) => ReadPlace {
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const moving: boolean = context.carrier !== undefined;
  return (
    side: AutoMovieHumanSide,
    name: AutoMovieHumanoidRegion | null,
  ): ReadPlace => {
    if (name === null)
      return handToFaceSheetPreparePlace(context, side, row.view === "level");

    // Bind the target and its fixed collider demand before sampling. Godot's
    // AnimationMixer resolves its track cache before _blend_process reads it
    // (scene/animation/animation_mixer.cpp).
    const target: IAutoMovieMotionTarget = { kind: "self", region: name };
    const bone: AutoMovieHumanoidBone = body.surfaces.regions[name].bone;
    const asked: readonly AutoMovieHumanoidBone[] = [bone];
    const lateral: boolean = MIDLINE[bone] === undefined;
    const placeCollider:
      | ReturnType<typeof prepareHumanCollidersPlaced<ISeat>>
      | undefined =
      flat === side
        ? prepareHumanCollidersPlaced(body, asked, prepareSeated)
        : undefined;
    // The bones are read off the posture of the moment only where a region off
    // the trunk or a collider asks for them (`touchRegionFrame`).
    const posed: boolean =
      moving &&
      (placeCollider !== undefined || !isHumanTargetTrunk(bone));
    const frameOf: ReturnType<typeof prepareTouchRegionFrame> =
      prepareTouchRegionFrame(context, target);
    const resolved: ReturnType<typeof prepareResolveHumanPosture> | undefined =
      posed ? prepareResolveHumanPosture(body, asked) : undefined;
    const posedBones: ReturnType<typeof preparePoseBones> | undefined = posed
      ? preparePoseBones(body, asked)
      : undefined;
    const outward: number | undefined = row.outward;

    return (posture: IAutoMovieMotionHumanPosture, t: number): Place => {
      // Resolve only the requested world's bone on this instant's posture.
      const shown: IAutoMovieResolvedBones = posed
        ? posedBones!(
            resolved!(lateral ? posture : { ...posture, limbs: {} }).pose,
          )
        : bones;
      const touched: Place = frameOf(context.offset + t, posture, shown);
      const place: Place =
        placeCollider === undefined
          ? touched
          : {
              ...touched,
              normal: seat(touched, placeCollider(shown)[0]),
            };
      const level: number = Math.hypot(place.normal.x, place.normal.z);
      const faced: Place = row.level === true && level > 1e-6
        ? {
            ...place,
            normal: {
              x: place.normal.x / level,
              y: 0,
              z: place.normal.z / level,
            },
          }
        : place;
      return outward === undefined
        ? faced
        : {
            ...faced,
            point: AutoMovieEngineVector3.add(
              faced.point,
              AutoMovieEngineVector3.scale(faced.normal, outward),
            ),
          };
    };
  };
}
