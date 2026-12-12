import type { IAutoMovieViewerInspectorSceneHost } from "../../inspector/IAutoMovieViewerInspectorSceneHost";
import type { IInspectorLive } from "./IInspectorLive";

/**
 * Follow the host's drawing size.
 *
 * When every side and the pixel ratio are positive and differ from the size the
 * renderer has, the renderer's drawing buffer is resized, the canvas's layout
 * is left to the page, and the mount is marked for a redraw.
 *
 * @param now The mount's renderer and redraw state.
 * @param size The host's drawing size.
 * @returns Whether the size can be drawn at.
 */
export function followInspectorSize(
  now: IFollowInspectorSizeMount,
  size: IAutoMovieViewerInspectorSceneHost.ISize,
): boolean {
  const drawable: boolean = [size.width, size.height, size.pixelRatio].every(
    (value: number): boolean => value > 0,
  );
  if (
    drawable &&
    (now.size === undefined ||
      now.size.width !== size.width ||
      now.size.height !== size.height ||
      now.size.pixelRatio !== size.pixelRatio)
  ) {
    now.renderer.setPixelRatio(size.pixelRatio);
    now.renderer.setSize(size.width, size.height, false);
    now.size = size;
    now.dirty = true;
  }
  return drawable;
}

/** The part of a mount `followInspectorSize` reads and keeps. */
interface IFollowInspectorSizeMount extends Pick<
  IInspectorLive,
  "size" | "dirty"
> {
  /** The renderer whose drawing buffer follows the size. */
  readonly renderer: Pick<
    IAutoMovieViewerInspectorSceneHost.IRenderer,
    "setPixelRatio" | "setSize"
  >;
}
