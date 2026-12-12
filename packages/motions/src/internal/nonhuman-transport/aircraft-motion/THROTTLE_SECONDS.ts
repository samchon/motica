/**
 * Seconds a pilot takes to move the throttle from one setting to the next.
 *
 * The handbook asks for power applied smoothly and continuously, because an
 * abrupt advance yaws the aircraft, and gives no figure; 3 s is this law's
 * judgment of a smooth advance.
 *
 * @see {@link https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook | FAA Airplane Flying Handbook, chapter 6, normal takeoff}
 */
export const THROTTLE_SECONDS: number = 3;
