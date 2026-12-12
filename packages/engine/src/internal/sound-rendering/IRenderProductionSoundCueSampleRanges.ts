import type { IRenderProductionSoundCueSampleRangesPresentation } from "./IRenderProductionSoundCueSampleRangesPresentation";
import type { IRenderProductionSoundCueSampleRangesSource } from "./IRenderProductionSoundCueSampleRangesSource";

/** One cue's presentation span and source trim as exclusive sample ranges. */
export interface IRenderProductionSoundCueSampleRanges {
  /** Exclusive sample-frame interval on the master presentation clock. */
  presentation: IRenderProductionSoundCueSampleRangesPresentation;

  /** Exclusive sample-frame trim on the adopted mono asset's clock. */
  source: IRenderProductionSoundCueSampleRangesSource;
}
