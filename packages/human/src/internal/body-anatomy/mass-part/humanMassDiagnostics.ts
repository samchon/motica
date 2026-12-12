import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftContract,
  IAutoMovieResult,
} from "@automovie/interface";

/** Keep the original host observations in the mass construction record. */
export function humanMassDiagnostics(
  producer: string,
  contract: string,
  observed: IAutoMovieResult<unknown, IAutoMovieGeometryError>,
): IAutoMovieLoftContract.IDiagnostic[] {
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  function record(finding: IAutoMovieGeometryError): void {
    diagnostics.push({
      producer,
      level: 3,
      contract,
      detail: finding.reason,
      findings: [finding],
    });
  }
  observed.warnings?.forEach(record);
  if (!observed.success) observed.errors.forEach(record);
  return diagnostics;
}
