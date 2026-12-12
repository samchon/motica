/**
 * Tongue position as weights of the tongue controls of the MetaHuman face
 * rig, each signed where two controls move the tongue in opposite directions.
 *
 * The Human moves its tongue helpers by each control's motion at full weight,
 * scaled by the weight and summed, as RigLogic sums a joint's control deltas,
 * so 0 is the resting tongue and 1 the control's full motion.
 *
 * Reference: Epic Games, MetaHuman DNA Calibration (8297ff1), the
 * `CTRL_expressions.tongue*` raw controls of `data/dna_files/Ada.dna`; the
 * MetaHuman archetype face (`SKM_Face.dna`), whose controls the curl and roll
 * names follow.
 */
export interface IAutoMovieHumanTonguePose {
  /**
   * The whole tongue slid forward past the incisors, `tongueOut` at 1, or
   * drawn back, `tongueIn` at -1.
   *
   * Accepted range [-1, 1].
   */
  protrusion?: number;

  /**
   * The dorsum raised toward the palate, `tongueUp` at 1, or lowered to the
   * floor of the mouth, `tongueDown` at -1.
   *
   * Accepted range [-1, 1].
   */
  height?: number;

  /**
   * The whole tongue turned toward the person's left, `tongueLeft` at 1, or
   * right, `tongueRight` at -1.
   *
   * Accepted range [-1, 1].
   */
  lateral?: number;

  /**
   * The tip raised toward the alveolar ridge, `tongueTipUp` at 1, or lowered,
   * `tongueTipDown` at -1.
   *
   * Accepted range [-1, 1].
   */
  tipElevation?: number;

  /**
   * The tip turned toward the person's left, `tongueTipLeft` at 1, or right,
   * `tongueTipRight` at -1.
   *
   * Accepted range [-1, 1].
   */
  tipLateral?: number;

  /**
   * The blade curled up and back, `tongueBendUp` at 1 (Ada's `tongueRollUp`),
   * or down and under, `tongueBendDown` at -1.
   *
   * Accepted range [-1, 1].
   */
  curl?: number;

  /**
   * The tongue rolled about its long axis until the dorsum faces the person's
   * left, `tongueTwistLeft` at 1 (Ada's `tongueRollLeft`), or right,
   * `tongueTwistRight` at -1.
   *
   * Accepted range [-1, 1].
   */
  roll?: number;

  /**
   * The margins spread, `tongueWide` at 1, or drawn together, `tongueNarrow`
   * at -1.
   *
   * Accepted range [-1, 1].
   */
  width?: number;

  /**
   * The dorsum pressed up against the palate, `tonguePress` at 1.
   *
   * Accepted range [0, 1].
   */
  press?: number;
}
