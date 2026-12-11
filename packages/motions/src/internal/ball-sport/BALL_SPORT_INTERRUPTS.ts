import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** The outgoing cut table shared by court delivery and ball sport. */
export const BALL_SPORT_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: [
      { target: "stand", window: "fromRelax", blend: "smooth" },
      { target: "ballSport", window: "fromRelax", blend: "smooth" },
      { target: "walk", window: "fromRelax", blend: "smooth" },
      { target: "stageCatch", window: "fromStroke", blend: "smooth" },
    ],
  });
