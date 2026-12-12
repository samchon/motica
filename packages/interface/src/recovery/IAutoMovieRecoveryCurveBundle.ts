import type {
  IAutoMovieRecoveryAnalyticDomain,
  IAutoMovieRecoveryHermiteCurve,
  IAutoMovieRecoveryTensorFamily,
} from "..";
import type { IAutoMovieCubicBezierCurve64 } from "../geometry/IAutoMovieCubicBezierCurve64";

/**
 * A saved recovery record whose cubic curves a basis conversion rewrites. It
 * declares the places a recovery artifact carries curves. Every one is
 * optional, so a polyline fit, a section set, a mesh observation, a
 * tensor-family bundle or an analytic publication each conforms. Every other
 * field of the record passes through a conversion unchanged.
 *
 * The runtime admission owner is the curve conversion in
 * `@automovie/recovery`, which refuses a cubic without one positive phase width
 * per span.
 */
export interface IAutoMovieRecoveryCurveBundle {
  /** The one curve of a polyline fit or a curve override. */
  curve?: IAutoMovieRecoveryCurveBundle.ICurve;

  /** The closed loops of a contour loft, by section. */
  loft?: IAutoMovieRecoveryCurveBundle.ILoft;

  /** The closed loops of an observed section set, by section. */
  sections?: readonly IAutoMovieRecoveryCurveBundle.ISection[];

  /** The open arcs and incomplete curve prefixes of each section's report. */
  reports?: readonly IAutoMovieRecoveryCurveBundle.IReport[];

  /** The replacement curves of an analytic publication. */
  curveOverrides?: readonly IAutoMovieRecoveryCurveBundle.ICurveOverride[];

  /** Tensor families whose boundary controls a conversion reissues. */
  tensorFamilies?: readonly IAutoMovieRecoveryTensorFamily[];

  /** Analytic domains whose bound controls a conversion reissues. */
  analyticDomains?: readonly IAutoMovieRecoveryAnalyticDomain[];
}

/** Curves, sections, loft, overrides and reports of a recovery curve bundle. */
export namespace IAutoMovieRecoveryCurveBundle {
  /** A saved cubic in either coefficient basis. */
  export type ICurve =
    | IAutoMovieCubicBezierCurve64
    | IAutoMovieRecoveryHermiteCurve;

  /** One section's closed loops. */
  export interface ISection {
    /** The loops, each with its curve. */
    loops: readonly ISectionLoop[];
  }

  /** The `loft` of `IAutoMovieRecoveryCurveBundle`. */
  export interface ILoft {
    /** The contour loft's sections, each with its closed loops. */
    sections: readonly IAutoMovieRecoveryCurveBundle.ISection[];
  }

  /**
   * One element of `open` of one element of `reports` of
   * `IAutoMovieRecoveryCurveBundle`.
   */
  export interface IReportOpenItem {
    /** The open arc's saved cubic. */
    curve: IAutoMovieRecoveryCurveBundle.ICurve;
  }

  /** One element of `curveOverrides` of `IAutoMovieRecoveryCurveBundle`. */
  export interface ICurveOverride {
    /** The replacement curve's saved cubic. */
    curve: IAutoMovieRecoveryCurveBundle.ICurve;
  }

  /** One element of `loops` of `ISection`. */
  export interface ISectionLoop {
    /** The closed loop's saved cubic. */
    curve: ICurve;
  }

  /** One element of `reports` of `IAutoMovieRecoveryCurveBundle`. */
  export interface IReport {
    /** The section report's open arcs. */
    open: readonly IAutoMovieRecoveryCurveBundle.IReportOpenItem[];

    /** Incomplete contour fits retained for inspection. */
    partial?: readonly IAutoMovieRecoveryCurveBundle.IReportOpenItem[];
  }
}
