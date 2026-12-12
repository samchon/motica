/**
 * Where a viseme's consonant closes the tongue on the mouth's roof: the
 * tongue's point that touches, and the place it touches on the midline.
 */
export interface IHumanVisemeTongueContact {
  /**
   * The tongue's point: its tip, or its dorsum's top at the molars' section
   * (`IAutoMovieHumanTongueRest.molars`).
   */
  point: "tip" | "dorsum";

  /**
   * The place: the upper central incisors' incisal edge
   * (`IAutoMovieHumanOralAnatomy.edge`), the alveolar ridge (`ridge`), the
   * palate's lining midway between the ridge and the vault (`postalveolar`),
   * or the palate's lining over the molars' section (`palate`).
   */
  place: "edge" | "ridge" | "postalveolar" | "palate";

  /**
   * Whether the place is an estimate rather than the consonant's place of
   * articulation: a sibilant or approximant that narrows the tract short of
   * closing it, held here at contact.
   */
  estimate: boolean;
}
