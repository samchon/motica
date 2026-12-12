import type { AutoMovieMotionHumanChannelClaim } from "@automovie/interface";

/**
 * Whether claims cover a claim: they name it, or it is a digit of a hand they
 * name.
 * Parameter claims: The claims.
 * Parameter claim: The claim asked about.
 * Returns: Whether it is covered.
 */
export function humanChannelClaims(
  claims: readonly AutoMovieMotionHumanChannelClaim[],
  claim: AutoMovieMotionHumanChannelClaim,
): boolean {
  if (claims.includes(claim)) return true;
  if (claim === "trunkTurn") return claims.includes("trunk");
  const side: RegExpMatchArray | null = claim.match(
    /^(left|right)(Thumb|Index|Middle|Ring|Little)$/,
  );
  return (
    side !== null &&
    claims.includes(`${side[1]}Hand` as AutoMovieMotionHumanChannelClaim)
  );
}
