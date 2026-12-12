/**
 * Compute combined orthogonal-axis swing in degrees using the sine and
 * cosine of the half angle of the composed rotation. The result is within
 * [0, 360], with periodic multi-turn inputs.
 *
 * @param flexion The flexion, degrees.
 * @param abduction The abduction, degrees.
 * @returns The swing's cone angle, degrees.
 */
export function swingConeAngle(flexion: number, abduction: number): number {
  const f: number = (flexion * Math.PI) / 360;
  const a: number = (abduction * Math.PI) / 360;
  const cosine: number = Math.cos(f);
  const perpendicular: number = Math.hypot(
    Math.sin(f),
    cosine * Math.sin(a),
  );
  return (Math.atan2(perpendicular, cosine * Math.cos(a)) * 360) / Math.PI;
}
