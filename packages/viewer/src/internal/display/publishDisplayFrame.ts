import type { AutoMovieViewerDisplay } from "../../display/AutoMovieViewerDisplay";

/**
 * Dispatch `automovie:completed-frame` on a canvas that opted in.
 *
 * A canvas opts in with `data-automovie-frame-observer="on"`. The draw
 * producer that completed the frame calls it. An unobserved canvas allocates
 * no event. The canvas's own synchronous `dispatchEvent` delivers it, so
 * separately bundled consumers receive it, typed through
 * `HTMLElementEventMap`. An explicit redraw reports a change even when camera,
 * clock and model match the preceding frame, because graphics recovery needs
 * its new pixels; any other frame keeps the producer's idle or change
 * classification. The event grants capture authority and checks no validation
 * or delivery gate.
 *
 * @param request Canvas, completed frame and whether it was an explicit redraw.
 */
export function publishDisplayFrame(
  request: AutoMovieViewerDisplay.IPublishCompletedFrameRequest,
): void {
  const { canvas, frame, explicitDraw = false } = request;
  if (canvas.getAttribute?.("data-automovie-frame-observer") !== "on") return;
  canvas.dispatchEvent?.(
    new CustomEvent<AutoMovieViewerDisplay.ICompletedFrame>(
      "automovie:completed-frame",
      { detail: explicitDraw ? { ...frame, changed: true } : frame },
    ),
  );
}
