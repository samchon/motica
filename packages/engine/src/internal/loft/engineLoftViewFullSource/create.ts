import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieLoftViewFullSource,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineLoftFrame } from "../../../geometry/AutoMovieEngineLoftFrame";
import { AutoMovieEngineLoftReliefCompose } from "../../../geometry/AutoMovieEngineLoftReliefCompose";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { prepareOriginalViewJet } from "../../solid-construction/prepareOriginalViewJet";
import { point } from "../engineLoftSectionNative/point";
import { values as readValues } from "../engineLoftViewRead/values";
import { create as createViewSource } from "../engineLoftViewSource/create";
import { withSectionReading } from "../withSectionReading";

export function create(
  input: IAutoMovieLoftViewFullSource.IInput,
): IAutoMovieResult<IAutoMovieLoftViewFullSource.IReader, IAutoMovieGeometryError, null> {
  const prepared: IAutoMovieLoftViewSource.IResult | null =
    createViewSource(input);
  if (prepared === null)
    return refuseGeometry("surface", "Full native reader needs an admitted direct scalar source.", { path: "$input.fullness", value: input.fullness.kind });
  if (!prepared.success) return prepared;
  const source: IAutoMovieLoftViewSource.ISource = prepared.value;
  const domain: readonly [number, number] = [
    source.domain[0],
    source.domain[1],
  ];
  const axis: IAutoMovieLoftViewFullSource.IInput["axis"] = input.axis;
  const reliefs: NonNullable<IAutoMovieLoftViewFullSource.IInput["reliefs"]> =
    [...(input.reliefs ?? [])];
  const worldJet: ReturnType<typeof prepareOriginalViewJet> =
    prepareOriginalViewJet(source, axis);

  /**
   * Each capability admits the actual owned physical domain before reading.
   */
  function admit(s: number): IAutoMovieResult<null, IAutoMovieGeometryError> {
    return s < domain[0] || s > domain[1]
      ? refuseGeometry("surface", "Full native query is outside its actual source domain.", { path: "$input.station", value: s })
      : { success: true, value: null };
  }

  /**
   * Value preparation requests no physical-station derivatives.
   */
  function pointAt(s: number): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>, IAutoMovieGeometryError, null> {
    const admitted: ReturnType<typeof admit> = admit(s);
    if (!admitted.success) return admitted;
    const reading: IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> =
      readValues(source, s);
    if (!reading.success) return reading;
    const frame: IAutoMovieLoftSectionFrame = axis.at(s);
    const values: IAutoMovieLoftViewRead.IValues = reading.value;
    const pole: boolean = source.caps.some(
      (cap: IAutoMovieLoftViewSource.ISource["caps"][number]): boolean =>
        cap.pole === s,
    );
    if (
      pole &&
      !values.extents.every((extent: number): boolean => extent === 0)
    )
      return refuseGeometry(
        "surface",
        "The original cap tip differs from its actual collapsed source.",
        { path: "$input.station", value: s },
      );
    const read: ReturnType<typeof point> | null = pole ? null : point(values);
    if (read?.success === false) return read;
    return {
      ...reading,
      value(t: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
        const local: ReturnType<IAutoMovieLoftSectionNative.Reader<[number, number]>> | null =
          read === null ? null : read.value(t);
        if (local?.success === false) return local;
        const p: AutoMovieVector3Tuple =
          local === null
            ? [...frame.origin]
            : AutoMovieEngineLoftFrame.place(frame, local.value[0], local.value[1]);
        const relieved: ReturnType<typeof AutoMovieEngineLoftReliefCompose.point> =
          AutoMovieEngineLoftReliefCompose.point(p, reliefs, s, t, read === null);
        return relieved.success ? { ...relieved, value: p } : relieved;
      },
    };
  }

  return { ...prepared, value: {
    domain,
    pointAt,
    point: (s: number, t: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> =>
      withSectionReading(pointAt(s), (read: IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>) => read(t)),
    jet: (s: number, t: number): IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> => {
      const admitted: ReturnType<typeof admit> = admit(s);
      if (!admitted.success) return admitted;
      if (
        source.caps.some(
          (cap: IAutoMovieLoftViewSource.ISource["caps"][number]): boolean =>
            cap.pole === s,
        )
      )
        return refuseGeometry(
          "surface",
          "The collapsed original pole has no regular physical2 chart.",
          { path: "$input.station", value: s },
        );
      const original: IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> =
        worldJet(s, t);
      if (!original.success) return original;
      const bare: IAutoMovieSolidSurface.IJet = original.value;
      const full: IAutoMovieLoftSurfaceJet = {
        p: bare.p,
        s: bare.u,
        t: bare.v,
        ss: bare.uu,
        st: bare.uv,
        tt: bare.vv,
      };
      const relieved: ReturnType<typeof AutoMovieEngineLoftReliefCompose.jet> =
        AutoMovieEngineLoftReliefCompose.jet(full, reliefs, s, t);
      if (!relieved.success) return relieved;
      return { ...original, value: {
        p: full.p,
        u: full.s,
        v: full.t,
        uu: full.ss,
        uv: full.st,
        vv: full.tt,
      } };
    },
  } };
}
