/**
 * A Cessna 172S's engine speeds by power setting, revolutions per minute.
 *
 * Its fixed-pitch propeller turns with the crankshaft, so these are the
 * propeller's speeds too. `full` is the middle of the 2300 to 2400 rpm that
 * the take-off's full-throttle check expects; `cruise` is the 2550 rpm row of
 * the cruise performance table, about 75 % power; `idle` is the throttle
 * closed.
 *
 * @see {@link https://www.befa.org/wp-content/uploads/2019/12/POH-Cessna-172S.pdf | Cessna 172S Pilot's Operating Handbook, sections 4 and 5}
 */
export const PROPELLER_SPEEDS: Readonly<
  Record<"full" | "cruise" | "idle", number>
> = {
  full: 2350,
  cruise: 2550,
  idle: 600,
};
