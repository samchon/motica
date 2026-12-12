import type { AutoMovieViseme } from "@automovie/interface";

import type { IHumanVisemeTongueContact } from "./IHumanVisemeTongueContact";

/**
 * The tongue's contact under each of Meta's visemes that moves it; every
 * other viseme (`sil`, `PP`, `FF`, `aa`, `E`, `I`, `O`, `U`) leaves the
 * tongue at rest on the jaw.
 *
 * Each viseme stands for its consonants (Meta's viseme reference), and each
 * consonant's place of articulation sets the contact (Ladefoged and Johnson):
 * `TH` the dental fricatives of "think" and "that", the tip on the upper
 * incisors' edge; `DD` /t, d/ and `nn` /n, l/, alveolar stops, nasal and
 * lateral, the tip on the alveolar ridge; `kk` /k, g/, the dorsum on the
 * palate over the molars (Source). `SS` /s, z/ narrows a groove under the
 * ridge, `CH` the postalveolar /tʃ, dʒ, ʃ/ behind it and `RR` /r/ bunches
 * or curls toward the palate behind the ridge, none closing the tract: each
 * holds at contact here, the tip on the ridge for `SS` and on the palate
 * midway between the ridge and the vault for `CH` and `RR` (ESTIMATE, the
 * nearest closure to each narrowing).
 *
 * References: Meta, "Viseme reference", Oculus Lipsync for Unity
 * (developers.meta.com/horizon/documentation/unity/audio-ovrlipsync-viseme-reference);
 * P. Ladefoged and K. Johnson, A Course in Phonetics, 7th ed., Cengage 2015,
 * ch. 1 and 7, the places of articulation.
 */
export const HUMAN_VISEME_TONGUE_CONTACTS: Readonly<
  Partial<Record<AutoMovieViseme, IHumanVisemeTongueContact>>
> = {
  TH: { point: "tip", place: "edge", estimate: false },
  DD: { point: "tip", place: "ridge", estimate: false },
  nn: { point: "tip", place: "ridge", estimate: false },
  kk: { point: "dorsum", place: "palate", estimate: false },
  SS: { point: "tip", place: "ridge", estimate: true },
  CH: { point: "tip", place: "postalveolar", estimate: true },
  RR: { point: "tip", place: "postalveolar", estimate: true },
};
