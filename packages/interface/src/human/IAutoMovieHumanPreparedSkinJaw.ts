/**
 * The jaw of a prepared realistic Human, as `IAutoMovieHumanJawPose` reads
 * it: the jaw joint turns about the centre of rotation of MetaHuman's
 * opening, and the ARKit jaw channels move it as MetaHuman's jaw controls
 * move `FACIAL_C_Jaw`.
 *
 * Reference: Epic Games, Unreal Engine 5.8 MetaHuman plugin,
 * `MetaHumanCoreTechLib/Content/ArchetypeDNA/SKM_Face.dna`, `FACIAL_C_Jaw`
 * under `CTRL_expressions.jawOpen`, `jawLeft` and `jawFwd`.
 */
export interface IAutoMovieHumanPreparedSkinJaw {
  /**
   * Distance of the lower central incisors' edge from the jaw joint,
   * millimetres: an opening `o` turns the jaw `2 asin(o / (2 reach))`.
   */
  reach: number;

  /** Forward shift of the incisors' edge at `jawForward` 1, millimetres. */
  protrusion: number;

  /**
   * Shift of the incisors' edge toward the person's left at `jawLeft` 1, and
   * toward the right at `jawRight` 1, millimetres.
   */
  lateral: number;
}
