/** C2 quintic smoothstep on [0, 1], clamped outside. */
export function smoothstep5(x: number): number {
  const t: number = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return t * t * t * (t * (t * 6 - 15) + 10);
}
