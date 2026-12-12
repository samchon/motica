import type { IAutoMovieMotionHumanPropReader } from "@automovie/interface";

import {
  HUMAN_PERFORMANCE_PROP_MATERIAL,
} from "./HUMAN_PERFORMANCE_PROP_MATERIAL";
import type {
  IHumanMaterialContactSnapshot,
} from "./IHumanMaterialContactSnapshot";
import type {
  IHumanPerformancePropMaterialReader,
} from "./IHumanPerformancePropMaterialReader";
import type {
  IHumanPerformancePropSnapshot,
} from "./IHumanPerformancePropSnapshot";

/** One opening sample shared by the material outline and its displayed frame. */
export function readHumanMaterialContactSnapshot(
  reader: IHumanPerformancePropMaterialReader,
  t: number,
): IHumanMaterialContactSnapshot {
  const placed: IHumanPerformancePropSnapshot | undefined =
    reader[HUMAN_PERFORMANCE_PROP_MATERIAL]?.snapshot(t);
  const sample: IAutoMovieMotionHumanPropReader.ISnapshot | undefined =
    placed ?? reader.snapshot?.(t);
  return {
    frame: sample?.frame ?? reader.frame(t),
    posed: sample?.posed,
    ...(sample?.diagnostics === undefined ? {} : { diagnostics: sample.diagnostics }),
    placed,
  };
}
