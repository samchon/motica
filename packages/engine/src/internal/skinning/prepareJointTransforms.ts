import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieHelperBone,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSkinRollHelper,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHelperLocal } from "../helper-joints/IHelperLocal";
import { indexResolvedBones } from "../kinematics/indexResolvedBones";
import { inverse, multiply, rotateVector } from "../rotation/quaternion";
import { BONE_INDEX } from "../skeleton-bones/BONE_INDEX";
import type { IBoundJoint } from "./IBoundJoint";
import type { IJointTransform } from "./IJointTransform";
import { resolveSkinRollHelperRotation } from "./resolveSkinRollHelperRotation";
import { writeJointStretch } from "./writeJointStretch";

/**
 * Prepare a skin joint-transform evaluator supporting canonical humanoid bones,
 * VRM-style roll-constrained twist helpers and the skeleton's posed helpers,
 * writing into a reused scratch array so warm pose updates allocate nothing per
 * joint.
 *
 * A skeleton helper rides its parent, a humanoid bone or an earlier helper, by
 * the local frame the caller resolved from the pose (`prepareHelperLocals`),
 * one per helper in `helpers` order; omitted, every helper rests.
 *
 * A helper's local scale scales the skin it carries about its origin along
 * its posed axes: in bind space, along its rest axes about its rest origin
 * before its rigid transform, the non-rigid part Kavan et al. 2008
 * ("Geometric skinning with approximate dual quaternion blending", section
 * 4.1) separate from the blended rigid part. Its children ride the unscaled
 * frame.
 */
