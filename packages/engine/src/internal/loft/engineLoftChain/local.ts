import type {
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { local as frameLocal } from "../../surface-frame/engineLoftFrame/local";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import { readLoftChainFrame } from "../loftChainSampling/readLoftChainFrame";

/** Express world points in the section frame at a station. */
export function local(
  chain: IAutoMovieLoftChain,
  s: number,
  points: readonly (readonly [number, number, number])[],
): [number, number][] {
  const frame = readLoftChainFrame(chain, s);
  if (!frame.success) throw new Error(readGeometryFailureReason(frame));
  const f = frame.value;
  return points.map((p: readonly [number, number, number]): [number, number] =>
    frameLocal(f, p),
  );
}
