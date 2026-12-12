/**
 * Classify an error as a declared numerical refusal when it is a plain Error
 * with a recognized solver message prefix.
 */
export function isRecoveryCameraNumericalRefusal(error: unknown): error is Error {
  return (
    error instanceof Error &&
    error.name === "Error" &&
    /^(camera-(design|essential|refinement|pose|homography):|singular-matrix:|matrix3:)/.test(
      error.message,
    )
  );
}
