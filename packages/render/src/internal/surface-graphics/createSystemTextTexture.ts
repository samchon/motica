import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieSurfaceGraphicLayerText,
} from "@automovie/interface";
import * as THREE from "three";

import { SYSTEM_TEXT_EM } from "./SYSTEM_TEXT_EM";
import { SYSTEM_TEXT_MAX_BOX } from "./SYSTEM_TEXT_MAX_BOX";
import { SYSTEM_TEXT_MAX_EDGE } from "./SYSTEM_TEXT_MAX_EDGE";

/**
 * Draw white glyph coverage on transparent pixels using the current browser's
 * system UI font and script fallback. The surface material supplies the
 * colour.
 *
 * Measure in a 96 px em and scale the canvas to the layer's box, with 1024 px
 * per edge at most. Break at newlines and spaces. Use the browser's ascent,
 * descent and line metrics, and refuse text that exceeds the box. The caller
 * owns the texture, which keeps the canvas's first row at the top of the face.
 *
 * Requires an OffscreenCanvas with a 2D context. Font choices and pixels depend
 * on the browser host. An explicit shot font gives the portable glyph geometry
 * path instead.
 */
export function createSystemTextTexture(
  faceWidth: number,
  faceDepth: number,
  layer: IAutoMovieSurfaceGraphicLayerText,
  path: string,
): IAutoMovieResult<THREE.CanvasTexture<OffscreenCanvas>, IAutoMovieConstraintError, null> {
  function refuse(
    field: string,
    value: unknown,
    expected: string,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
    return { success: false, value: null, errors: [{
      domain: "constraint", kind: "range", severity: "error",
      path: `${path}.${field}`, value, expected, reason, fix,
    }] };
  }
  const em: number = layer.size * faceDepth;
  const width: number = (layer.width * faceWidth * SYSTEM_TEXT_EM) / em;
  const height: number = (layer.height * faceDepth * SYSTEM_TEXT_EM) / em;
  const lineHeight: number = layer.lineHeight ?? 1;
  if (em <= 0)
    return refuse("size", layer.size, "A positive font size",
      "System surface text needs positive, bounded box and font sizes",
      "Set a positive font size for the surface text.",
    );
  for (const [field, value] of [["width", width], ["height", height], ["lineHeight", lineHeight]] as const)
    if (value <= 0 || value > SYSTEM_TEXT_MAX_BOX)
      return refuse(field, value, `A text extent within (0, ${SYSTEM_TEXT_MAX_BOX}]`,
        "System surface text needs positive, bounded box and font sizes",
        "Bring the text box and line spacing into the supported font scale.",
      );
  if (typeof OffscreenCanvas === "undefined")
    throw new Error(
      "System surface text requires a browser with OffscreenCanvas",
    );

  const scale: number = Math.min(
    1,
    SYSTEM_TEXT_MAX_EDGE / Math.max(width, height),
  );
  const canvas: OffscreenCanvas = new OffscreenCanvas(
    Math.max(1, Math.ceil(width * scale)),
    Math.max(1, Math.ceil(height * scale)),
  );
  const context: OffscreenCanvasRenderingContext2D | null =
    canvas.getContext("2d");
  if (context === null)
    throw new Error("System surface text needs a 2D canvas context");
  context.font = `${SYSTEM_TEXT_EM}px system-ui`;
  context.textBaseline = "alphabetic";
  context.direction = "ltr";
  context.scale(canvas.width / width, canvas.height / height);

  const lines: string[] = [];
  for (const paragraph of layer.text.split("\n")) {
    const [first, ...rest]: string[] = paragraph.split(" ");
    let line: string = first!;
    const firstWidth: number = context.measureText(line).width;
    if (firstWidth > width)
      return refuse("text", { word: line, width: firstWidth }, `A word at most ${width} px wide at the measuring em`,
        `System text word "${line}" is wider than its box`,
        "Widen the box, reduce the font size or shorten the word.");
    for (const word of rest) {
      const joined: string = `${line} ${word}`;
      if (context.measureText(joined).width <= width) line = joined;
      else {
        const wordWidth: number = context.measureText(word).width;
        if (wordWidth > width)
          return refuse("text", { word, width: wordWidth }, `A word at most ${width} px wide at the measuring em`,
            `System text word "${word}" is wider than its box`,
            "Widen the box, reduce the font size or shorten the word.");
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }

  const primary: TextMetrics = context.measureText("M");
  let ascent: number = primary.fontBoundingBoxAscent;
  let descent: number = primary.fontBoundingBoxDescent;
  for (const line of lines) {
    const metrics: TextMetrics = context.measureText(line);
    ascent = Math.max(ascent, metrics.actualBoundingBoxAscent);
    descent = Math.max(descent, metrics.actualBoundingBoxDescent);
  }
  const lineSize: number = ascent + descent;
  const pitch: number = lineSize * lineHeight;
  const occupiedHeight: number = lineSize + (lines.length - 1) * pitch;
  if (occupiedHeight > height)
    return refuse("text", { lines: lines.length, height: occupiedHeight }, `Text at most ${height} px high at the measuring em`,
      `System text's ${lines.length} lines are taller than its box`,
      "Increase the box height or reduce the font size, line spacing, or line count.",
    );

  const align: "start" | "center" | "end" = layer.align ?? "start";
  context.textAlign =
    align === "start" ? "left" : align === "end" ? "right" : "center";
  const x: number = align === "start" ? 0 : align === "end" ? width : width / 2;
  context.fillStyle = "#fff";
  lines.forEach((line: string, index: number): void =>
    context.fillText(line, x, ascent + index * pitch),
  );

  // Colour glyphs such as emoji also contribute only their coverage.
  context.resetTransform();
  context.globalCompositeOperation = "source-in";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const texture: THREE.CanvasTexture<OffscreenCanvas> = new THREE.CanvasTexture(
    canvas,
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  return { success: true, value: texture };
}
