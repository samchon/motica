import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSupport,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import type { IAimed } from "./IAimed";
import type { ISide } from "./ISide";
import type { ISupportContactForm } from "./ISupportContactForm";
import type { SupportContactForm } from "./SupportContactForm";
import { prepareBone } from "./prepareBone";
import { prepareFoot } from "./prepareFoot";
import { prepareHand } from "./prepareHand";
import { prepareHeel } from "./prepareHeel";
import { prepareTrunk } from "./prepareTrunk";
import { supportContactOnFloor } from "./supportContactOnFloor";
import { toeDown } from "./toeDown";

/**
 * Prepare contact forms for one unchanged body operation. Foot normals come
 * from the original quiet stance at the first requested foot normal; only the
 * two resulting local vectors survive that measurement.
 * Parameter body: The unchanged body, canonical rig and anatomical surfaces.
 * Parameter normals: Whether the consumer needs target normals; false only for
 * point observations.
 * Parameter heelOutward: The stationary heel contact's material normal.
 * Parameter demandedToes: The toe frames a known support sequence will use.
 * Returns: Contact forms with the original normal fields by default, or their
 * point-only geometry when normals is false, by the contact and then by where
 * it is aimed.
 */
export function prepareSupportContactForm(
  body: IAutoMovieMotionHumanBody,
  normals: boolean = true,
  heelOutward?: IAutoMovieVector3,
  demandedToes?: readonly ToeBone[],
): SupportContactForm {
  let quietPose: IAutoMoviePose | undefined;
  const toes = new Map<ToeBone, ISide["toe"]>();
  function quietToe(bone: ToeBone): ISide["toe"] {
    if (!normals) return undefined;
    if (toes.has(bone)) return toes.get(bone);
    quietPose ??= prepareResolveHumanPosture(body)(prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0)).pose;
    const demanded = demandedToes?.includes(bone) ? demandedToes : [bone];
    const bones: IAutoMovieResolvedBones = preparePoseBones(body, demanded)(quietPose);
    for (const name of demanded) toes.set(name, toeDown(bones[AutoMovieEngineBoneIndex[name]]));
    return toes.get(bone);
  }
  const left: ISide = {
    toes: "leftToes",
    get toe() { return quietToe("leftToes"); },
    heel: body.surfaces.sockets.heelLeft,
    foot: /^left(Foot|Toes)$/,
    shin: "leftLowerLeg",
    shinBearing: /^leftLowerLeg$/,
    knee: body.surfaces.regions.kneeLeft,
    hand: "leftHand",
    handBearing: /^left(Hand|Thumb|Index|Middle|Ring|Little)/,
  };
  const right: ISide = {
    toes: "rightToes",
    get toe() { return quietToe("rightToes"); },
    heel: body.surfaces.sockets.heelRight,
    foot: /^right(Foot|Toes)$/,
    shin: "rightLowerLeg",
    shinBearing: /^rightLowerLeg$/,
    knee: body.surfaces.regions.kneeRight,
    hand: "rightHand",
    handBearing: /^right(Hand|Thumb|Index|Middle|Ring|Little)/,
  };
  const trunk: Partial<Record<"seat" | "back" | "front", ReturnType<typeof prepareTrunk>>> = {};
  return (c: IAutoMovieMotionHumanSupport.IContact) => {
    const side: ISide = c.part.startsWith("left") ? left : right;
    const form: (aimed: IAimed) => ISupportContactForm = c.part.endsWith("Foot")
      ? c.socket === "heel"
        ? prepareHeel(side.heel, normals ? heelOutward : undefined)
        : prepareFoot(side, c, normals)
      : c.part === "seat"
        ? trunk.seat ??= prepareTrunk(
            body.surfaces.regions.seat,
            /^(hips|leftUpperLeg|rightUpperLeg)$/,
            normals,
          )
        : c.part === "back"
          ? trunk.back ??= prepareTrunk(
              body.surfaces.regions.upperBack,
              /^(chest|upperChest)$/,
              normals,
            )
          : c.part === "front"
            ? trunk.front ??= prepareTrunk(
                body.surfaces.regions.abdomen,
                /^(hips|spine|chest)$/,
                normals,
              )
            : c.part.endsWith("Knee")
              ? prepareBone(side.shin, side.knee, side.shinBearing, normals)
              : prepareHand(body, side, c, normals);
    return (aimed) => {
      const point: IAutoMovieVector3 = aimed ?? { x: 0, y: 0, z: 0 };
      const floor: boolean = supportContactOnFloor(point);
      return form({
        point,
        floor,
        axes: aimed === null ? [] : floor ? ["x", "z"] : ["x", "y", "z"],
      });
    };
  };
}

type ToeBone = "leftToes" | "rightToes";
