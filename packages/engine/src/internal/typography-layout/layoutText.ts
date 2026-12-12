import type {
  IAutoMovieFontGlyph,
  IAutoMovieFontKerning,
  IAutoMovieLayoutText,
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

import { FIT } from "./FIT";
import { SPACE } from "./SPACE";
import { codePointName } from "./codePointName";

export function layoutText(
  props: IAutoMovieLayoutText.IProps,
): IAutoMovieResult<IAutoMovieLayoutText.IResult, IAutoMovieConstraintError, null> {
  function finding(
    kind: "range" | "type",
    field: string,
    value: unknown,
    expected: string,
    reason: string,
    fix: string,
  ): IAutoMovieConstraintError {
    return { domain: "constraint", kind, severity: "error", path: `$input.${field}`, value, expected, reason, fix };
  }
  const errors: IAutoMovieConstraintError[] = [];
  const { font, box }: IAutoMovieLayoutText.IProps = props;
  const lineHeight: number = props.lineHeight ?? 1;
  const align: "start" | "center" | "end" = props.align ?? "start";
  for (const [field, label, value] of [
    ["size", "text size", props.size],
    ["box.width", "box width", box.width],
    ["box.height", "box height", box.height],
    ["lineHeight", "line height", lineHeight],
  ] as const)
    if (value <= 0)
      errors.push(finding("range", field, value, `A positive ${label}`,
        `Text ${label} must be positive, not ${value}`,
        `Use a positive ${label}.`));
  if (align !== "start" && align !== "center" && align !== "end")
    errors.push(finding("type", "align", align, "Start, center or end",
      `Text align must be start, center or end, not ${String(align)}`,
      "Choose one of the declared text alignments.",
    ));
  if (errors.length !== 0) return { success: false, value: null, errors };
  const scale: number = props.size / font.unitsPerEm;

  const glyphs: Map<number, IAutoMovieFontGlyph> = new Map(
    font.glyphs.map(
      (glyph: IAutoMovieFontGlyph): [number, IAutoMovieFontGlyph] => [
        glyph.codePoint,
        glyph,
      ],
    ),
  );
  const kerning: Map<string, number> = new Map(
    font.kerning.map((pair: IAutoMovieFontKerning): [string, number] => [
      `${pair.left},${pair.right}`,
      pair.value,
    ]),
  );
  function advance(glyph: number): number {
    return glyphs.get(glyph)!.advance;
  }
  function kern(left: number, right: number): number {
    return kerning.get(`${left},${right}`) ?? 0;
  }

  // Every code point must be drawable before anything is set.
  const paragraphs: number[][] = props.text
    .split("\n")
    .map((paragraph: string, line: number): number[] =>
      [...paragraph].map((character: string, column: number): number => {
        const codePoint: number = character.codePointAt(0)!;
        if (!glyphs.has(codePoint))
          errors.push(finding("type", "text", { character, codePoint, line, column },
            "A glyph for each authored code point",
            `The font maps no glyph to ${codePointName(codePoint)}; it is never substituted`,
            "Choose a font covering this code point or replace the character.",
          ));
        return codePoint;
      }),
    );
  if (errors.length !== 0) return { success: false, value: null, errors };

  // Width in metres of a run of code points, kerning between neighbours.
  function width(run: readonly number[]): number {
    let units: number = 0;
    for (let at: number = 0; at < run.length; ++at)
      units +=
        advance(run[at]!) +
        (at + 1 < run.length ? kern(run[at]!, run[at + 1]!) : 0);
    return units * scale;
  }

  // Greedy wrap: break before the character that overflows, at the last space.
  const lines: number[][] = [];
  for (const [paragraphIndex, paragraph] of paragraphs.entries()) {
    let line: number[] = [];
    let measured: number = 0;
    for (const codePoint of paragraph) {
      measured +=
        (line.length > 0
          ? kern(line[line.length - 1]!, codePoint) * scale
          : 0) +
        advance(codePoint) * scale;
      line.push(codePoint);
      if (measured <= box.width + FIT) continue;
      const space: number = line.lastIndexOf(SPACE);
      if (space < 0) {
        const word: string = String.fromCodePoint(...line);
        return { success: false, value: null, errors: [finding("range", "text",
          { word, width: measured, paragraph: paragraphIndex },
          `A word at most ${box.width} m wide`,
          `The word "${word}" is wider than the ${box.width} m box`,
          "Use a wider box, a smaller font size or a shorter word.",
        )] };
      }
      lines.push(line.slice(0, space));
      line = line.slice(space + 1);
      measured = width(line);
      if (measured > box.width + FIT) {
        const word: string = String.fromCodePoint(...line);
        return { success: false, value: null, errors: [finding("range", "text",
          { word, width: measured, paragraph: paragraphIndex },
          `A word at most ${box.width} m wide`,
          `The word "${word}" is wider than the ${box.width} m box`,
          "Use a wider box, a smaller font size or a shorter word.",
        )] };
      }
    }
    lines.push(line);
  }

  const pitch: number =
    lineHeight * (font.ascender - font.descender + font.lineGap) * scale;
  const first: number = box.height - font.ascender * scale;
  const bottom: number =
    first - (lines.length - 1) * pitch + font.descender * scale;
  if (bottom < -FIT)
    return { success: false, value: null, errors: [finding("range", "text",
      { lines: lines.length, height: box.height - bottom },
      `Lines requiring at most ${box.height} m of height`,
      `The text's ${lines.length} lines need ${box.height - bottom} m and overflow the ${box.height} m box height`,
      "Increase the box height or reduce the font size, line spacing, or line count.",
    )] };

  const placed: IAutoMovieLayoutText.IGlyph[] = [];
  const set: IAutoMovieLayoutText.ILine[] = lines.map(
    (line: number[], index: number): IAutoMovieLayoutText.ILine => {
      const lineWidth: number = width(line);
      const baseline: number = first - index * pitch;
      let x: number =
        align === "start"
          ? 0
          : align === "center"
            ? (box.width - lineWidth) / 2
            : box.width - lineWidth;
      line.forEach((codePoint: number, at: number): void => {
        placed.push({ codePoint, x, y: baseline, line: index });
        x +=
          (advance(codePoint) +
            (at + 1 < line.length ? kern(codePoint, line[at + 1]!) : 0)) *
          scale;
      });
      return { width: lineWidth, baseline };
    },
  );
  return { success: true, value: { glyphs: placed, lines: set, scale } };
}
