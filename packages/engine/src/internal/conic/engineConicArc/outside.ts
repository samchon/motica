/** Refusal of a phase outside the quarter an arc spans. */
export function outside(phi: number): string {
  return `Conic arc phase ${phi} lies outside its quarter [0, pi/2]`;
}
