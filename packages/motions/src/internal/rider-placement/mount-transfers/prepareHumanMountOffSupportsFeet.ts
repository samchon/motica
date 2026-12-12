import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanContactWindowSocketSelection,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanLimbSeed } from "../../body-kinematics/prepareReadHumanLimbSeed";
import { prepareHumanFootOffset } from "../../jump/prepareHumanFootOffset";
import { contactWindowSocket } from "../../law/contactWindowSocket";
import type { IHumanMountOffSupportsContactFoot } from "./IHumanMountOffSupportsContactFoot";
import type { IHumanMountOffSupportsFrame } from "./IHumanMountOffSupportsFrame";
import type { IHumanMountOffSupportsContext } from "./prepareHumanMountOffSupportsFeet-operations/IHumanMountOffSupportsContext";
import { prepareHumanMountOffSupportsFoot } from "./prepareHumanMountOffSupportsFoot";
import { prepareHumanMountOffSupportsMaterial } from "./prepareHumanMountOffSupportsMaterial";

/**
 * Prepare a named entry plant from its displayed ankle and knee. The raw
 * goal supplies the material ball socket, and the displayed joints supply
 * the branch the solver actually chose.
 */
export function prepareHumanMountOffSupportsFeet(
  context: IHumanMountOffSupportsContext,
  off: (side: AutoMovieHumanSide) => number,
): IAutoMovieResult<Partial<Record<AutoMovieHumanSide, IHumanMountOffSupportsContactFoot>>, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const { body, entry, offset: start }: IHumanMountOffSupportsContext = context;
  const held: IAutoMovieMotionHumanEntryState.ISupport[] = [];
  const requested: AutoMovieHumanoidBone[] = [];
  for (const side of ["left", "right"] as const) {
    const bearing: IAutoMovieMotionHumanEntryState.ISupport | undefined =
      entry.supports.find(
        (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean => {
          if (
            contact.part !== `${side}Foot` ||
            contact.kind !== "plant" ||
            contact.support.kind !== "prop" ||
            contact.support.point === undefined
          )
            return false;
          const socket:
            | IAutoMovieMotionHumanContactWindowSocketSelection
            | undefined = contactWindowSocket(contact.socket);
          return (
            (socket?.type === "named" && socket.name === "ball") ||
            socket?.type === "point"
          );
        },
      );
    if (bearing === undefined || !entry.feet[side].planted) continue;
    held.push(bearing);
    // Each side is visited once, so its lower leg is requested once.
    requested.push(side === "left" ? "leftLowerLeg" : "rightLowerLeg");
  }
  const out: Partial<Record<AutoMovieHumanSide, IHumanMountOffSupportsContactFoot>> = {};
  if (requested.length === 0) return { success: true, value: out };
  const bones: IAutoMovieResolvedBones = preparePoseBones(
    body,
    requested,
  )(entry.pose);
  for (const bearing of held) {
    if (bearing.support.kind !== "prop") continue;
    const binding: ReturnType<typeof readHumanPropBinding> =
      readHumanPropBinding(context, bearing.support.subject);
    warnings.push(...(binding.warnings ?? []));
    if (!binding.success) {
      errors.push(...binding.errors);
      continue;
    }
    const prop: ReturnType<IHumanMountOffSupportsContext["prop"]> = binding.value;
    const name: string | undefined = bearing.support.point;
    const socket:
      | IAutoMovieMotionHumanContactWindowSocketSelection
      | undefined = contactWindowSocket(bearing.socket);
    if (
      socket?.type === "point" &&
      !prop.prop.affordances?.some(
        (site: IAutoMovieAffordance): boolean => site.id === name && site.kind === "stirrup",
      )
    )
      continue;
    const side: AutoMovieHumanSide =
      bearing.part === "leftFoot" ? "left" : "right";
    const displayed: IAutoMovieMotionHumanEntryState.IFoot = entry.feet[side];
    const knee: IAutoMovieResolvedBone | undefined =
      bones[
        side === "left"
          ? AutoMovieEngineBoneIndex.leftLowerLeg
          : AutoMovieEngineBoneIndex.rightLowerLeg
      ];
    if (knee === undefined) continue;
    const measured: ReturnType<typeof prepareHumanMountOffSupportsMaterial> = prepareHumanMountOffSupportsMaterial(
      prop,
      name,
      start,
      off(side),
      {
        position: displayed.ankle,
        rotation: displayed.rotation,
      },
    );
    warnings.push(...(measured.warnings ?? []));
    if (!measured.success) {
      errors.push(...measured.errors);
      continue;
    }
    const frame: IHumanMountOffSupportsFrame | undefined = measured.value;
    if (frame === undefined) continue;
    const limb: "leftLeg" | "rightLeg" =
      side === "left" ? "leftLeg" : "rightLeg";
    const seed: IAutoMovieSwivelSeed | null = prepareReadHumanLimbSeed(
      body,
      limb,
    )(entry.pose);
    out[side] = {
      ...prepareHumanMountOffSupportsFoot(
        {
          point: displayed.ankle,
          rotation: displayed.rotation,
          bend: knee.worldPosition,
          contact:
            socket?.type === "point"
              ? socket.point
              : (entry.posture.limbs[limb]?.contact ??
                prepareHumanFootOffset(body, side, "ball")()),
          planted: true,
          ...(seed === null ? {} : { seed }),
        },
        frame,
      ),
      contact: bearing,
    };
  }
  return errors.length === 0
    ? { success: true, value: out, warnings }
    : { success: false, value: null, errors, warnings };
}
