import type { IAutoMovieLoftSectionBoundary } from "./IAutoMovieLoftSectionBoundary";
import type { IAutoMovieLoftSectionSource } from "./IAutoMovieLoftSectionSource";
import type { IAutoMovieLoftViewSource } from "./IAutoMovieLoftViewSource";

/** The `kind: "mixed"` variant of `ISpan`. */
export interface IAutoMovieLoftSectionConnectSpanMixed {
  /**
   * Blend two complete generating laws at equal phase with a quintic station
   * weight: a native law and an opposite law, each a native scalar bridge, a
   * bound basis endpoint or a prepared view source.
   */
  kind: "mixed";

  /** Inclusive lower physical station in millimetres. */
  from: number;

  /**
   * Inclusive upper physical station in millimetres, strictly greater than
   * from with a finite difference.
   */
  to: number;

  /**
   * The law whose weight is one at its end. A native scalar bridge on the same
   * bounds matches its actual native endpoint and a declared constant extension
   * at the other end. A prepared view source (a feature line's own family) is
   * read at every station of the span and must cover its bounds.
   */
  native:
    | IAutoMovieLoftSectionBoundary.IBridge
    | IAutoMovieLoftViewSource.ISource;

  /**
   * End where native weight is one: bottom means from, top means to, and the
   * opposite weight is zero at the other end. Inside means the native law owns
   * the span's core, from + taper to to - taper, and the opposite law both
   * ends, a feature line on its own station domain. First and second
   * physical-station weight derivatives vanish at every end of a ramp.
   */
  nativeEnd: "bottom" | "top" | "inside";

  /**
   * With nativeEnd inside, the length of each ramp in millimetres, positive and
   * at most half the span. Absent otherwise.
   *
   * @exclusiveMinimum 0
   */
  taper?: number;

  /**
   * The opposite law. A bound endpoint at the opposite end is required by the
   * reader to have field.kind = basis; its complete coefficient jets define a
   * quadratic station extension before blending, and changing the layer
   * requires rebinding this record. A prepared view source (the plain family
   * the line stands on) is read at every station of the span and must cover its
   * bounds.
   */
  basis:
    | IAutoMovieLoftSectionSource.IEndpoint
    | IAutoMovieLoftViewSource.ISource;
}
