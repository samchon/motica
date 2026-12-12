import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";

/** A message the page sends the take worker; `id` pairs it with its answer. */
export type ITakeRequest =
  | IComputeTakeRequest
  | IVerdictsRequest;

export interface IComputeTakeRequest {
  /** Compute a composition's take. */
  kind: "take";
  /** The pairing id. */
  id: number;
  /** The composition. */
  composition: IPlaygroundComposition;
  /** Frames a second of its track. */
  fps: number;
  /** Draw the SDK's failed performance value for authoring inspection. */
  preview?: boolean;
}

export interface IVerdictsRequest {
  /** Read every physical bound on a composition's performance. */
  kind: "verdicts";
  /** The pairing id. */
  id: number;
  /** The composition, which the worker builds again unless it built it last. */
  composition: IPlaygroundComposition;
}
