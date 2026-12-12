/**
 * The tennis forehand's forward swing about the ball, seconds and share
 * (Landlinger, Lindinger, Stöggl, Wagner and Müller 2010, J Sports Sci Med
 * 9:643, Table 2 and its text).
 *
 * - `swing`: from the racquet's first horizontal movement toward the net to
 *   impact, 0.256 s for high-performance youth players and 0.259 s for ATP
 *   professionals; 0.26 s.
 * - `follow`: from impact to the end of the racquet head's forward horizontal
 *   movement, the forward swing's 0.324 to 0.326 s less its impact; 0.065 s.
 * - `impact`: the racquet head's speed at impact as a share of its peak, 1:
 *   its horizontal speed peaks 0.002 to 0.003 s before impact, the nearest
 *   instant the strike keys.
 */
export const FOREHAND_TIMING = {
  swing: 0.26,
  follow: 0.065,
  impact: 1,
} as const;
