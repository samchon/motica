import {
  AutoMovieEngineConstructionViews,
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewParameter,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionView,
  IAutoMovieHumanGlutealParent,
  IAutoMovieHumanMassSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieLoftViewSource,
  IAutoMovieGeometryError,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanConstructionViewOf } from "../../construction/construction-view/humanConstructionViewOf";
import { humanConstructionViewPoint } from "../../construction/construction-view/humanConstructionViewPoint";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Keep an original root supported by the same actual parent. Otherwise
 * translate every old knot, including the old start, and prepend only an
 * inward extension. No old inner span is stretched. Values, whole old
 * polynomials, both jets and world placement survive that translation. The
 * added prefix and numerical root support do not certify a final join.
 */
export function humanMassSourceRebase(
  definition: IAutoMovieHumanSourceDefinition,
  connection: IAutoMovieHumanMassSource.IConnection,
): IAutoMovieHumanSourceDefinition {
  if (definition.part === null || definition.view === null) return definition;
  const original: IAutoMovieViewPart = definition.part;
  const record: IAutoMovieConstructionView = definition.view;
  if (record.axis.type !== "straight" || original.pole !== "top")
    throw new Error(
      "A mass connection requires its actual straight top-pole source",
    );
  const wall: number | undefined = original.front.positive.knots.find(
    (k: IAutoMovieViewPart.IKnot): boolean => k.site === "footprint",
  )?.station;
  if (
    wall === undefined ||
    wall <= 0 ||
    connection.embed <= 0 ||
    original.stations[0] !== 0
  )
    throw new Error(
      "A mass connection requires a positive source-owned embedding from station zero",
    );
  const n: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    [record.axis.v.x, record.axis.v.y, record.axis.v.z],
    [record.axis.u.x, record.axis.u.y, record.axis.u.z],
  );
  const oldOrigin: AutoMovieVector3Tuple = AutoMovieEngineConstructionViews.point(
    record.axis.origin,
  );
  const scale: number = Math.max(
    1,
    ...connection.wall.map(Math.abs),
    ...connection.root.map(Math.abs),
  );
  const error: number = 64 * Number.EPSILON * scale;
  for (let c: number = 0; c < 3; c++)
    if (
      Math.abs(n[c]! - connection.normal[c]!) > 64 * Number.EPSILON ||
      Math.abs(
        connection.root[c]! + connection.embed * n[c]! - connection.wall[c]!,
      ) > error ||
      Math.abs(oldOrigin[c]! + wall * n[c]! - connection.wall[c]!) > error
    )
      throw new Error(
        "Mass root, wall, embedding and original axis do not share one frame and unit",
      );
  const delta: number = connection.embed - wall;
  const oldTop: number = original.stations.at(-1)!;
  if (Math.abs(oldTop - wall - connection.amplitude) > error)
    throw new Error(
      "A mass connection changed the original wall-to-apex clock",
    );
  const prepared: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(original);
  if (prepared === null || !prepared.success)
    throw new Error("The original mass root field is unavailable");
  const valuesResult = AutoMovieEngineLoftViewRead.values(prepared.value, 0);
  if (!valuesResult.success) throw new Error(humanResultReason(valuesResult));
  const values = valuesResult.value;
  const rootShape: ReturnType<typeof AutoMovieEngineLoftSectionNative.point> =
    AutoMovieEngineLoftSectionNative.point(values);
  const rootFrame: ReturnType<typeof original.axis.at> = original.axis.at(0);
  function originalContact(
    phi: number,
  ): IAutoMovieResult<IAutoMovieHumanMassSource.IContact, IAutoMovieGeometryError, null> {
    if (!rootShape.success) return rootShape;
    const sampled: ReturnType<typeof rootShape.value> = rootShape.value(phi);
    if (!sampled.success) return sampled;
    const local: typeof sampled.value = sampled.value;
    const point: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
      rootFrame.origin,
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(rootFrame.u, local[0]),
        AutoMovieEngineSolidVector.scale(rootFrame.v, local[1]),
      ),
    );
    const chords: IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> =
      connection.parent.chord(point[1], point[2]);
    if (!chords.success) return chords;
    const chord: IAutoMovieHumanGlutealParent.IChord | undefined =
      chords.value.find(
        (candidate: IAutoMovieHumanGlutealParent.IChord): boolean =>
          point[0] > candidate.back.x && point[0] < candidate.front.x,
      );
    return chord === undefined
      ? humanResultFailure(
        "Original mass root leaves the actual parent",
        "$input.connection",
        phi,
        "a phase whose mass root lies within its parent",
        "construction",
      )
      : { success: true, value: { point, chord } };
  }
  if (
    connection.rootInterval !== undefined &&
    connection.rootInterval[1] <= connection.rootInterval[0]
  )
    throw new Error(
      "Mass root support needs its actual increasing parent interval",
    );
  if (
    connection.rootInterval !== undefined &&
    oldOrigin[0] > connection.rootInterval[0] &&
    oldOrigin[0] < connection.rootInterval[1]
  ) {
    for (let k: number = 0; k < 64; k++) {
      const contact: IAutoMovieResult<IAutoMovieHumanMassSource.IContact, IAutoMovieGeometryError, null> =
        originalContact((2 * Math.PI * k) / 64);
      if (!contact.success) throw new Error(humanResultReason(contact));
    }
    return {
      ...definition,
      massConnection: {
        ...connection,
        root: oldOrigin,
        embed: wall,
        transfer: "original-root",
        original: { part: original, view: record },
        contact: originalContact,
      },
    };
  }
  if (delta < 0)
    throw new Error(
      "A shallower unsupported mass root requires an explicit source-domain transfer; no inner rescaling is defined",
    );
  const newTop: number = oldTop + delta;
  function station(s: number): number {
    return s + delta;
  }
  function convert(
    outline: IAutoMovieViewPart.IOutline,
    radial: boolean,
  ): IAutoMovieViewPart.IOutline {
    const sourceResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(outline, radial ? { top: oldTop } : {});
    if (!sourceResult.success) throw new Error(humanResultReason(sourceResult));
    const source: IAutoMovieViewOutline.IOutline = sourceResult.value;
    const parameter: IAutoMovieViewPart.IOutline["parameter"] = radial
      ? { type: "root", end: "top", pole: newTop }
      : source.parameter;
    if (!radial && parameter !== undefined)
      throw new Error(
        "Mass fullness transfer needs its original physical-station clock",
      );
    const span: number =
      AutoMovieEngineViewParameter.at(parameter, newTop) -
      AutoMovieEngineViewParameter.at(parameter, 0);
    const knots: IAutoMovieViewPart.IKnot[] = source.knots.map(
      (knot: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => {
        const readResult = AutoMovieEngineViewOutlineRead.at(source, knot.station);
        if (!readResult.success) throw new Error(humanResultReason(readResult));
        const read = readResult.value;
        return {
          site:
            delta > 0 && knot.station === 0 ? "retained embedded" : knot.site,
          station: station(knot.station),
          value: read.value,
          jet: {
            first: read.parameterJet[0] * span,
            second: read.parameterJet[1] * span * span,
          },
        };
      },
    );
    if (delta > 0)
      knots.unshift({
        site: "embedded",
        station: 0,
        value: knots[0]!.value,
        jet: { first: 0, second: 0 },
      });
    const result: IAutoMovieViewPart.IOutline = {
      ...outline,
      parameter,
      knots,
    };
    const checkResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(result, radial ? { top: newTop } : {});
    if (!checkResult.success) throw new Error(humanResultReason(checkResult));
    const check: IAutoMovieViewOutline.IOutline = checkResult.value;
    if (radial)
      for (const s of [
        0,
        delta,
        ...AutoMovieEngineViewOutline.criticalStations(check).filter(
          (s: number): boolean => s < delta,
        ),
      ]) {
        const value = AutoMovieEngineViewOutlineRead.value(check, s);
        if (
          !value.success ||
          (knots[0]!.value > 0 ? value.value <= 0 : value.value >= 0)
        )
          throw new Error(
            "The new inward prefix does not keep its signed radial source",
          );
      }
    return result;
  }
  if (
    original.fullness.kind !== "shoulder" ||
    original.fullness.departures !== undefined
  )
    throw new Error(
      "Mass source transfer requires its declared common fullness",
    );
  const axis: IAutoMovieConstructionView["axis"] = {
    ...record.axis,
    origin: humanConstructionViewPoint(connection.root),
  };
  const frame = AutoMovieEngineConstructionViews.frame(axis);
  if (!frame.success) throw new Error(humanResultReason(frame));
  const part: IAutoMovieViewPart = {
    ...original,
    axis: frame.value,
    stations: [...new Set([0, ...original.stations.map(station)])],
    front: {
      positive: convert(original.front.positive, true),
      negative: convert(original.front.negative, true),
    },
    side: {
      positive: convert(original.side.positive, true),
      negative: convert(original.side.negative, true),
    },
    fullness: {
      kind: "shoulder",
      shoulder: convert(original.fullness.shoulder, false),
    },
  };
  return {
    part,
    view: humanConstructionViewOf(part, axis),
    diagnostics: [...definition.diagnostics],
    massConnection: {
      ...connection,
      transfer: delta === 0 ? "original-root" : "inner-prefix",
      original: { part: original, view: record },
    },
  };
}
