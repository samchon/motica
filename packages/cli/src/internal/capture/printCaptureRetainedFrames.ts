import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";

/**
 * Print a retained lookup as one JSON line without the PNG bytes, which stay
 * at their recorded file. An unavailable frame is unverified evidence, so it
 * sets status 1 like an undrawn capture cell.
 */
export function printCaptureRetainedFrames(
  write: (text: string) => void,
  found: AutoMovieCliCaptureTypes.IRetainedFrames,
): number {
  let status: number = 0;
  write(
    JSON.stringify({
      requested: found.requested,
      truncated: found.truncated,
      frames: found.frames.map((frame) => {
        const { frame: index, picture } = frame.value;
        if (!frame.success || picture === null) {
          status = 1;
          return {
            success: false,
            frame: index,
            reason: frame.success
              ? "The retained frame contains no verified PNG."
              : frame.errors.map(({ reason }) => reason).join("\n"),
          };
        }
        const { file, fileSha256, inspection, presentation } = picture;
        return {
          success: true,
          frame: index,
          file,
          fileSha256,
          inspection,
          ...(presentation === undefined ? {} : { presentation }),
        };
      }),
    }) + "\n",
  );
  return status;
}
