import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

/** One standing exercise's repetition, the feet's support and its balance. */
export interface IStandingExerciseRow {
  /**
   * The step into the row's own stance before the first repetition, from
   * `enter`, and the key it lands in as the first repetition leaves; the
   * repetitions start on the entry stance when absent.
   */
  enter?: IStandingExerciseRow.IEnter;

  /** One repetition's legs, the first repetition's own instants numbered 1. */
  steps: [IStandingExerciseRow.Step, ...IStandingExerciseRow.Step[]];

  /**
   * The key an even repetition reaches in place of an odd one's, for a row
   * that alternates its sides; the same key when absent.
   */
  alternate?: (
    key: IAutoMovieMotionHumanExerciseKey.IKey,
  ) => IAutoMovieMotionHumanExerciseKey.IKey;

  /**
   * What follows the last repetition before `relax`: a step back out of the
   * row's stance from `release`, which lands in its key at `relax` and stands
   * still `settle` seconds after it so the returning foot bears, or a still
   * settle on the feet the last repetition left planted. The act ends as the
   * last repetition ends when absent.
   */
  release?: IStandingExerciseRow.IRelease;

  /** Every support of the feet over the whole repeated clock. */
  contacts: IAutoMovieMotionHumanBase.ISupportContact<string>[];

  /**
   * The intervals no foot bears over the whole repeated clock, each a
   * take-off and a landing; none when absent.
   */
  flights?: IAutoMovieMotionHumanBase.ISupportFlight<string>[];

  /** Whether the fit keeps the body over its bearing feet. */
  balance: "static" | "free";
}
export namespace IStandingExerciseRow {
  /** A leg of the repetition, its key stated or read on the timed clock. */
  export type Step = IAutoMovieMotionHumanPhases.IRepeatedStep<Key>;

  /**
   * A key, or the key a leg reaches read at its arrival `time` on the timed
   * clock, after the manner and each repetition's own seconds: a bounce's
   * dip, whose depth follows the seconds the performer takes.
   */
  export type Key =
    | IAutoMovieMotionHumanExerciseKey.IKey
    | ((
        phases: IAutoMovieMotionHumanPhases<string>,
        time: string,
      ) => IAutoMovieResult<IAutoMovieMotionHumanExerciseKey.IKey, IAutoMovieMotionError, null>);

  /** A step into or out of the row's stance. */
  export interface IStep {
    /** Seconds the step takes, greater than zero. */
    seconds: number;

    /** The key the step lands in. */
    key: IAutoMovieMotionHumanExerciseKey.IKey;
  }

  /** The step into the row's stance, which may land in a timed key. */
  export interface IEnter {
    /** Seconds the step takes, greater than zero. */
    seconds: number;

    /** The key the step lands in as the first repetition leaves. */
    key: Key;
  }

  /** A row's close after its last repetition. */
  export type IRelease = IReleaseStep | IReleaseSettle;

  /** A step back to the entry stance, then a still stand on both feet. */
  export interface IReleaseStep extends IStep {
    /** Discriminator. */
    type: "step";

    /** Seconds stood still after landing, greater than zero. */
    settle: number;
  }

  /** A still stand on the feet the last repetition left planted. */
  export interface IReleaseSettle {
    /** Discriminator. */
    type: "settle";

    /** Seconds stood still, greater than zero. */
    seconds: number;
  }
}
