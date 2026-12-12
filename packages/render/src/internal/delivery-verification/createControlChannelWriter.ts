import type { IAutoMovieControlRecord } from "@automovie/interface";

import type { IControlChannelWriter } from "./IControlChannelWriter";
import type { IControlChannelWriterProps } from "./IControlChannelWriterProps";

/**
 * Open the control channels of a render: one empty frame list per admitted
 * pass, and no mask palette until the first mask frame reports one.
 */
export function createControlChannelWriter(
  props: IControlChannelWriterProps,
): IControlChannelWriter {
  return {
    passes: props.passes,
    frameDir: props.frameDir,
    write: props.write,
    depth: props.depth,
    pose: props.pose,
    frames: props.passes.map((): IAutoMovieControlRecord.IFrame[] => []),
    mask: undefined,
  };
}
