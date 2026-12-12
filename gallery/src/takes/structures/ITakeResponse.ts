import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

import type { IPlaygroundRefusal } from "../../playground/structures/IPlaygroundRefusal";
import type { IPlaygroundVerdicts } from "../../playground/structures/IPlaygroundVerdicts";
import type { ITake } from "./ITake";

/** The take worker's answer to one request, carrying the request's `id`. */
export type ITakeResponse =
  | ITakeReady
  | ITakeRefused
  | IVerdictsReady
  | ITakeError;

export interface ITakeReady {
  /** The composition's take. */
  kind: "take";
  /** The request's id. */
  id: number;
  /** The take. */
  take: ITake;
}

export interface ITakeRefused {
  /** The packages refused the composition, while planning it or posing a frame. */
  kind: "refusal";
  /** The request's id. */
  id: number;
  /** The refusal with any structured findings from the packages. */
  refusal: IPlaygroundRefusal;
  /** The drawable failed performance, or null when no preview was sampled. */
  value: ITake | null;
}

export interface IVerdictsReady {
  /** The worker finished the verdict request. */
  kind: "verdicts";
  /** The request's id. */
  id: number;
  /** The report and original findings. A refusal may retain a partial report. */
  verdicts: IAutoMovieResult<IPlaygroundVerdicts, IAutoMovieError, IPlaygroundVerdicts | null>;
}

export interface ITakeError {
  /** The request failed outside the packages' refusals. */
  kind: "error";
  /** The request's id. */
  id: number;
  /** The error's message. */
  message: string;
}
