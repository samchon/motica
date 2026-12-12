import {
  AutoMovieEngineGeometry,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
} from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanConicSection,
  IAutoMovieViewPart,
  IAutoMovieViewPartTop,
} from "@automovie/interface";

import type { AutoMovieHumanNativeFamily } from "../../../generation/AutoMovieHumanNativeFamily";
import type { AutoMovieHumanNativeScaleProfile } from "../../../generation/AutoMovieHumanNativeScaleProfile";
import { humanNativeControlLawOutline } from "../../calibration/native-control-law/humanNativeControlLawOutline";
import { humanNativeControlLawSection } from "../../calibration/native-control-law/humanNativeControlLawSection";
import { humanNativeScaleProfileOf } from "../../shape-curves/native-scale-profile/humanNativeScaleProfileOf";
import { humanConicLoftMirror } from "../conic-loft/humanConicLoftMirror";
import { humanConicLoftPart } from "../conic-loft/humanConicLoftPart";
import { humanConicLoftPhaseCount } from "../conic-loft/humanConicLoftPhaseCount";
import { humanConicLoftSampled } from "../conic-loft/humanConicLoftSampled";
import { humanConicSectionDependents } from "../conic-section/humanConicSectionDependents";
import { humanConicSectionFrame } from "../conic-section/humanConicSectionFrame";
import { humanConicSectionNeighbours } from "../conic-section/humanConicSectionNeighbours";
import { humanConicSectionOffsets } from "../conic-section/humanConicSectionOffsets";
import { humanConicSectionResolve } from "../conic-section/humanConicSectionResolve";
import { humanConicSectionUnits } from "../conic-section/humanConicSectionUnits";
import { humanConicSectionUnplace } from "../conic-section/humanConicSectionUnplace";
import { chooseHumanNativeSource } from "../native-source-authority/chooseHumanNativeSource";
import { equalHumanNativeSourceCaps } from "../native-source-authority/equalHumanNativeSourceCaps";
import { equalHumanNativeSourceControls } from "../native-source-authority/equalHumanNativeSourceControls";
import { readHumanNativeSourceEnds } from "../native-source-authority/readHumanNativeSourceEnds";
import { readNamedHumanNativeSource } from "../native-source-authority/readNamedHumanNativeSource";
import { reflectHumanNativeSourceAxis } from "../native-source-authority/reflectHumanNativeSourceAxis";
import { sampleHumanNativeSourceRows } from "../native-source-authority/sampleHumanNativeSourceRows";
import { humanNativeSourceLawCreate } from "../native-source-law/humanNativeSourceLawCreate";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Generate complete planar controls, independent fixed-direction features and native source functions together.
 *
 * @evidence contracts/development/implementation.md#principled-implementation Affine invariance carries all planar conic controls; unchanged shares/layout retain their role. Actual derived native outlines own the new interpolants, with original protected scalar2 reproduced by shared-jet quintics and native parameter conversion. A jet-carrying station-varying scale is applied to the source function by the product rule (NativeSourceLaw), so a site junction binds a value the source already holds: to the stored original when the request keeps the generated caps, and to the original controls under the requested caps when it changes them (production drops each limb's distal cap). A plain varying scale keeps the knot-sampled controls, and a junction it disagrees with is refused by the control law under the family's and outline's names.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure One family owns its axis, source and reflection callbacks; every existing ConicLoft consumer reaches those same definitions before lofting.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts Uses no completed child loft to generate a parent boundary and does not replace source leaves after construction. Feature amplitude/window is evaluated once at its site with a fixed invocation axis/turn; it is not ambient-field transport.
 * @evidence contracts/development/common.md#meaningful-documentation Names original/native ownership, material-map limits, fixed feature direction and protected actual scalar derivatives.
 * @evidence contracts/development/implementation.md#efficient-algorithms Linear control and net passes precede the existing part generation; each protected scalar needs its bounded union/native preparation. No whole skin is built.
 * @evidence contracts/development/implementation.md#reuse-equivalent-work Actual accepted source controls/clocks are shared by every native consumer in the invocation; identical directional controls keep their exact scalar owners.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources The returned family retains one spec and its borrowed immutable original bank for reader lifetime, with no global cache or process.
 */
