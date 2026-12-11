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
): IAutoMovieResult<IAutoMovieHumanSourceDefinition, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  function fail(
    reason: string,
    path: string,
    value: unknown,
    expected: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return { ...humanResultFailure(reason, path, value, expected, "construction"), warnings };
  }
  if (definition.part === null || definition.view === null)
    return fail(
      "The original mass is unavailable",
      "$input.definition", definition.diagnostics, "an admitted mass and its original view",
    );
  const original: IAutoMovieViewPart = definition.part;
  const record: IAutoMovieConstructionView = definition.view;
  if (record.axis.type !== "straight" || original.pole !== "top")
    return fail(
      "A mass connection requires its actual straight top-pole source",
      "$input.definition", record.axis.type, "a straight mass with a top pole",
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
    return fail(
      "A mass connection requires a positive source-owned embedding from station zero",
      "$input.connection.embed", connection.embed, "a positive root-to-wall embedding from station zero",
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
      return fail(
        "Mass root, wall, embedding and original axis do not share one frame and unit",
        "$input.connection.root", connection.root, "one consistent root, wall and mass frame",
      );
  const delta: number = connection.embed - wall;
  const oldTop: number = original.stations.at(-1)!;
  if (Math.abs(oldTop - wall - connection.amplitude) > error)
    return fail(
      "A mass connection changed the original wall-to-apex clock",
      "$input.connection.amplitude", connection.amplitude, "the original wall-to-apex length",
    );
  if (
    connection.rootInterval !== undefined &&
    connection.rootInterval[1] <= connection.rootInterval[0]
  )
    return fail(
      "Mass root support needs its actual increasing parent interval",
      "$input.connection.rootInterval", connection.rootInterval, "an increasing support interval",
    );
  if (
    connection.rootInterval !== undefined &&
    oldOrigin[0] > connection.rootInterval[0] &&
    oldOrigin[0] < connection.rootInterval[1]
  ) {
    const prepared: IAutoMovieLoftViewSource.IResult | null =
      AutoMovieEngineLoftViewSource.create(original);
    if (prepared === null)
      return fail(
        "The original mass root field is unavailable",
        "$input.definition.part", original.name, "a native root field",
      );
    if (prepared.warnings !== undefined) warnings.push(...prepared.warnings);
    if (!prepared.success) return { ...prepared, warnings };
    const values: ReturnType<typeof AutoMovieEngineLoftViewRead.values> =
      AutoMovieEngineLoftViewRead.values(prepared.value, 0);
    if (values.warnings !== undefined) warnings.push(...values.warnings);
    if (!values.success) return { ...values, warnings };
    const shape: ReturnType<typeof AutoMovieEngineLoftSectionNative.point> =
      AutoMovieEngineLoftSectionNative.point(values.value);
    if (shape.warnings !== undefined) warnings.push(...shape.warnings);
    if (!shape.success) return { ...shape, warnings };
    const rootShape: typeof shape.value = shape.value;
    const rootFrame: ReturnType<typeof original.axis.at> = original.axis.at(0);
    function originalContact(
      phi: number,
    ): IAutoMovieResult<IAutoMovieHumanMassSource.IContact, IAutoMovieGeometryError, null> {
      const sampled: ReturnType<typeof rootShape> = rootShape(phi);
      if (!sampled.success) return sampled;
      const local: typeof sampled.value = sampled.value;
      const point: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
        rootFrame.origin,
        AutoMovieEngineSolidVector.add(
          AutoMovieEngineSolidVector.scale(rootFrame.u, local[0]),
          AutoMovieEngineSolidVector.scale(rootFrame.v, local[1]),
        ),
      );
      const chords: ReturnType<IAutoMovieHumanGlutealParent.IParent["chord"]> =
        connection.parent.chord(point[1], point[2]);
      const observed: IAutoMovieGeometryError[] = [
        ...(sampled.warnings ?? []),
        ...(chords.warnings ?? []),
      ];
      if (!chords.success) return { ...chords, warnings: observed };
      const chord: IAutoMovieHumanGlutealParent.IChord | undefined =
        chords.value.find(
          (candidate: IAutoMovieHumanGlutealParent.IChord): boolean =>
            point[0] > candidate.back.x && point[0] < candidate.front.x,
        );
      if (chord === undefined)
        return {
          ...humanResultFailure(
            "Original mass root leaves the actual parent",
            "$input.connection", phi, "a phase whose mass root lies within its parent", "construction",
          ),
          warnings: observed,
        };
      return { success: true, value: { point, chord }, warnings: observed };
    }
    for (let k: number = 0; k < 64; k++) {
      const contact: ReturnType<typeof originalContact> = originalContact((2 * Math.PI * k) / 64);
      if (contact.warnings !== undefined) warnings.push(...contact.warnings);
      if (!contact.success) return { ...contact, warnings };
    }
    return {
      success: true,
      warnings,
      value: {
        ...definition,
        massConnection: {
          ...connection,
          root: oldOrigin,
          embed: wall,
          transfer: "original-root",
          original: { part: original, view: record },
          contact: originalContact,
        },
      },
    };
  }
  if (delta < 0)
    return fail(
      "A shallower unsupported mass root requires an explicit source-domain transfer; no inner rescaling is defined",
      "$input.connection.embed", connection.embed, "an embedding at least as deep as the original wall",
    );
  const newTop: number = oldTop + delta;
  function station(s: number): number {
    return s + delta;
  }
  function convert(
    outline: IAutoMovieViewPart.IOutline,
    radial: boolean,
  ): IAutoMovieResult<IAutoMovieViewPart.IOutline, IAutoMovieGeometryError, null> {
    const sourceResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(outline, radial ? { top: oldTop } : {});
    if (sourceResult.warnings !== undefined) warnings.push(...sourceResult.warnings);
    if (!sourceResult.success) return { ...sourceResult, warnings };
    const source: IAutoMovieViewOutline.IOutline = sourceResult.value;
    const parameter: IAutoMovieViewPart.IOutline["parameter"] = radial
      ? { type: "root", end: "top", pole: newTop }
      : source.parameter;
    if (!radial && parameter !== undefined)
      return fail(
        "Mass fullness transfer needs its original physical-station clock",
        "$input.definition.part.fullness", parameter, "a physical-station outline",
      );
    const span: number =
      AutoMovieEngineViewParameter.at(parameter, newTop) -
      AutoMovieEngineViewParameter.at(parameter, 0);
    const knots: IAutoMovieViewPart.IKnot[] = [];
    for (const knot of source.knots) {
      const read: ReturnType<typeof AutoMovieEngineViewOutlineRead.at> =
        AutoMovieEngineViewOutlineRead.at(source, knot.station);
      if (read.warnings !== undefined) warnings.push(...read.warnings);
      if (!read.success) return { ...read, warnings };
      knots.push({
        site: delta > 0 && knot.station === 0 ? "retained embedded" : knot.site,
        station: station(knot.station),
        value: read.value.value,
        jet: {
          first: read.value.parameterJet[0] * span,
          second: read.value.parameterJet[1] * span * span,
        },
      });
    }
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
    if (checkResult.warnings !== undefined) warnings.push(...checkResult.warnings);
    if (!checkResult.success) return { ...checkResult, warnings };
    const check: IAutoMovieViewOutline.IOutline = checkResult.value;
    if (radial)
      for (const s of [
        0,
        delta,
        ...AutoMovieEngineViewOutline.criticalStations(check).filter(
          (s: number): boolean => s < delta,
        ),
      ]) {
        const value: ReturnType<typeof AutoMovieEngineViewOutlineRead.value> =
          AutoMovieEngineViewOutlineRead.value(check, s);
        if (value.warnings !== undefined) warnings.push(...value.warnings);
        if (!value.success) return { ...value, warnings };
        if (knots[0]!.value > 0 ? value.value <= 0 : value.value >= 0)
          return fail(
            "The new inward prefix does not keep its signed radial source",
            "$input.connection.embed", s, "an extension retaining the radial sign",
          );
      }
    return { success: true, value: result };
  }
  if (
    original.fullness.kind !== "shoulder" ||
    original.fullness.departures !== undefined
  )
    return fail(
      "Mass source transfer requires its declared common fullness",
      "$input.definition.part.fullness", original.fullness, "one common shoulder",
    );
  const axis: IAutoMovieConstructionView["axis"] = {
    ...record.axis,
    origin: humanConstructionViewPoint(connection.root),
  };
  const frame: ReturnType<typeof AutoMovieEngineConstructionViews.frame> =
    AutoMovieEngineConstructionViews.frame(axis);
  if (frame.warnings !== undefined) warnings.push(...frame.warnings);
  if (!frame.success) return { ...frame, warnings };
  const up: ReturnType<typeof convert> = convert(original.front.positive, true);
  if (!up.success) return up;
  const down: ReturnType<typeof convert> = convert(original.front.negative, true);
  if (!down.success) return down;
  const lateral: ReturnType<typeof convert> = convert(original.side.positive, true);
  if (!lateral.success) return lateral;
  const medial: ReturnType<typeof convert> = convert(original.side.negative, true);
  if (!medial.success) return medial;
  const fullness: ReturnType<typeof convert> = convert(original.fullness.shoulder, false);
  if (!fullness.success) return fullness;
  const part: IAutoMovieViewPart = {
    ...original,
    axis: frame.value,
    stations: [...new Set([0, ...original.stations.map(station)])],
    front: { positive: up.value, negative: down.value },
    side: { positive: lateral.value, negative: medial.value },
    fullness: { kind: "shoulder", shoulder: fullness.value },
  };
  return {
    success: true,
    warnings,
    value: {
      part,
      view: humanConstructionViewOf(part, axis),
      diagnostics: [...definition.diagnostics],
      massConnection: {
        ...connection,
        transfer: delta === 0 ? "original-root" : "inner-prefix",
        original: { part: original, view: record },
      },
    },
  };
}
