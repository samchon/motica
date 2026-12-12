import type { IAutoMovieConstraintError, IAutoMovieFont, IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSurfaceGraphicLayerText } from "@automovie/interface";

import type { IBuildSurfaceGraphicKeyProps } from "./IBuildSurfaceGraphicKeyProps";
import type { ISurfaceGraphicMesh } from "./ISurfaceGraphicMesh";
import { fontSourceFinding } from "../font-decoding/fontSourceFinding";
import { createSurfaceGraphicMaterial } from "./createSurfaceGraphicMaterial";
import { createSurfaceGraphicQuad } from "./createSurfaceGraphicQuad";
import { createSurfaceGraphicText } from "./createSurfaceGraphicText";
import { createSystemTextTexture } from "./createSystemTextTexture";
import { surfaceGraphicMesh } from "./surfaceGraphicMesh";

/**
 * Build the text mesh with the explicit font or a system-font coverage map.
 */
export function surfaceGraphicTextMesh(
  layer: IAutoMovieSurfaceGraphicLayerText,
  props: IBuildSurfaceGraphicKeyProps,
  path: string,
): IAutoMovieResult<ISurfaceGraphicMesh, IAutoMovieConstraintError | IAutoMovieGeometryError, ISurfaceGraphicMesh | null> {
  const { width, depth, graphic, owned }: typeof props = props;
  if (layer.font !== undefined) {
    const font: IAutoMovieFont | undefined = props.font(layer.font);
    if (font === undefined)
      return {
        success: false,
        value: null,
        errors: [fontSourceFinding(`${path}.font`, layer.font,
          "A decoded font in the shot's font list.",
          `Surface graphic text has no decoded font "${layer.font}"`,
          "Name a valid shot font or omit the authored font override.",
        )],
      };
    const lettering: ReturnType<typeof createSurfaceGraphicText> =
      createSurfaceGraphicText(width, depth, layer, font, path);
    const mesh: ISurfaceGraphicMesh | null = lettering.value === null ? null : surfaceGraphicMesh(
      lettering.value, createSurfaceGraphicMaterial(graphic.emission, layer.color), owned,
    );
    return lettering.success ? { ...lettering, value: mesh! } : { ...lettering, value: mesh };
  }

  const texture: ReturnType<typeof createSystemTextTexture> = createSystemTextTexture(
    width,
    depth,
    layer,
    path,
  );
  if (!texture.success) return texture;
  owned.push(texture.value);
  return { success: true, value: surfaceGraphicMesh(
    createSurfaceGraphicQuad(width, depth, layer),
    createSurfaceGraphicMaterial(graphic.emission, layer.color, texture.value),
    owned,
  ) };
}
