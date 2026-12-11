import {
  AutoMovieEngineConstruction,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanMassPart,
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieSolidSurface,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanSiteDefinitionOf } from "../../calibration/site-definition/humanSiteDefinitionOf";
import { humanConstructionViewDirection } from "../../construction/construction-view/humanConstructionViewDirection";
import { humanConstructionViewPoint } from "../../construction/construction-view/humanConstructionViewPoint";
import { humanMassSourceRebase } from "../mass-source/humanMassSourceRebase";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare the same original scalar/axis/parent definition without drawing a
 * raw mass loft.
 */
export function humanMassPartDefine(
  input: IAutoMovieHumanMassPart.IInput,
): IAutoMovieHumanMassPart.IDefinition {
  const producer: string = `mass.${input.name}`;
  function fail(detail: string): IAutoMovieHumanMassPart.IDefinition {
    return {
      part: null,
      view: null,
      diagnostics: [{ producer, level: 3, contract: "mass", detail }],
    };
  }

  // The frame at the centre: the axis along the host's outward normal (levelled
  // where the caller asks) and the caller's up.
  let j: IAutoMovieSolidSurface.IJet;
  if (input.originalSource === undefined) {
    const host: ReturnType<IAutoMovieSolidSurface["jet"]> | undefined = input.host?.jet(input.centre[0], input.centre[1]);
    if (host === undefined)
      return fail("The mass has no actual parent world2 reader");
    if (!host.success) return fail(humanResultReason(host));
    j = host.value;
  } else {
    const original = AutoMovieEngineConstruction.loftViewWorldJet(
      input.originalSource.source,
      input.originalSource.part.axis,
      input.centre[0],
      input.centre[1],
    );
    if (!original.success) return fail(humanResultReason(original));
    j = original.value;
  }
  const orientation: 1 | -1 | undefined =
    input.originalSource?.orientation ?? input.host?.orientation;
  if (orientation === undefined)
    return fail("The actual parent has no outward chart orientation");
  const raw: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.cross(j.u, j.v),
  );
  if (raw === null)
    return fail(
      `the host's chart degenerates at [${input.centre.join(", ")}]`,
    );
  const normal: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    raw,
    orientation,
  );
  const levelled: AutoMovieVector3Tuple | null =
    input.sourceFrame !== undefined
      ? AutoMovieEngineSolidVector.unit(input.sourceFrame.normal)
      : input.level === true
        ? AutoMovieEngineSolidVector.unit([normal[0], 0, normal[2]])
        : normal;
  if (levelled === null)
    return fail("the requested mass axis has no nonzero direction");
  const n: AutoMovieVector3Tuple = levelled;
  const origin: AutoMovieVector3Tuple = input.sourceFrame?.origin ?? j.p;
  const u: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(
      input.up,
      AutoMovieEngineSolidVector.scale(
        n,
        AutoMovieEngineSolidVector.dot(input.up, n),
      ),
    ),
  );
  if (u === null) return fail("the up direction lies along the host's normal");
  const v: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(u, n);
  const lean: number = AutoMovieEngineSolidVector.dot(v, input.lateral);
  if (lean === 0)
    return fail(
      "the lateral direction lies square to the footprint's plane across",
    );
  // Up, lateral, down, medial as the chart's +u, +v, -u, -v.
  function chart(
    e: readonly [number, number, number, number],
  ): [number, number, number, number] {
    return lean > 0 ? [e[0], e[1], e[2], e[3]] : [e[0], e[3], e[2], e[1]];
  }
  const footprint: [number, number, number, number] = chart(input.footprint);
  if (
    input.amplitude <= 0 ||
    !input.footprint.every((e: number): boolean => e > 0)
  )
    return fail(
      `amplitude ${input.amplitude} mm, footprint [${input.footprint.join(", ")}] mm`,
    );
  for (let k: number = 0; k < input.profile.length; k++) {
    const p: IAutoMovieHumanMassPart.IInput["profile"][number] =
      input.profile[k]!;
    if (
      p.at <= 0 ||
      p.at >= 1 ||
      (k > 0 && p.at <= input.profile[k - 1]!.at) ||
      !p.shares.every((s: number): boolean => s > 0 && s <= 1)
    )
      return fail(
        `profile knot ${k} at share ${p.at} with shares [${p.shares.join(", ")}]`,
      );
  }

  // The host's drop under the footprint's plane over each footprint edge:
  // the tilt of the host's tangent plane against the footprint's (the host
  // at `e d + h n` with `(e d + h n) . N = 0`, so it lies `e (d . N) / (n . N)`
  // under the plane, `N` the host's normal, nothing where it rises above)
  // plus its circle of curvature in that edge's direction: the direction's
  // chart components (a, b) solve the first fundamental form
  // [[E, F], [F, G]] (a, b) = (d . S_u, d . S_v), and
  // kappa = N . S_dd / |S_d|^2 along it.
  const facing: number = AutoMovieEngineSolidVector.dot(n, normal);
  if (facing <= 0)
    return fail("the axis turns away from the host's outward side");
  const E: number = AutoMovieEngineSolidVector.dot(j.u, j.u);
  const F: number = AutoMovieEngineSolidVector.dot(j.u, j.v);
  const G: number = AutoMovieEngineSolidVector.dot(j.v, j.v);
  const det: number = E * G - F * F;
  if (det <= 0)
    return fail(
      `the host's first fundamental form is singular at [${input.centre.join(", ")}]`,
    );
  const sagitta: number = Math.max(
    ...[
      u,
      v,
      AutoMovieEngineSolidVector.scale(u, -1),
      AutoMovieEngineSolidVector.scale(v, -1),
    ].map((d: AutoMovieVector3Tuple, q: number): number => {
      const du: number = AutoMovieEngineSolidVector.dot(d, j.u);
      const dv: number = AutoMovieEngineSolidVector.dot(d, j.v);
      const a: number = (G * du - F * dv) / det;
      const b: number = (E * dv - F * du) / det;
      const along: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(j.u, a),
        AutoMovieEngineSolidVector.scale(j.v, b),
      );
      const second: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.add(
          AutoMovieEngineSolidVector.scale(j.uu, a * a),
          AutoMovieEngineSolidVector.scale(j.uv, 2 * a * b),
        ),
        AutoMovieEngineSolidVector.scale(j.vv, b * b),
      );
      const length2: number = AutoMovieEngineSolidVector.dot(along, along);
      const kappa: number =
        length2 > 0
          ? Math.abs(AutoMovieEngineSolidVector.dot(normal, second)) / length2
          : 0;
      const tilt: number = Math.max(
        0,
        (footprint[q]! * AutoMovieEngineSolidVector.dot(d, normal)) / facing,
      );
      if (kappa <= 0) return tilt;
      const R: number = 1 / kappa;
      const e: number = Math.min(footprint[q]!, R);
      return tilt + R - Math.sqrt(R * R - e * e);
    }),
  );
  const embed: number = sagitta + input.amplitude / 10;

  // The source below explicitly holds this internal footprint. Its named
  // external samples remain independent of the estimated embedding length.
  function edges(
    given: [number, number, number, number],
  ): [number, number, number, number] {
    const shares: [number, number, number, number] = chart(given);
    return [
      footprint[0] * shares[0],
      footprint[1] * shares[1],
      -footprint[2] * shares[2],
      -footprint[3] * shares[3],
    ];
  }
  const sites: IAutoMovieHumanSectionSite[] = [
    {
      site: "embedded",
      station: 0,
      edges: edges([1, 1, 1, 1]),
      fullness: { type: "shoulder", shoulder: input.shoulder },
    },
    {
      site: "footprint",
      station: embed,
      edges: edges([1, 1, 1, 1]),
      fullness: { type: "shoulder", shoulder: input.shoulder },
    },
    ...input.profile.map(
      (
        p: IAutoMovieHumanMassPart.IInput["profile"][number],
        k: number,
      ): IAutoMovieHumanSectionSite => ({
        site: `profile ${k}`,
        station: embed + p.at * input.amplitude,
        edges: edges(p.shares),
        fullness: { type: "shoulder", shoulder: input.shoulder },
      }),
    ),
  ];
  const top: number = embed + input.amplitude;
  const poleJets: NonNullable<IAutoMovieHumanSectionSource["poleJets"]> =
    radialJets(sites, top);
  const definition: IAutoMovieHumanSourceDefinition =
    humanSiteDefinitionOf({
      name: input.name,
      axis: {
        type: "straight",
        origin: humanConstructionViewPoint(
          AutoMovieEngineSolidVector.sub(
            origin,
            AutoMovieEngineSolidVector.scale(n, embed),
          ),
        ),
        u: humanConstructionViewDirection(u),
        v: humanConstructionViewDirection(v),
      },
      sites,
      pole: { end: "top", station: top },
      poleJets,
      ranges: footprint.map(
        (
          radius: number,
          quarter: number,
        ): IAutoMovieViewPart.IOutline["range"] =>
          quarter < 2
            ? { minimum: 0, maximum: radius }
            : { minimum: -radius, maximum: 0 },
      ) as IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline["range"]>,
      order: input.order,
      samples: input.samples,
      gap: input.gap,
    });
  try {
    const result: IAutoMovieHumanSourceDefinition =
      input.connection === undefined
        ? definition
        : humanMassSourceRebase(definition, input.connection);
    return result;
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

/**
 * Author C2 radial jets in the same top-root clock as the public source.
 * Embedded and wall knots have the held footprint's exact zero jets.
 * Elsewhere a knot's first derivative uses the smaller incident secant with
 * the same sign, or zero at a named extremum; second derivatives are
 * explicitly zero in this parameter. Each quintic's derivative Bernstein
 * controls have the secant's sign because both endpoint slopes are at most
 * that secant and their sum at most twice it. Thus an interval cannot add a
 * lobe beyond its named values. These are authored source conditions, not
 * replacements for unavailable parent derivatives or a pole-G2 claim.
 */
function radialJets(
  sites: IAutoMovieHumanSectionSite[],
  top: number,
): NonNullable<IAutoMovieHumanSectionSource["poleJets"]> {
  const parameters: number[] = [
    ...sites.map(
      (site: IAutoMovieHumanSectionSite): number =>
        -Math.sqrt(top - site.station),
    ),
    0,
  ];
  const span: number = -parameters[0]!;
  const jets: NonNullable<IAutoMovieHumanSectionSite["jets"]>[] =
    parameters.map(
      (): NonNullable<IAutoMovieHumanSectionSite["jets"]> => [
        { first: 0, second: 0 },
        { first: 0, second: 0 },
        { first: 0, second: 0 },
        { first: 0, second: 0 },
      ],
    );
  for (const quarter of [0, 1, 2, 3] as const) {
    const values: number[] = [
      ...sites.map(
        (site: IAutoMovieHumanSectionSite): number => site.edges[quarter],
      ),
      0,
    ];
    const secants: number[] = values
      .slice(1)
      .map(
        (value: number, index: number): number =>
          (value - values[index]!) /
          (parameters[index + 1]! - parameters[index]!),
      );
    for (let index: number = 2; index < parameters.length; index++) {
      const before: number = secants[index - 1]!;
      const after: number = secants[index] ?? before;
      const first: number =
        before * after > 0
          ? Math.sign(before) * Math.min(Math.abs(before), Math.abs(after))
          : 0;
      jets[index]![quarter] = { first: first * span, second: 0 };
    }
  }
  sites.forEach((site: IAutoMovieHumanSectionSite, index: number): void => {
    site.jets = jets[index]!;
  });
  return { top: jets.at(-1)! };
}
