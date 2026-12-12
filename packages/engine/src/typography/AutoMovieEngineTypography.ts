import type {
  AutoMovieVector2Tuple,
  IAutoMovieAssetProvenance,
  IAutoMovieBuildTextGeometry,
  IAutoMovieFontGlyph,
  IAutoMovieFontSource,
  IAutoMovieLayoutText,
  IAutoMovieMesh,
  IAutoMoviePlanarRegion,
  IAutoMovieTessellation,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { buildRaisedLettering as buildRaisedLetteringInternal } from "../internal/typography-layout/buildRaisedLettering";
import { buildTextGeometry as buildTextGeometryInternal } from "../internal/typography-layout/buildTextGeometry";
import { flattenQuadratic as flattenQuadraticInternal } from "../internal/typography-layout/flattenQuadratic";
import { layoutText as layoutTextInternal } from "../internal/typography-layout/layoutText";
import { regionsOfGlyph as regionsOfGlyphInternal } from "../internal/typography-layout/regionsOfGlyph";
import { validateFontSources as validateFontSourcesInternal } from "../internal/typography-layout/validateFontSources";

/** Deterministic font layout, glyph geometry and font-source admission. */
export namespace AutoMovieEngineTypography {
  /** Asset ledger context used to admit adopted font-source references. */
  export interface IFontSourceLedger {
    /** Production id whose asset uses authorize the font files. */
    production: string;

    /** Project asset provenance and use records. */
    assets: readonly IAutoMovieAssetProvenance[];
  }

  /** Extrudes a laid-out text run into closed raised lettering. */
  export function buildRaisedLettering(
    props: IAutoMovieBuildTextGeometry.IRaisedProps,
  ): IAutoMovieMesh {
    return buildRaisedLetteringInternal(props);
  }

  /** Triangulates a laid-out text run as flat glyph geometry. */
  export function buildTextGeometry(
    props: IAutoMovieBuildTextGeometry.IProps,
  ): IAutoMovieTessellation {
    const prepared: ReturnType<typeof buildTextGeometryInternal> = buildTextGeometryInternal(props);
    if (prepared.success) return prepared.value;
    throw new Error(prepared.errors[0]!.reason);
  }

  /** Lay out and triangulate authored text or locate the refused fields. */
  export function prepareTextGeometry(
    props: IAutoMovieBuildTextGeometry.IProps,
  ): ReturnType<typeof buildTextGeometryInternal> {
    return buildTextGeometryInternal(props);
  }

  /** Flattens a quadratic arc within a positive maximum chord error. */
  export function flattenQuadratic(
    start: Readonly<AutoMovieVector2Tuple>,
    control: Readonly<AutoMovieVector2Tuple>,
    end: Readonly<AutoMovieVector2Tuple>,
    tolerance: number,
  ): AutoMovieVector2Tuple[] {
    return flattenQuadraticInternal(start, control, end, tolerance);
  }

  /** Lays out text in a decoded font and a metre-sized box. */
  export function layoutText(
    props: IAutoMovieLayoutText.IProps,
  ): IAutoMovieLayoutText.IResult {
    const prepared: ReturnType<typeof layoutTextInternal> = layoutTextInternal(props);
    if (prepared.success) return prepared.value;
    throw new Error(prepared.errors[0]!.reason);
  }

  /** Flattens and groups one glyph's contours into ink regions. */
  export function regionsOfGlyph(
    glyph: IAutoMovieFontGlyph,
    scale: number,
    tolerance: number,
  ): IAutoMoviePlanarRegion[] {
    const prepared: ReturnType<typeof regionsOfGlyphInternal> =
      regionsOfGlyphInternal(glyph, scale, tolerance);
    if (prepared.success) return prepared.value;
    throw new Error(prepared.errors[0]!.reason);
  }

  /** Admits font-source records and appends any diagnostics to the collector. */
  export function validateFontSources(
    sources: readonly IAutoMovieFontSource[] | undefined,
    path: string,
    collector: IAutoMovieViolationAppendSink,
    ledger?: IFontSourceLedger,
  ): void {
    return validateFontSourcesInternal(sources, path, collector, ledger);
  }
}
