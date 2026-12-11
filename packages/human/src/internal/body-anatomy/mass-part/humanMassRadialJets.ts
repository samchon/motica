import type {
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSource,
} from "@automovie/interface";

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
export function humanMassRadialJets(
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