export function prepareJointTransforms(
  joints: readonly AutoMovieSkinJoint[],
  rest: readonly IAutoMovieResolvedBone[],
  rollHelpers?: readonly IAutoMovieSkinRollHelper[],
  helpers?: readonly IAutoMovieHelperBone[],
): (
  posed: readonly IAutoMovieResolvedBone[],
  helperLocals?: readonly IHelperLocal[],
) => readonly IJointTransform[] {
  const restBones: IAutoMovieResolvedBones = indexResolvedBones(rest);
  const rollByName: Map<string, IAutoMovieSkinRollHelper> = new Map(
    (rollHelpers ?? []).map(
      (helper: IAutoMovieSkinRollHelper): [string, IAutoMovieSkinRollHelper] => [
        helper.name,
        helper,
      ],
    ),
  );
  const chain: IHelperLink[] = prepareHelperChain(helpers ?? [], restBones);
  const chainByName: Map<AutoMovieSkinHelperBone, number> = new Map(
    chain.map((link: IHelperLink, index: number): [
      AutoMovieSkinHelperBone,
      number,
    ] => [link.helper.bone, index]),
  );
  const bound: IBoundJoint[] = joints.map(
    (joint: AutoMovieSkinJoint): IBoundJoint => {
      const link: number | undefined = chainByName.get(
        joint as AutoMovieSkinHelperBone,
      );
      if (link !== undefined)
        return {
          joint,
          bone: -1,
          parentBone: -1,
          sourceBone: -1,
          helper: null,
          link,
          sourceRestLocal: null,
          rest: {
            position: chain[link]!.restPosition,
            inverse: inverse(chain[link]!.restRotation),
          },
        };
      const helper: IAutoMovieSkinRollHelper | undefined = rollByName.get(joint);
      if (helper !== undefined) {
        const parentBone: number = BONE_INDEX[helper.parent];
        const sourceBone: number = BONE_INDEX[helper.source];
        const parentRest: IAutoMovieResolvedBone | undefined =
          restBones[parentBone];
        const sourceRest: IAutoMovieResolvedBone | undefined =
          restBones[sourceBone];
        if (parentRest === undefined || sourceRest === undefined)
          return {
            joint,
            bone: -1,
            parentBone,
            sourceBone,
            helper,
            link: -1,
            sourceRestLocal: null,
            rest: null,
          };
        return {
          joint,
          bone: -1,
          parentBone,
          sourceBone,
          helper,
          link: -1,
          sourceRestLocal: sourceRest.localRotation,
          rest: {
            position: ride(parentRest, helper.rest.translation),
            inverse: inverse(
              multiply(parentRest.worldRotation, helper.rest.rotation),
            ),
          },
        };
      }
      const bone: number = BONE_INDEX[joint as AutoMovieHumanoidBone];
      const r: IAutoMovieResolvedBone | undefined =
        bone === undefined ? undefined : restBones[bone];
      return {
        joint,
        bone: bone ?? -1,
        parentBone: -1,
        sourceBone: -1,
        helper: null,
        link: -1,
        sourceRestLocal: null,
        rest:
          r === undefined
            ? null
            : {
                position: r.worldPosition,
                inverse: inverse(r.worldRotation),
              },
      };
    },
  );
  const output: IJointTransform[] = bound.map(
    (): IJointTransform => ({
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      translation: { x: 0, y: 0, z: 0 },
      dual: { x: 0, y: 0, z: 0, w: 0 },
      scaled: false,
      stretch: new Float64Array(9),
      offset: { x: 0, y: 0, z: 0 },
    }),
  );
  return (
    posed: readonly IAutoMovieResolvedBone[],
    helperLocals?: readonly IHelperLocal[],
  ): readonly IJointTransform[] => {
    const posedBones: IAutoMovieResolvedBones = indexResolvedBones(posed);
    // Each helper's posed frame, parents first, once per call.
    for (let i: number = 0; i < chain.length; ++i) {
      const link: IHelperLink = chain[i]!;
      const parent: IFrame | undefined =
        link.parentLink >= 0
          ? chain[link.parentLink]!.posed
          : posedBones[link.parentBone];
      if (parent === undefined)
        throw new Error(
          `skin helper "${link.helper.bone}" rides "${link.helper.parent}", which the posed bones lack`,
        );
      const local: IHelperLocal = helperLocals?.[i] ?? link.helper.rest;
      link.posed.worldPosition = ride(parent, local.translation);
      link.posed.worldRotation = multiply(parent.worldRotation, local.rotation);
    }
    for (let i: number = 0; i < bound.length; ++i) {
      const entry: IBoundJoint = bound[i]!;
      let worldPosition: IAutoMovieVector3;
      let worldRotation: IAutoMovieQuaternion;
      if (entry.link >= 0) {
        const frame: IFrame = chain[entry.link]!.posed;
        worldPosition = frame.worldPosition;
        worldRotation = frame.worldRotation;
      } else if (entry.helper !== null) {
        const parentPosed: IAutoMovieResolvedBone | undefined =
          posedBones[entry.parentBone];
        const sourcePosed: IAutoMovieResolvedBone | undefined =
          posedBones[entry.sourceBone];
        if (
          entry.rest === null ||
          entry.sourceRestLocal === null ||
          parentPosed === undefined ||
          sourcePosed === undefined
        )
          throw new Error(
            `skin roll helper "${entry.joint}" is missing its parent or source bone from the ${entry.rest === null ? "rest" : "posed"} bones`,
          );
        const helperLocal: IAutoMovieQuaternion = resolveSkinRollHelperRotation(
          entry.sourceRestLocal,
          sourcePosed.localRotation,
          entry.helper,
        );
        worldPosition = ride(parentPosed, entry.helper.rest.translation);
        worldRotation = multiply(parentPosed.worldRotation, helperLocal);
      } else {
        const p: IAutoMovieResolvedBone | undefined =
          entry.bone >= 0 ? posedBones[entry.bone] : undefined;
        if (entry.rest === null || p === undefined)
          throw new Error(
            `skin joint "${entry.joint}" is missing from the ${entry.rest === null ? "rest" : "posed"} bones`,
          );
        worldPosition = p.worldPosition;
        worldRotation = p.worldRotation;
      }
      const restFrame = entry.rest!;
      const rotation: IAutoMovieQuaternion = multiply(
        worldRotation,
        restFrame.inverse,
      );
      const turned: IAutoMovieVector3 = rotateVector(
        rotation,
        restFrame.position,
      );
      const tx: number = worldPosition.x - turned.x;
      const ty: number = worldPosition.y - turned.y;
      const tz: number = worldPosition.z - turned.z;
      const rx: number = rotation.x;
      const ry: number = rotation.y;
      const rz: number = rotation.z;
      const rw: number = rotation.w;
      const slot: IJointTransform = output[i]!;
      slot.rotation.x = rx;
      slot.rotation.y = ry;
      slot.rotation.z = rz;
      slot.rotation.w = rw;
      slot.translation.x = tx;
      slot.translation.y = ty;
      slot.translation.z = tz;
      // dual = 0.5 * (t, 0) * r
      slot.dual.x = 0.5 * (tx * rw + ty * rz - tz * ry);
      slot.dual.y = 0.5 * (ty * rw + tz * rx - tx * rz);
      slot.dual.z = 0.5 * (tz * rw + tx * ry - ty * rx);
      slot.dual.w = 0.5 * (-tx * rx - ty * ry - tz * rz);
      const scale: IAutoMovieVector3 | undefined =
        entry.link >= 0 ? helperLocals?.[entry.link]?.scale : undefined;
      slot.scaled =
        scale !== undefined &&
        (scale.x !== 1 || scale.y !== 1 || scale.z !== 1);
      if (slot.scaled)
        writeJointStretch(
          slot,
          chain[entry.link]!.restRotation,
          chain[entry.link]!.restPosition,
          scale!,
        );
    }
    return output;
  };
}

