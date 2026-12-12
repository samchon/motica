import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";

import {
  AutoMovieMotionHumanCustody,
} from "../../../authoring/AutoMovieMotionHumanCustody";
import { unsuitablePassBall } from "./unsuitablePassBall";

/** Admit a held sphere whose centre is also a named reach effector. */
export function chestPassSphere(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
): IAutoMovieResult<IAutoMoviePhysicalShapeSphere, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!bound.success) return bound;
  const reader: typeof bound.value = bound.value;
  const held: boolean = reader.holderAt === undefined
    ? Object.values(context.entry.holds).includes(subject)
    : reader.holderAt(context.offset)?.subject === context.subject;
  if (!held) return unsuitablePassBall(subject, context.entry.time);
  const sphere: IAutoMoviePhysicalShapeSphere | undefined =
    AutoMovieMotionHumanCustody.rigidSphere(reader.prop, "grip");
  return sphere === undefined
    ? unsuitablePassBall(subject, context.entry.time)
    : { success: true, value: sphere };
}
