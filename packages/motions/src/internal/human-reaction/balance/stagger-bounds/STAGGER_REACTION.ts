import type { IAutoMovieMotionHumanTimingSavedExplicitSeconds } from "@automovie/interface";

/*
 * The measured bounds and the model's own constants of a stagger's recovery
 * (`stagger`): the reaction, the weight shift and the steps' times and lengths
 * at the threshold of balance recovery, the most steps, the limit's resolution,
 * the swing's clearance and lift, the arms' reaction and the settling's
 * tolerances.
 */
/**
 * The reaction before the first step's weight shift, at the threshold of
 * balance recovery (Cyr, Moglo and Smeesters 2005, ISB XXth Congress 401: 82
 * ms, younger adults released from a forward lean).
 */
export const STAGGER_REACTION: IAutoMovieMotionHumanTimingSavedExplicitSeconds = {
  seconds: 0.082,
  source: "Cyr, Moglo and Smeesters 2005, ISB XXth Congress 401",
};
