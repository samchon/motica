import type {
  AutoMovieRenderDraw,
  AutoMovieRenderDrawFilm,
} from "@automovie/render";

import type { IInspectorTransition } from "./IInspectorTransition";

/**
 * Composite a planned transition after the shown layer's records.
 *
 * The shown layer is painted through `paint` when it has weight, then held, and
 * the held layers are composited; a picture with no layer of weight is the
 * cleared canvas.
 *
 * @param transition The planned transition and its held layers.
 * @param paint Paints the shown layer.
 * @returns Whether it composited; otherwise the mount paints.
 */
export function finishInspectorTransition<
  TRenderer extends AutoMovieRenderDrawFilm.IRenderer,
>(
  transition: IInspectorTransition<TRenderer>,
  paint: () => void,
): boolean {
  const composition: AutoMovieRenderDraw.ILayerComposition | null =
    transition.composition;
  const renderer: TRenderer | null = transition.compositor;
  if (composition === null || renderer === null) return false;
  if (composition.shown !== null) {
    paint();
    transition.displays.hold(renderer, composition.shown.slot);
  }
  if (composition.layers.length === 0) {
    renderer.setRenderTarget(null);
    renderer.clear();
    return true;
  }
  transition.displays.composite(renderer, composition.layers, false);
  return true;
}
