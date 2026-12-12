import type { IAutoMovieColor } from "../color/IAutoMovieColor";
import type { IAutoMovieSurfaceGraphicLayer } from "./IAutoMovieSurfaceGraphicLayer";

/**
 * Flat lettering set in the box from a shot font or the renderer's system UI
 * font. The system font and script fallback depend on the host's fonts.
 *
 * A newline breaks a line and a line wider than the box wraps at spaces. A
 * word wider than the box or lines taller than it are refused. An explicit
 * font is decoded before drawing, then the engine lays out and triangulates
 * its glyphs and refuses unmapped code points. When omitted, a browser canvas
 * uses `system-ui` to shape and rasterize the text on the face.
 */
export interface IAutoMovieSurfaceGraphicLayerText
  extends IAutoMovieSurfaceGraphicLayer.IBox {
  /** Discriminant. */
  kind: "text";

  /** Id in the shot's `fonts` list. Omit to use the browser's system UI font. */
  font?: string;

  /**
   * The text to set; nonempty.
   *
   * @minLength 1
   */
  text: string;

  /**
   * Em size as a positive fraction of the face's height; `render` multiplies
   * it by the surface's `depth` to get metres.
   */
  size: number;

  /** Linear colour of the letters; its alpha blends over what lies beneath. */
  color: IAutoMovieColor;

  /** Line alignment in the box; default `"start"`, the reader's left. */
  align?: "start" | "center" | "end";

  /**
   * Line pitch multiplier, default 1. The base is ascent plus descent and the
   * line gap when an explicit font supplies one.
   */
  lineHeight?: number;
}
