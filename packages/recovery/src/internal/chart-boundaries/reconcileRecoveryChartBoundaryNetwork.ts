import type {
  IAutoMovieRecoveryChartBoundaryNetwork,
  IAutoMovieRecoveryChartBoundaryNetworkRegistry,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  augmentRecoveryChartBoundaryNetwork,
} from "./augmentRecoveryChartBoundaryNetwork";
import { bindRecoveryChartBoundaryNetwork } from "./bindRecoveryChartBoundaryNetwork";
import {
  createRecoveryChartBoundaryNetworkRegistry,
} from "./createRecoveryChartBoundaryNetworkRegistry";

/**
 * Reconcile chart sides over declared physical keys and base-edge cut
 * fractions.
 */
export function reconcileRecoveryChartBoundaryNetwork(
  input: IAutoMovieRecoveryChartBoundaryNetwork.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartBoundaryNetwork.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  const registered: ReturnType<typeof createRecoveryChartBoundaryNetworkRegistry> = createRecoveryChartBoundaryNetworkRegistry(input);
  if (!registered.success) return registered;
  const context: IAutoMovieRecoveryChartBoundaryNetworkRegistry.IResult = registered.value;
  const augmented: ReturnType<typeof augmentRecoveryChartBoundaryNetwork> = augmentRecoveryChartBoundaryNetwork(
    input,
    context,
  );
  if (!augmented.success) return augmented;
  context.maximumPointChange = augmented.value;
  return bindRecoveryChartBoundaryNetwork(input, context);
}
