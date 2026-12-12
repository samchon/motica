import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanHeadEarRidge,
  IAutoMovieLoftViewSource,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Publish one complete regular fork from the identical authored ridge.
 *
 * @param owner The identical original ridge and coordinate sources.
 * @param site Named regular fork station.
 * @returns Whole native family, frame and actual available derivatives.
 * @evidence contracts/common.md#principled-implementation Retains the whole native source, effective quarter laws, actual frame, source-coordinate2 and available scalar2 at one named regular station.
 * @evidence contracts/common.md#clear-and-simple-design Both branches borrow this one port rather than independently preparing a fork.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Reads no emitted mesh and invents no missing minimal-transport frame jet; whole-phase geometry is retained with its author.
 * @evidence contracts/common.md#meaningful-documentation Every length and station uses calibration mm; phase and physical derivatives remain distinct.
 * @evidence contracts/performance.md#efficient-algorithms A linear site lookup and original scalar admission precede fixed-count scalar/coordinate queries at their knot-search costs and one actual-axis query at its owner's cost.
 * @evidence contracts/performance.md#reuse-equivalent-work The returned complete field and original ridge serve both crura.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The composition owns the port and parent; no registry or global identity cache exists.
 */
export function humanHeadEarRidgePort(
  owner: IAutoMovieHumanHeadEarRidge.IRidge,
  site: string,
): IAutoMovieHumanHeadEarRidge.IPort {
  const knot: IAutoMovieViewPart.IKnot | undefined =
    owner.front.positive.knots.find(
      (k: IAutoMovieViewPart.IKnot): boolean => k.site === site,
    );
  if (knot === undefined)
    throw new Error(`Ear ridge ${owner.name} has no original port ${site}`);
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(owner);
  if (admitted === null || !admitted.success)
    throw new Error(
      `Ear ridge ${owner.name} has no admitted original port field`,
    );
  const inputsResult = AutoMovieEngineLoftViewRead.values(
    admitted.value,
    knot.station,
  );
  if (!inputsResult.success)
    throw new Error(`Ear port ${site}: ${humanResultReason(inputsResult)}`);
  const inputs = inputsResult.value;
  const jets = AutoMovieEngineLoftViewRead.jets(admitted.value, knot.station);
  const coordinate: IAutoMovieViewOutline.IReading[] = owner.coordinates.map(
    (
      outline: IAutoMovieViewOutline.IOutline,
    ): IAutoMovieViewOutline.IReading => {
      const reading = AutoMovieEngineViewOutlineRead.at(outline, knot.station);
      if (!reading.success || reading.value.stationJet === null)
        throw new Error(
          `Ear port ${site} has no original coordinate2`,
        );
      return reading.value;
    },
  );
  return {
    site,
    owner,
    station: knot.station,
    source: admitted.value,
    inputs,
    jets: !jets.success ? null : jets.value,
    jetFailure: !jets.success ? humanResultReason(jets) : null,
    frame: owner.axis.at(knot.station),
    originJet: [
      coordinate.map(
        (reading: IAutoMovieViewOutline.IReading): number =>
          reading.stationJet![0],
      ) as [number, number, number],
      coordinate.map(
        (reading: IAutoMovieViewOutline.IReading): number =>
          reading.stationJet![1],
      ) as [number, number, number],
    ],
    phase: humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(inputs)),
  };
}
