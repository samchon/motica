import { BANDS } from "./human-clasp/BANDS";

/**
 * The highest comfortable upper-arm elevation of a two-hand meeting, degrees
 * from hanging: the upper limit of the Rapid Upper Limb Assessment's second
 * upper-arm band, 45 (`BANDS`; McAtamney and Corlett 1993). A higher contact
 * scores the arm in the costlier third band.
 */
export const HUMAN_MEETING_COMFORT: number = BANDS[1]!;
