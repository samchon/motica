/**
 * Fallback framing radius for a subject point, in metres.
 *
 * A box of zero size is an ordinary answer, not a fault: an element citing a
 * runtime model reference reports its own origin, and a transform-only node has
 * no vertices. There is still a place to aim at; the 0.5 metre radius, lens and
 * distance factor determine the eye's distance and the neighbourhood shown.
 */
export const DEGENERATE_RADIUS: number = 0.5;
