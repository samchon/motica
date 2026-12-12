/**
 * Ramp a span's gain up from its start and down to its end over a fixed edge.
 *
 * The last included sample need not reach exact zero.
 *
 * @param index The sample's index in the span.
 * @param length The span's sample count.
 * @param edge The positive ramp length in samples.
 * @returns The lesser of one and the two edge-distance ratios.
 */
export function edgeEnvelope(index: number, length: number, edge: number): number {
  return Math.min(1, index / edge, (length - index) / edge);
}
