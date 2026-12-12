import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftViewRead,
  IAutoMovieResult,
  IAutoMovieViewChain,
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import { AutoMovieEngineViewSectionField } from "../../../geometry/AutoMovieEngineViewSectionField";
import { AutoMovieEngineViewSectionReading } from "../../../geometry/AutoMovieEngineViewSectionReading";
import { mapGeometryFailureReason } from "../../geometry-result/mapGeometryFailureReason";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type { Direction } from "./Direction";
import type { Reader } from "./Reader";
import { cartesianJet } from "./cartesianJet";
import { controls } from "./controls";
import { declares } from "./declares";
import { lists } from "./lists";
import { locate } from "./locate";
import { met } from "./met";
import { towards } from "./towards";
import { direction } from "./types/direction";
import { reader } from "./types/reader";

/** Prepare a native section's second-order jet reader. */
export function jet(
  inputs: IAutoMovieLoftViewRead.IJets,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>, IAutoMovieGeometryError, null> {
  if (declares(inputs)) {
    const split = lists(inputs.splits, inputs.pieces);
    if (!split.success)
      return mapGeometryFailureReason(split, (reason: string): string => `Native split-quarter chain: ${reason}`);
    const controlled: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> = controls(
      inputs.extents,
      inputs.shoulders,
      inputs.touch,
      split.value,
    );
    if (!controlled.success)
      return mapGeometryFailureReason(controlled, (reason: string): string => `Native split-quarter chain: ${reason}`);
    const read: IAutoMovieResult<Reader, IAutoMovieGeometryError, null> = reader(controlled.value);
    if (!read.success)
      return mapGeometryFailureReason(read, (reason: string): string => `Native split-quarter chain: ${reason}`);
    return {
      ...read,
      value(phi: number): IAutoMovieResult<IAutoMovieLoftSectionJet, IAutoMovieGeometryError, null> {
        const at: IAutoMovieResult<IAutoMovieViewChain.IReading, IAutoMovieGeometryError, null> = met(read.value, phi);
        if (!at.success) return at;
        const axis: IAutoMovieResult<Direction, IAutoMovieGeometryError, null> = towards(at.value.point);
        return axis.success ? { ...axis, value: cartesianJet(axis.value, at.value.radial) } : axis;
      },
    };
  }
  const prepared: IAutoMovieViewSectionField.IPreparation =
    AutoMovieEngineViewSectionField.prepare(inputs.extents, inputs.shoulders);
  if (!prepared.success)
    return mapGeometryFailureReason(prepared, (reason: string): string => `Native physical source2: ${reason}`);
  const source: IAutoMovieViewSectionField.IPrepared = prepared.value;

  /**
   * Successful metadata validation of these unexposed, copied numeric
   * records.
   */
  let verified: boolean = false;
  return {
    ...prepared,
    value(phi: number): IAutoMovieResult<IAutoMovieLoftSectionJet, IAutoMovieGeometryError, null> {
      const ray: IAutoMovieResult<IAutoMovieViewConic.IRay, IAutoMovieGeometryError, null> = locate(source.geometry, phi);
      if (!ray.success) return ray;
      const fault: string | null = verified
        ? null
        : AutoMovieEngineViewSectionReading.validate(source);
      if (fault !== null) return refuseGeometry("surface", `Native physical source2: ${fault}`);
      verified = true;
      const radial: IAutoMovieViewSectionField.IRead =
        AutoMovieEngineViewSectionReading.evaluate(source, ray.value);
      if (!radial.success)
        return mapGeometryFailureReason(radial, (reason: string): string => `Native physical source2: ${reason}`);
      const axis: IAutoMovieResult<Direction, IAutoMovieGeometryError, null> = direction(ray.value);
      return axis.success ? { ...radial, value: cartesianJet(axis.value, radial.value) } : axis;
    },
  };
}
