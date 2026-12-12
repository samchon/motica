/**
 * A transverse wave's chord slope as a sinusoid of the wave's phase `θ`: its
 * lateral rise over its rest length is `sine · sin θ + cosine · cos θ`.
 */
export interface ITransverseChord {
  /** The slope's coefficient of `sin θ`. */
  sine: number;

  /** The slope's coefficient of `cos θ`. */
  cosine: number;
}