interface IFrame {
  worldPosition: IAutoMovieVector3;
  worldRotation: IAutoMovieQuaternion;
}

interface IHelperLink {
  helper: IAutoMovieHelperBone;
  /** The parent's humanoid bone index, or -1 when it is a helper. */
  parentBone: number;
  /** The parent's place in the chain, or -1 when it is a humanoid bone. */
  parentLink: number;
  restPosition: IAutoMovieVector3;
  restRotation: IAutoMovieQuaternion;
  posed: IFrame;
}

function prepareHelperChain(
  helpers: readonly IAutoMovieHelperBone[],
  restBones: IAutoMovieResolvedBones,
): IHelperLink[] {
  const chain: IHelperLink[] = [];
  for (const helper of helpers) {
    const parentLink: number = chain.findIndex(
      (link: IHelperLink): boolean => link.helper.bone === helper.parent,
    );
    const parentBone: number =
      parentLink >= 0 ? -1 : BONE_INDEX[helper.parent as AutoMovieHumanoidBone];
    const parent: IFrame | undefined =
      parentLink >= 0
        ? {
            worldPosition: chain[parentLink]!.restPosition,
            worldRotation: chain[parentLink]!.restRotation,
          }
        : parentBone === undefined
          ? undefined
          : restBones[parentBone];
    if (parent === undefined)
      throw new Error(
        `skin helper "${helper.bone}" rides "${helper.parent}", which neither the rest bones nor an earlier helper resolve`,
      );
    const restPosition: IAutoMovieVector3 = ride(parent, helper.rest.translation);
    const restRotation: IAutoMovieQuaternion = multiply(
      parent.worldRotation,
      helper.rest.rotation,
    );
    chain.push({
      helper,
      parentBone,
      parentLink,
      restPosition,
      restRotation,
      posed: { worldPosition: restPosition, worldRotation: restRotation },
    });
  }
  return chain;
}

function ride(parent: IFrame, translation: IAutoMovieVector3): IAutoMovieVector3 {
  const offset: IAutoMovieVector3 = rotateVector(parent.worldRotation, translation);
  return {
    x: parent.worldPosition.x + offset.x,
    y: parent.worldPosition.y + offset.y,
    z: parent.worldPosition.z + offset.z,
  };
}
