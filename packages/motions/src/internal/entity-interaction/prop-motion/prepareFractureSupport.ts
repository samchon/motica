import type { IAutoMovieMotionProp, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import type { IFractureCapture } from "./IFractureCapture";
import type { IFractureSupport } from "./IFractureSupport";
import { fractureBottom } from "./fractureBottom";
import { prepareFractureCapture } from "./prepareFractureCapture";
import { prepareFractureFloor } from "./prepareFractureFloor";

/** Bind the captured geometry and the floor on the film clock. */
export function prepareFractureSupport(
  props: AutoMovieMotionProp.IFractureFall,
):
  | IAutoMovieResult.ISuccess<IFractureSupport, IAutoMovieMotionProp.IError<"span" | "source" | "floor">>
  | IAutoMovieResult.IFailure<IFractureCapture | null, IAutoMovieMotionProp.IError<"span" | "source" | "floor">> {
  const capture: ReturnType<typeof prepareFractureCapture> =
    prepareFractureCapture(props);
  if (!capture.success) return capture;
  const { frame, shards }: IFractureCapture = capture.value;
  let bottom: number = Infinity;
  for (const shard of shards)
    bottom = Math.min(bottom, fractureBottom(shard, frame.rotation));
  const floor: ReturnType<typeof prepareFractureFloor> = prepareFractureFloor(
    props.floor - bottom,
    props.floor,
  );
  if (!floor.success) return { ...floor, value: capture.value };
  return { success: true, value: { ...capture.value, floor: floor.value } };
}