export function humanNativeFamilyCreate(spec: ISpec): IAutoMovieHumanConicLoft.IFamily {
  const prior: IAutoMovieHumanConicLoft.IFamily = spec.original;
  function centreAt(s: number): AutoMovieVector2Tuple {
    return spec.centre === undefined ? [0, 0] : spec.centre.jet(s).value;
  }
  const columns: number[][] = prior.knots.map(
    (s: number, k: number): number[] =>
      vector(
        prior.values.map((row: number[]): number => row[k]!),
        prior.layout,
        spec.scale(s),
        centreAt(s),
      ),
  );
  const values: number[][] = prior.values.map(
    (_: number[], f: number): number[] =>
      columns.map((column: number[]): number => column[f]!),
  );
  function tip(end: IAutoMovieHumanConicLoft.ITip | null): IAutoMovieHumanConicLoft.ITip | null {
    return end === null
      ? null
      : {
          ...end,
          from: spec.station(end.from),
          tip: spec.station(end.tip),
          ...(end.centre === undefined
            ? {}
            : {
                centre: end.centre.map(
                  (x: number, k: number): number =>
                    spec.centre === undefined
                      ? x * spec.scale(end.from)[k]!
                      : centreAt(end.from)[k]! +
                        spec.scale(end.from)[k]! *
                          (x - centreAt(end.from)[k]!),
                ) as [number, number],
              }),
        };
  }
  const made: IAutoMovieHumanConicLoft.IFamily = {
    ...spec.bone,
    knots: prior.knots.map(spec.station),
    values,
    reliefs: spec.features,
    ...(prior.tips === undefined
      ? {}
      : { tips: [tip(prior.tips[0]), tip(prior.tips[1])] }),
  };
  const stored: IAutoMovieViewPart | undefined = spec.originals.get(prior.name);
  if (stored === undefined)
    throw new Error("native original controls absent for " + prior.name);
  // The hoisted source preparation below sees the controls the refusal established.
  const original: IAutoMovieViewPart = stored;
  // A scale that carries its jet is applied to the source function itself, a(s)·f(s), when the original source is read in this
  // family's own material stations; knot-sampled controls would leave the wall between knots off the law. Such a scale is uniform
  // only when it is constant by construction: equal samples at the family's knots do not show what it does between them.
  const profile: AutoMovieHumanNativeScaleProfile.IScale | null = humanNativeScaleProfileOf(
    spec.scale,
  );
  const firstScale: AutoMovieVector2Tuple = spec.scale(prior.knots[0]!);
  const uniform: boolean =
    (profile === null || profile.constant !== null) &&
    firstScale[0] === firstScale[1] &&
    prior.knots.every(
      (s: number): boolean =>
        spec.scale(s)[0] === firstScale[0] &&
        spec.scale(s)[1] === firstScale[1] &&
        spec.station(s) === s,
    );
  const material: boolean =
    prior.knots.every((s: number): boolean => spec.station(s) === s) &&
    original.stations.every((s: number): boolean => spec.station(s) === s);
  let prepared: IPreparedSource | undefined;
  /**
   * The caller cap/scalar scope is prepared once, independently of tessellation.
   */
  function prepareSource(family: IAutoMovieHumanConicLoft.IFamily): IPreparedSource {
    const selected: IAutoMovieViewPart | undefined = spec.authority === undefined
      ? undefined
      : chooseHumanNativeSource(spec.authority, family, made, spec.originals);
    if (
      prepared === undefined ||
      prepared.values !== family.values ||
      prepared.knots !== family.knots ||
      prepared.layout !== family.layout ||
      !sameTips(prepared.tips, family.tips) || prepared.name !== family.name || prepared.selected !== selected
    ) {
      const canonical: IAutoMovieViewPart = selected ?? humanConicLoftPart(
        { ...family, native: undefined, reliefs: undefined, turn: undefined },
        original.stations.map(spec.station),
      );
      const sameControls: boolean = equalHumanNativeSourceControls(
        family,
        made,
      );
      const sameCaps: boolean =
        equalHumanNativeSourceCaps(family.tips?.[0], made.tips?.[0]) &&
        equalHumanNativeSourceCaps(family.tips?.[1], made.tips?.[1]) &&
        canonical.pole === original.pole &&
        canonical.stations[0] === original.stations[0] &&
        canonical.stations.at(-1) === original.stations.at(-1);
      // A request whose caps differ from the generated family's (production drops a limb's distal cap, as its original source does)
      // has its own source function: the original controls under the requested caps, unscaled. A jet-carrying scale applies to that
      // function as it does to the stored original; scaling its knot controls instead would miss the law between the family's knots.
      function uncap(end: IAutoMovieHumanConicLoft.ITip | null): IAutoMovieHumanConicLoft.ITip | null {
        return end === null || end.centre === undefined
          ? end
          : {
              ...end,
              centre: end.centre.map(
                (x: number, k: number): number =>
                  centreAt(end.from)[k]! +
                  (x - centreAt(end.from)[k]!) / spec.scale(end.from)[k]!,
              ) as [number, number],
            };
      }
      function requested(): IAutoMovieViewPart {
        return humanConicLoftPart(
          {
            ...family,
            native: undefined,
            reliefs: undefined,
            turn: undefined,
            values: prior.values,
            knots: prior.knots,
            ...(family.tips === undefined
              ? {}
              : { tips: [uncap(family.tips[0]), uncap(family.tips[1])] }),
          },
          original.stations,
        );
      }
      // A scaling centre moves coordinates as a station function even under a constant ratio, so only the function law can carry
      // it; an exact unit ratio leaves every coordinate where it is and keeps the paths below.
      const centred: boolean =
        spec.centre !== undefined &&
        !(
          (uniform || (profile !== null && profile.constant !== null)) &&
          firstScale[0] === 1 &&
          firstScale[1] === 1
        );
      if (
        centred &&
        selected === undefined &&
        !(sameControls && profile !== null && material)
      )
        throw new Error(
          "a scaling centre needs a jet-carrying scale on unchanged controls in the family's own material stations: " +
            family.name,
        );
      const source: IAutoMovieViewPart =
        selected ??
        (sameControls && sameCaps && uniform && !centred
          ? humanNativeSourceLawCreate(original, spec.axis, firstScale, [])
          : sameControls && profile !== null && material
            ? humanNativeSourceLawCreate(
                sameCaps ? original : requested(),
                spec.axis,
                profile,
                [],
                centred ? spec.centre : undefined,
              )
            : canonical);
      function scalar(
        next: IAutoMovieViewPart.IOutline,
        select: (part: IAutoMovieViewPart) => IAutoMovieViewPart.IOutline,
        radial: boolean,
        label: string,
      ): IAutoMovieViewPart.IOutline {
        let result: IAutoMovieViewPart.IOutline = next;
        for (const owner of spec.protection) {
          const target: IAutoMovieViewPart | undefined = owner.sources.get(
            selected === undefined ? prior.name : family.name,
          );
          if (target === undefined)
            throw new Error(
              "native shared boundary source absent: " + prior.name,
            );
          try {
            result = humanNativeControlLawOutline(
              select(target),
              result,
              owner.requirement,
              radial ? readHumanNativeSourceEnds(target) : {},
              radial ? readHumanNativeSourceEnds(canonical) : {},
            );
          } catch (error: unknown) {
            throw new Error(
              `${family.name} ${label}: ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }
        return result;
      }
      function quarters<T>(
        items: IAutoMovieViewPart.IQuarters<T>,
        apply: (item: T, k: number) => T,
      ): IAutoMovieViewPart.IQuarters<T> {
        return items.map(apply) as IAutoMovieViewPart.IQuarters<T>;
      }
      function top(part: IAutoMovieViewPart): IAutoMovieViewPartTop {
        if (part.fullness.kind !== "top")
          throw new Error(
            "native shared control target requires complete top source",
          );
        return part.fullness;
      }
      let fullness: IAutoMovieViewPart.IFullness = source.fullness;
      if (spec.protection.length !== 0) {
        if (fullness.kind !== "top")
          throw new Error(
            "native protected source needs complete top controls",
          );
        function split(
          item: IAutoMovieViewPart.ISplit,
          select: (part: IAutoMovieViewPart) => IAutoMovieViewPart.ISplit,
          label: string,
        ): IAutoMovieViewPart.ISplit {
          return ({
            u: scalar(item.u, (p) => select(p).u, true, label + ".u"),
            v: scalar(item.v, (p) => select(p).v, true, label + ".v"),
            angle: scalar(
              item.angle,
              (p) => select(p).angle,
              false,
              label + ".angle",
            ),
            shoulder: scalar(
              item.shoulder,
              (p) => select(p).shoulder,
              false,
              label + ".shoulder",
            ),
          });
        }
        fullness = {
          ...fullness,
          shoulders: quarters(fullness.shoulders, (item, q) =>
            scalar(item, (p) => top(p).shoulders[q]!, false, "shoulders." + q),
          ),
          ...(fullness.touch === undefined
            ? {}
            : {
                touch: quarters(fullness.touch, (item, q) =>
                  scalar(item, (p) => top(p).touch![q]!, true, "touch." + q),
                ),
              }),
          ...(fullness.splits === undefined
            ? {}
            : {
                splits: quarters(fullness.splits, (item, q) =>
                  split(item, (p) => top(p).splits![q]!, "splits." + q),
                ),
              }),
          ...(fullness.pieces === undefined
            ? {}
            : {
                pieces: quarters(fullness.pieces, (items, q) =>
                  items.map((item, j) =>
                    split(
                      item,
                      (p) => top(p).pieces![q]![j]!,
                      "pieces." + q + "." + j,
                    ),
                  ),
                ),
              }),
        };
      }
      const resolved: IAutoMovieViewPart = {
        ...source,
        axis: selected?.axis ?? spec.axis,
        front:
          spec.protection.length === 0
            ? source.front
            : {
                positive: scalar(
                  source.front.positive,
                  (p) => p.front.positive,
                  true,
                  "front.positive",
                ),
                negative: scalar(
                  source.front.negative,
                  (p) => p.front.negative,
                  true,
                  "front.negative",
                ),
              },
        side:
          spec.protection.length === 0
            ? source.side
            : {
                positive: scalar(
                  source.side.positive,
                  (p) => p.side.positive,
                  true,
                  "side.positive",
                ),
                negative: scalar(
                  source.side.negative,
                  (p) => p.side.negative,
                  true,
                  "side.negative",
                ),
              },
        fullness,
      };
      const native = AutoMovieEngineLoftViewSource.create(resolved);
      if (native === null || !native.success)
        throw new Error("native sampling source unavailable: " + family.name);
      const girth: number = Math.max(
        ...resolved.stations.map((s: number): number => {
          const rowResult = AutoMovieEngineLoftViewRead.values(native.value, s);
          if (!rowResult.success) throw new Error(humanResultReason(rowResult));
          const row = rowResult.value;
          const a: number = (row.extents[0]! + row.extents[2]!) / 2,
            b: number = (row.extents[1]! + row.extents[3]!) / 2;
          return AutoMovieEngineGeometry.ellipsePerimeterRamanujan1(a, b);
        }),
      );
      prepared = {
        values: family.values,
        knots: family.knots,
        layout: family.layout,
        tips: family.tips,
        source: resolved,
        selected,
        name: family.name,
        girth,
      };
    }
    return prepared!;
  }
  made.native = {
    axis: spec.authority === undefined ? spec.axis : readNamedHumanNativeSource(spec.authority, made.name).axis,
    source: (family: IAutoMovieHumanConicLoft.IFamily): IAutoMovieViewPart => ({
      ...prepareSource(family).source,
      name: family.name,
      ...(family.reliefs === undefined || family.reliefs.length === 0
        ? { reliefs: undefined }
        : { reliefs: family.reliefs }),
    }),
    part: (family: IAutoMovieHumanConicLoft.IFamily, requested: number[]): IAutoMovieViewPart => {
      const prepared: IPreparedSource = prepareSource(family);
      // Layer/refinement requests cannot select another scalar function.
      if (
        requested.length < 2 ||
        requested.some(
          (s: number, k: number): boolean =>
            k > 0 && s <= requested[k - 1]!,
        )
      )
        throw new Error("native sampling stations must increase");
      const [bottom, top] = family.tips ?? [null, null];
      const stations: number[] = sampleHumanNativeSourceRows(spec.authority?.sampling, [
        ...new Set([
          ...prepared.source.stations.filter(
            (s: number): boolean =>
              (bottom !== null && s <= bottom.from) ||
              (top !== null && s >= top.from),
          ),
          ...requested.filter(
            (s: number): boolean =>
              (bottom === null || s > bottom.from) &&
              (top === null || s < top.from),
          ),
        ]),
      ].sort((a: number, b: number): number => a - b),
        [prepared.source.stations[0]!, prepared.source.stations.at(-1)!]);
      const actual: IAutoMovieViewPart = {
        ...prepared.source,
        name: family.name,
        axis: prepared.source.axis,
        stations,
        samples: humanConicLoftPhaseCount(family, prepared.girth),
        phases: undefined,
        ...(family.reliefs === undefined || family.reliefs.length === 0
          ? { reliefs: undefined }
          : { reliefs: family.reliefs }),
      };
      // Match the ordinary producer's sampling scope: cap starts are
      // regular wall rings, while a collapsed pole has no turning chord.
      const wall: number[] = stations.filter(
        (s: number): boolean =>
          (bottom === null || s >= bottom.from) &&
          (top === null || s <= top.from),
      );
      return humanConicLoftSampled(family, actual, wall);
    },
    mirror: (family: IAutoMovieHumanConicLoft.IFamily, name: string): IAutoMovieHumanConicLoft.IFamily => {
      if (spec.authority !== undefined) chooseHumanNativeSource(spec.authority, family, made, spec.originals);
      const mirrored: IAutoMovieHumanConicLoft.IFamily = humanConicLoftMirror(
        { ...family, native: undefined },
        name,
      );
      // The twin's chart has its v negated (H.mirror), so its scaling centre is the same line with v and its derivatives negated.
      const line: AutoMovieHumanNativeScaleProfile.ICentre | undefined = spec.centre;
      const reflectedFamily: IAutoMovieHumanConicLoft.IFamily = humanNativeFamilyCreate({
        ...spec,
        ...(line === undefined
          ? {}
          : {
              centre: {
                breaks: line.breaks,
                jet: (s: number): AutoMovieHumanNativeScaleProfile.IJet => {
                  const jet: AutoMovieHumanNativeScaleProfile.IJet = line.jet(s);
                  return {
                    value: [jet.value[0], -jet.value[1]],
                    first: [jet.first[0], -jet.first[1]],
                    second: [jet.second[0], -jet.second[1]],
                  };
                },
              },
            }),
        original: humanConicLoftMirror(prior, name),
        bone: humanConicLoftMirror(spec.bone, name),
        axis: spec.authority === undefined ? reflectHumanNativeSourceAxis(spec.axis) : readNamedHumanNativeSource(spec.authority, name).axis,
        features: mirrored.reliefs ?? [],
      });
      return {
        ...reflectedFamily,
        ...mirrored,
        ...(spec.authority === undefined ? {} : {
          values: reflectedFamily.values, knots: reflectedFamily.knots,
          layout: reflectedFamily.layout, tips: reflectedFamily.tips,
        }),
        native: reflectedFamily.native,
      };
    },
  };
  return made;
}

type ISpec = AutoMovieHumanNativeFamily.ISpec;

/**
 * Encode every affine original point/tangent back into its unchanged native layout. With a centre off the chart origin each point
 * becomes centre + scale·(point - centre); a section that stands on its median line has no v to move.
 */
function vector(
  values: readonly number[],
  layout: IAutoMovieHumanConicSection.ILayout,
  scale: AutoMovieVector2Tuple,
  centre: AutoMovieVector2Tuple = [0, 0],
): number[] {
  if (scale[0] === 1 && scale[1] === 1) return [...values];
  const moved: boolean = centre[0] !== 0 || centre[1] !== 0;
  if (!moved && scale[0] === scale[1])
    return values.map((value: number, field: number): number =>
      humanConicSectionUnits(layout)[field] === "mm" ? value * scale[0] : value,
    );
  if (
    centre[1] !== 0 &&
    scale[1] !== 1 &&
    (layout.mirror ||
      layout.anchors.some((anchor: IAutoMovieHumanConicSection.IAnchor): boolean => anchor.mid === true))
  )
    throw new Error(
      "a section on its median line scales about a centre on that line: the centre's v must be 0",
    );
  const chain: IAutoMovieHumanConicSection.IChain = humanNativeControlLawSection(
    humanConicSectionResolve(values, layout),
    centre,
    [0, 0],
    scale,
  );
  const result: number[] = [...values];
  const offsets = humanConicSectionOffsets(layout);
  const done: (AutoMovieVector2Tuple | null)[] = layout.anchors.map(
    (): null => null,
  );
  let previous: number = 0;
  layout.anchors.forEach((anchor: IAutoMovieHumanConicSection.IAnchor, k: number): void => {
    const f: number = offsets.at[k]!;
    const p: AutoMovieVector2Tuple = chain.input.points[k]!;
    const t: AutoMovieVector2Tuple = chain.input.tangents[k]!;
    if (anchor.kind === "u" || anchor.kind === "v") {
      result[f] = p[0];
      if (anchor.mid !== true) result[f + 1] = p[1];
      done[k] = p;
    } else if (anchor.kind === "f") {
      if (k === 0 || layout.anchors[k - 1]!.kind !== "f") previous = 0;
      const [before, after]: [number, number] = humanConicSectionFrame(k, layout);
      const read = humanConicSectionUnplace(
        chain.input.points[before]!,
        chain.input.points[after]!,
        p,
        Math.atan2(t[1], t[0]),
        previous,
      );
      result[f] = read.values[0];
      result[f + 1] = read.values[1];
      result[f + 2] =
        read.values[2] +
        2 *
          Math.PI *
          Math.round((values[f + 2]! - read.values[2]) / (2 * Math.PI));
      previous = read.t;
      done[k] = p;
    }
  });
  for (const k of humanConicSectionDependents(layout)) {
    const anchor: IAutoMovieHumanConicSection.IAnchor = layout.anchors[k]!;
    if (anchor.kind === "i") {
      const [before, after]: [number, number] = humanConicSectionNeighbours(
        k,
        done,
      );
      const a: AutoMovieVector2Tuple = chain.input.points[before]!;
      const b: AutoMovieVector2Tuple = chain.input.points[after]!;
      const t: AutoMovieVector2Tuple = chain.input.tangents[k]!;
      const raw: number =
        Math.atan2(t[1], t[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      result[offsets.at[k]! + 1] =
        raw +
        2 *
          Math.PI *
          Math.round((values[offsets.at[k]! + 1]! - raw) / (2 * Math.PI));
    }
    done[k] = chain.input.points[k]!;
  }
  return result;
}

/**
 * Invocation-local canonical controls, cap binding and independent density estimate.
 */
interface IPreparedSource {
  values: number[][];
  knots: number[];
  layout: IAutoMovieHumanConicSection.ILayout;
  tips: IAutoMovieHumanConicLoft.IFamily["tips"];
  source: IAutoMovieViewPart;
  /**
   * Selected name/source identity participates in this local cache.
   */
  selected: IAutoMovieViewPart | undefined;
  /**
   * Named source identity in the same invocation cache.
   */
  name: string;
  girth: number;
}

/** The same closing tips at both ends: equal cap fields, or both ends open. */
function sameTips(
  a: IAutoMovieHumanConicLoft.IFamily["tips"],
  b: IAutoMovieHumanConicLoft.IFamily["tips"],
): boolean {
  return equalHumanNativeSourceCaps(a?.[0], b?.[0]) &&
    equalHumanNativeSourceCaps(a?.[1], b?.[1]);
}
