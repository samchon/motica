/**
 * The first frame whose second `frame / fps` is at or after `seconds`,
 * clipped to `end`.
 *
 * The comparison is the one a drawn frame's second makes, so a span bounded by
 * these frames holds exactly the frames the picture shows inside it. A second
 * before zero gives frame zero. The film count caps the estimated frame before
 * correction, so a large second cannot make the correction step stall.
 */
export function firstFrameAtOrAfter(seconds: number, fps: number, end: number): number {
  if (seconds <= 0) return 0;
  let frame: number = Math.min(end, Math.ceil(seconds * fps));
  while (frame > 0 && (frame - 1) / fps >= seconds) --frame;
  while (frame < end && frame / fps < seconds) ++frame;
  return frame;
}
