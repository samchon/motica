import { AutoMovieEngineMath } from "@automovie/engine";

import { HANDSHAKE_OFFER_ELBOW } from "./HANDSHAKE_OFFER_ELBOW";
import { HANDSHAKE_OFFER_RESOLUTION } from "./HANDSHAKE_OFFER_RESOLUTION";
import { HANDSHAKE_OFFER_SHOULDER } from "./HANDSHAKE_OFFER_SHOULDER";
import type { IHandshakeOfferShape } from "./IHandshakeOfferShape";
import { readHandshakeReach } from "./readHandshakeReach";

/**
 * The shape two offering arms take over a difference in elbow height, in the
 * vertical plane through the two shoulders.
 *
 * Both forearms turn by the same angle, the higher one down and the lower one
 * up, so the palms meet. When that turn would take the higher palm, at the
 * bottom of the pump, beyond reach, the higher upper arm lowers toward
 * hanging by the least angle that keeps it within, which lowers the elbow and
 * so shortens the turn too.
 *
 * @param upper The upper arm above the higher elbow, metres.
 * @param higher The forearm (to the palm) below the higher elbow, metres.
 * @param lower The other forearm, metres.
 * @param drop How far the higher elbow stands above the lower with both upper
 * arms offering, metres; not negative.
 * @param pump The pump's amplitude, metres.
 * @returns The shape.
 */
export function readHandshakeOfferShape(
  upper: number,
  higher: number,
  lower: number,
  drop: number,
  pump: number,
): IHandshakeOfferShape {
  function radians(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }
  const slope: number = radians(
    90 - HANDSHAKE_OFFER_SHOULDER - HANDSHAKE_OFFER_ELBOW,
  );
  const offered: number = radians(HANDSHAKE_OFFER_SHOULDER);
  const limit: number = readHandshakeReach(upper, higher);
  // A cos(t) + B sin(t) = R sin(t + phase) on the offering arc.
  const a: number = (higher - lower) * Math.sin(slope);
  const b: number = (higher + lower) * Math.cos(slope);
  const phase: number = Math.atan2(a, b);
  const reach: number = Math.hypot(a, b);
  const steepest: number = Math.PI / 2 - slope;

  // The shared turn with the higher upper arm lowered by `lowered`.
  function turn(lowered: number): number {
    const left: number =
      drop - upper * (Math.cos(offered - lowered) - Math.cos(offered));
    if (left <= a) return 0;
    return Math.min(steepest, Math.asin(Math.min(1, left / reach)) - phase);
  }
  // Whether the higher palm stays within reach at the bottom of the pump.
  function fits(lowered: number): boolean {
    const turned: number = turn(lowered);
    return (
      Math.hypot(
        upper * Math.sin(offered - lowered) +
          higher * Math.cos(slope + turned),
        upper * Math.cos(offered - lowered) +
          higher * Math.sin(slope + turned) +
          pump,
      ) <= limit
    );
  }
  const lowered: number = fits(0)
    ? 0
    : !fits(offered)
      ? offered
      : AutoMovieEngineMath.bracketedBisection(
          (angle: number): boolean => !fits(angle),
          0,
          offered,
          radians(HANDSHAKE_OFFER_RESOLUTION),
        );
  return {
    lowered: (lowered * 180) / Math.PI,
    turn: (turn(lowered) * 180) / Math.PI,
  };
}
