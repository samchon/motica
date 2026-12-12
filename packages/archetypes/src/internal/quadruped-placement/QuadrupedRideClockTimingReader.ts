import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";

/** Check the selected gait and its speed at a film second. */
export type QuadrupedRideClockTimingReader = (t: number) => ReturnType<AutoMovieArchetypeQuadrupedGait.TimingReader>;
