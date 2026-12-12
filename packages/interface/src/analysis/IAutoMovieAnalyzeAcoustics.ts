import type { IAutoMovieAcousticRequest } from "./IAutoMovieAcousticRequest";

/** Data and callback contracts shared by the AnalyzeAcoustics operations. */
export namespace IAutoMovieAnalyzeAcoustics {
  /**
   * Solve one room for reverberation, equipment noise and partition
   * performance.
   *
   * - Sabine absorption `A = sum(S * alpha)` and `T60 = 0.161 * V / A`. - Room
   * constant `R = A / (1 - alpha_mean)`; receiver level `Lp = 10 * log10(sum
   * over sources of 10^(Lw/10) * (Q / (4*pi*r^2) + 4/R))`, direct plus diffuse
   * field. - Composite loss `R_c = -10 * log10(sum(tau * S) / sum(S))` with
   * `tau = 10^(-R/10)`, so one weak panel dominates a strong wall.
   *
   * A single broadband absorption cannot produce a speech transmission index,
   * so that metric is `unsupported`. T60, the room constant and receiver levels
   * gap wherever no diffuse field exists, including a room absorbing nothing or
   * everything; Sabine would otherwise return a positive decay time for an
   * anechoic chamber.
   *
   * A malformed request returns input findings. A receiver within `1e-12` m
   * of a source returns its location alongside the independent measurements
   * of the room and partitions.
   */
  export interface IProps {
    /** Study to solve; validated in full before any arithmetic. */
    request: IAutoMovieAcousticRequest;
  }
}
