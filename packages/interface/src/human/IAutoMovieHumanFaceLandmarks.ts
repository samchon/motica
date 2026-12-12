import type { AutoMovieVector3Tuple } from "../geometry/AutoMovieVector3Tuple";

/**
 * A face's anthropometric landmarks from its construction, millimetres in the
 * registered figure frame: +X forward, +Y up and +Z anatomical right.
 * Bilateral landmarks are the person's right ones; the left ones mirror them
 * across the median plane.
 *
 * The thin-plate spline that carries MakeHuman's face targets onto the face
 * registers HM08's same landmarks onto these (#5089).
 *
 * References: L. G. Farkas, Anthropometry of the Head and Face, 2nd ed., Raven
 * Press, 1994; ISO 8559-1:2017.
 */
export interface IAutoMovieHumanFaceLandmarks {
  /** Nasion, the deepest point of the nose root's median profile. */
  nasion: AutoMovieVector3Tuple;

  /** Pronasale, the most protruded point of the nasal tip. */
  pronasale: AutoMovieVector3Tuple;

  /** Subnasale, where the columella meets the upper lip. */
  subnasale: AutoMovieVector3Tuple;

  /** Stomion, the oral fissure's median point with the lips closed. */
  stomion: AutoMovieVector3Tuple;

  /** Labrale inferius, the lower vermilion line's median point. */
  labraleInferius: AutoMovieVector3Tuple;

  /** Sublabiale, the labiomental fold's deepest median point. */
  sublabiale: AutoMovieVector3Tuple;

  /** Pogonion, the chin's most anterior median point. */
  pogonion: AutoMovieVector3Tuple;

  /** Menton, the lowest median point under the chin. */
  menton: AutoMovieVector3Tuple;

  /** The right eyeball's centre. */
  globe: AutoMovieVector3Tuple;

  /** Endocanthion, the right eye fissure's inner commissure. */
  endocanthion: AutoMovieVector3Tuple;

  /** Exocanthion, the right eye fissure's outer commissure. */
  exocanthion: AutoMovieVector3Tuple;

  /** Cheilion, the mouth's right corner. */
  cheilion: AutoMovieVector3Tuple;

  /** Tragion, the right tragus's upper notch. */
  tragion: AutoMovieVector3Tuple;
}
