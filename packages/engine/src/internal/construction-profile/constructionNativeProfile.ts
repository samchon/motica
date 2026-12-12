import type {
  AutoMovieVector2Tuple,
  IAutoMovieResult,
  IAutoMovieConstructionNativeProfile,
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileGuide,
  IAutoMovieConstructionProfileSource,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionPhase,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftSectionNative } from "../../geometry/AutoMovieEngineLoftSectionNative";
import { AutoMovieEngineLoftViewRead } from "../../geometry/AutoMovieEngineLoftViewRead";
import { AutoMovieEngineLoftViewSource } from "../../geometry/AutoMovieEngineLoftViewSource";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IConstructionNativeProfileStation } from "./IConstructionNativeProfileStation";

export function constructionNativeProfile(
  part: IAutoMovieViewPart,
  identity: IAutoMovieConstructionNativeProfile.IIdentity,
): IAutoMovieResult<IAutoMovieConstructionProfileSource, IAutoMovieGeometryError, null> {
  if (
    !identity.material ||
    !identity.binding ||
    !identity.revisions.source ||
    !identity.revisions.constraints ||
    !identity.revisions.topology
  )
    return refuseGeometry(
      "construction",
      "Native profile requires actual material/binding owners and source dependency identities.",
      { path: "identity", value: identity },
    );
  const prepared: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(part);
  if (prepared === null)
    return refuseGeometry(
      "construction",
      "Native profile needs its actual direct scalar source.",
      { path: "part", value: part.name },
    );
  if (!prepared.success) return prepared;
  const source: IAutoMovieLoftViewSource.ISource = prepared.value;
  const curveId: string = `${part.name}.native`;
  const domain: IAutoMovieConstructionProfile.IInterval = {
    start: source.domain[0] / 1000,
    end: source.domain[1] / 1000,
  };
  const definition: IAutoMovieConstructionProfile = {
    name: part.name,
    domain,
    plane: `${part.name}.plane`,
    loops: [
      {
        id: `${part.name}.loop`,
        kind: "outer",
        orientation: 1,
        domain: { ...domain },
        pole: part.pole,
        pieces: [
          {
            id: curveId,
            source: curveId,
            clock: { start: 0, end: 2 * Math.PI },
            direction: 1,
            branch: part.name,
          },
        ],
      },
    ],
    guides: [0, 1, 2, 3].map(
      (q: number): IAutoMovieConstructionProfileGuide => ({
        id: `${part.name}.guide.${q}`,
        piece: curveId,
        clock: (q * Math.PI) / 2,
      }),
    ),
    regions: [
      {
        id: part.name,
        logicalParts: [part.name],
        pieces: [curveId],
        material: identity.material,
        binding: identity.binding,
      },
    ],
    revisions: { ...identity.revisions },
  };

  /*
   * Caller lifetime bounds reuse to the latest immutable station only.
   */
  let latest: IConstructionNativeProfileStation | undefined;
  function vector(value: AutoMovieVector2Tuple): IAutoMovieConstructionProfileSource.ILocalVector {
    return { u: value[0], v: value[1] };
  }

  function at(station: number): IAutoMovieResult<IConstructionNativeProfileStation, IAutoMovieGeometryError, null> {
    if (station < source.domain[0] || station > source.domain[1])
      return refuseGeometry(
        "surface",
        "Native profile query is outside its actual source domain.",
        { path: "station", value: station },
      );
    if (latest?.at === station) return { success: true, value: latest };
    const reading: IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> =
      AutoMovieEngineLoftViewRead.values(source, station);
    if (!reading.success) return reading;
    const values: IAutoMovieLoftViewRead.IValues = reading.value;
    const value: IConstructionNativeProfileStation = {
      at: station,
      collapsed: values.extents.every((extent: number): boolean => extent === 0),
      values,
    };
    latest = value;
    return { success: true, value };
  }
  const curve: IAutoMovieConstructionProfileSource.ICurve = {
    domain: { start: source.domain[0], end: source.domain[1] },
    clock: { start: 0, end: 2 * Math.PI },
    period: 2 * Math.PI,
    point: (station: number, phase: number): IAutoMovieResult<IAutoMovieConstructionProfileSource.ILocalVector, IAutoMovieGeometryError, null> => {
      const current = at(station);
      if (!current.success) return current;
      if (current.value.collapsed) return { success: true, value: { u: 0, v: 0 } };
      const point = current.value.point ??=
        AutoMovieEngineLoftSectionNative.point(current.value.values);
      if (!point.success) return point;
      const sample = point.value(phase);
      return sample.success ? { ...sample, value: vector(sample.value) } : sample;
    },
    phase: (
      station: number,
      phase: number,
    ): IAutoMovieResult<IAutoMovieConstructionProfileSource.IPhase, IAutoMovieGeometryError, null> => {
      const reading = at(station);
      if (!reading.success) return reading;
      const current: IConstructionNativeProfileStation = reading.value;
      if (current.collapsed)
        return { success: true, value: {
          p: { u: 0, v: 0 },
          t: { u: 0, v: 0 },
          tt: { u: 0, v: 0 },
        } };
      current.phase ??= AutoMovieEngineLoftSectionNative.phase(current.values);
      if (!current.phase.success) return current.phase;
      const sample = current.phase.value(phase);
      if (!sample.success) return sample;
      const local: IAutoMovieLoftSectionPhase = sample.value;
      return { ...sample, value: {
        p: vector(local.p), t: vector(local.t), tt: vector(local.tt),
      } };
    },
    jet: (
      station: number,
      phase: number,
    ): IAutoMovieResult<IAutoMovieConstructionProfileSource.IJet, IAutoMovieGeometryError, null> => {
      const reading = at(station);
      if (!reading.success) return reading;
      const current: IConstructionNativeProfileStation = reading.value;
      if (current.collapsed)
        return refuseGeometry(
          "surface",
          `Original piece ${curveId} has unavailable physical total2 at its collapsed tip.`,
          { path: `curves.${curveId}.jet`, value: { station, phase } },
        );
      if (current.jet === undefined) {
        const inputs: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> =
          AutoMovieEngineLoftViewRead.jets(source, station);
        current.jet = inputs.success ? AutoMovieEngineLoftSectionNative.jet(inputs.value) : inputs;
      }
      if (!current.jet.success) return current.jet;
      const sample = current.jet.value(phase);
      if (!sample.success) return sample;
      const local: IAutoMovieLoftSectionJet = sample.value;
      return { ...sample, value: {
        p: vector(local.p),
        s: vector(local.s),
        t: vector(local.t),
        ss: vector(local.ss),
        st: vector(local.st),
        tt: vector(local.tt),
      } };
    },
  };
  return {
    success: true,
    value: {
      definition,
      plane: { id: definition.plane, axis: part.axis },
      curves: new Map([[curveId, curve]]),
    },
  };
}
