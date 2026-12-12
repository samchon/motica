import type { IAutoMovieRigidTransform } from "@automovie/interface";
import type { Object3D } from "three";

import type { IAutoMovieRenderContactParts } from "./IAutoMovieRenderContactParts";

/** One half-open grip window. */
export interface IAutoMovieRenderSelectPlacedChecksGripWindow {
  /** First owned film second. */
  readonly from: number;
  /** First film second after the window. */
  readonly to: number;
  /** Displayed grip socket. */
  readonly hand: Object3D;
  /** Displayed held prop. */
  readonly prop: Object3D;
  /** Expected prop frame relative to the hand, constant or at a film second. */
  readonly expected: IAutoMovieRenderSelectPlacedChecksGripWindow.Expected;
  /** Exact displayed grip parts when a contact is bound through anchors. */
  readonly contactParts?: IAutoMovieRenderContactParts;
}

/** The static and sampled expectations of a grip window. */
export namespace IAutoMovieRenderSelectPlacedChecksGripWindow {
  /** The expected hand-relative prop frame, held constant or sampled in time. */
  export type Expected = IStatic | ISampled;

  /** One prop frame relative to the hand for the whole window. */
  export interface IStatic {
    /** Discriminates a constant expected frame. */
    readonly type: "static";
    /** Prop frame relative to the hand. */
    readonly transform: IAutoMovieRigidTransform;
  }

  /** A prop frame relative to the hand read at each sampled film second. */
  export interface ISampled {
    /** Discriminates a time-varying expected frame. */
    readonly type: "sampled";
    /** Prop frame relative to the hand at the given film second. */
    readonly sample: (filmSeconds: number) => IAutoMovieRigidTransform;
  }
}
