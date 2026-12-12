import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/** Floor stretches entered on their actual supports. */
export namespace IAutoMovieMotionHumanFloorStretch {
  /** Fold out of a long sit, leaving both legs extended. */
  export interface IFold {
    /** Pelvis pitch, lumbar flexion and thoracic flexion at the fold, degrees. */
    bend: readonly [pelvis: number, lumbar: number, thoracic: number];
    /** Seconds to enter, hold and release the stretch. */
    enter: number;
    hold: number;
    release: number;
  }

  /** Fold over one extended leg while the other knee opens to the side. */
  export interface IHurdler extends IFold {
    /** The leg that stays extended. */
    side: AutoMovieHumanSide;
    /** The other leg's hip abduction, hip external rotation and knee flexion, degrees. */
    bent: readonly [open: number, turn: number, knee: number];
  }

  /** The stretched performer's supine contract-relax cycle. */
  export interface IPnf {
    /** The leg a partner supports at the calf. */
    side: AutoMovieHumanSide;
    /** First held hip angle and the deeper relaxed angle, degrees of flexion. */
    initial: number;
    relaxed: number;
    /** Seconds to raise the straight leg and allow the partner to take it. */
    raise: number;
    acquire: number;
    /** Seconds of isometric effort, assisted advance, hold and lower. */
    contract: number;
    deepen: number;
    hold: number;
    release: number;
  }
}
