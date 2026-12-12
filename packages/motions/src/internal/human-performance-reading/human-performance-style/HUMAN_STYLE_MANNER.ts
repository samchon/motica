import type {
  AutoMovieMotionHumanActionName,
  IAutoMovieMotionHumanActionParams,
} from "@automovie/interface";

import type { MannerPreference } from "./MannerPreference";

/** The manner members of one vocabulary action's parameters a style fills. */
type Admitted<K extends AutoMovieMotionHumanActionName> = Extract<
  keyof MannerOf<IAutoMovieMotionHumanActionParams[K]>,
  MannerPreference
>;

/** The manner a parameter type admits, distributed over a union of forms. */
type MannerOf<P> = P extends { manner?: infer M } ? NonNullable<M> : never;

/**
 * Checks the table against the contract: each action lists only members its
 * `manner` admits, and every member it admits.
 */
type Exact<
  T extends {
    readonly [K in AutoMovieMotionHumanActionName]: readonly Admitted<K>[];
  } & {
    readonly [K in AutoMovieMotionHumanActionName]: [
      Exclude<Admitted<K>, T[K][number]>,
    ] extends [never]
      ? unknown
      : { missing: Exclude<Admitted<K>, T[K][number]> };
  },
> = T;

const FULL = ["effort", "intensity", "pace", "variation"] as const;

const TABLE = {
  stand: [],
  walk: FULL,
  run: FULL,
  jump: FULL,
  approach: FULL,
  look: [],
  gesture: ["variation"],
  rest: [],
  punch: ["variation"],
  kick: FULL,
  guard: FULL,
  step: ["pace", "variation"],
  defend: ["pace", "variation"],
  flinch: FULL,
  give: [],
  stagger: FULL,
  knockdown: FULL,
  perturb: FULL,
  knee: FULL,
  closeStrike: FULL,
  footStrike: FULL,
  sit: FULL,
  rise: FULL,
  shift: [],
  bend: [],
  handshake: [],
  armWrestle: [],
  pickUp: [],
  putDown: [],
  handOver: [],
  receive: [],
  stepOver: FULL,
  brace: [],
  typeText: [],
  touch: FULL,
  handToFace: FULL,
  crouch: FULL,
  kneel: FULL,
  climbStairs: FULL,
  throwObject: [],
  catchObject: [],
  stageCatch: [],
  release: [],
  operate: FULL,
  lieDown: FULL,
  getUp: FULL,
  support: [],
  crawl: FULL,
  climbLadder: FULL,
  clinch: FULL,
  kickBall: FULL,
  useTool: FULL,
  wipe: FULL,
  dress: FULL,
  carry: FULL,
  pushPull: [],
  kiss: FULL,
  highFive: [],
  selfAction: FULL,
  exercise: FULL,
  stretch: FULL,
  dance: FULL,
  athletics: FULL,
  gymnastics: FULL,
  martialArt: FULL,
  chiSau: [],
  ballSport: FULL,
  baseball: FULL,
  racket: FULL,
  swim: FULL,
} as const;

/**
 * The `manner` members each vocabulary action admits that a performer's style
 * can fill (`IAutoMovieMotionHumanStyle`), read from its parameter contract:
 * the type check fails when an action's `manner` gains or loses one.
 */
export const HUMAN_STYLE_MANNER: Exact<typeof TABLE> = TABLE;
