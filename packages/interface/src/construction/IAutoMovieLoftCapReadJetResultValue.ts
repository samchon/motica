import type { IAutoMovieLoftSectionJet } from "./IAutoMovieLoftSectionJet";
import type { IAutoMovieLoftSectionNative } from "./IAutoMovieLoftSectionNative";

/** The `IJetResult`. */
export interface IAutoMovieLoftCapReadJetResultValue {
  /**
   * Evaluate local [u,v] position and partials at finite polar phase phi in
   * radians; the closure retains its prepared scalar geometry and returns
   * fresh mutable vectors on success.
   */
  native: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>;

  /**
   * Three copied rows in value, first-station and second-station order, each
   * [origin.xyz, u.xyz, v.xyz]. Origin units are mm, unitless and 1/mm; axis
   * units are unitless, 1/mm and 1/mm². Consumers preserve these mutable rows
   * while the station plan is cached.
   */
  f: number[][];
}
