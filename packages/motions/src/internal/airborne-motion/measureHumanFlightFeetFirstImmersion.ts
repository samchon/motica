import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { UP } from "../reference-frames/UP";
import { feetFirstImmersionUnreachable } from "./feetFirstImmersionUnreachable";
import { prepareFeetFirstImmersionPath } from "./prepareFeetFirstImmersionPath";
import { prepareHumanFlightFeetFirstWaterEntry } from "./prepareHumanFlightFeetFirstWaterEntry";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the marker measurement to one constant-gravity path on the action clock. */
export function measureHumanFlightFeetFirstImmersion(
  context: IAutoMovieMotionHumanActionContext,
  props: Parameters<typeof prepareHumanFlightFeetFirstWaterEntry>[1],
  resolveSupportHeight: () => IAutoMovieResult<number, IAutoMovieMotionError, null>,
): ReturnType<typeof prepareHumanFlightFeetFirstWaterEntry> {
  const { support } = props;
  const frame: IAutoMovieRigidTransform | undefined =
    support.kind === "ground" ? support.frame : undefined;
  if (frame !== undefined) {
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      UP,
    );
    if (normal.y < Math.cos((AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180))
      return refuseHumanMotion({
        kind: "base",
        axis: "support",
        value: normal.y,
        reason: "a feet-first flight requires a level launch surface",
        fix: "use an upward-facing horizontal bearing frame",
      }, context.offset, frame.position);
  }
  const height: ReturnType<typeof resolveSupportHeight> = frame === undefined
    ? resolveSupportHeight()
    : { success: true as const, value: frame.position.y };
  if (!height.success) return height;
  const measured: ReturnType<typeof prepareHumanFlightFeetFirstWaterEntry> =
    prepareHumanFlightFeetFirstWaterEntry(
      context,
      props,
      height.value,
      prepareFeetFirstImmersionPath,
    );
  if (!measured.success) return withContactWarnings(measured, height);
  const { entry } = measured.value;
  const gap: number = entry.point.y - props.water.height;
  if (Math.abs(gap) > AutoMovieEngineFilmTolerance.REFINEMENT)
    return withContactWarnings(feetFirstImmersionUnreachable(gap, context.offset + entry.time, entry.point), height, measured);
  return withContactWarnings(measured, height);
}
