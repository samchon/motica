import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { prepareBasePump } from "../prepared-tracks/prepareBasePump";

/**
 * Pump from a moving swing seat using its published turning instants.
 */
export function basePump<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IPump<Instant>,
): ReturnType<typeof prepareBasePump> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "seated");
  if (!entry.success) return entry;
  return prepareBasePump(
    context,
    props,
    AutoMovieMotionHumanBase.entered(context, props),
  );
}
