import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A delivery stream or reference could not be decoded. */
export type IAutoMovieDeliveryDecodeError = IAutoMovieErrorBase<"inspection", "delivery-decode">;
