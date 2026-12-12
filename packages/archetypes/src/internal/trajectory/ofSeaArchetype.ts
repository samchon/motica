import {
  AutoMovieEngineGravity,
  AutoMovieEngineRandom,
} from "@automovie/engine";
import type { IAutoMovieRandom } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { AutoMovieArchetypeSea } from "../../core/AutoMovieArchetypeSea";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";

/** A sea from its significant height, heading and seed. */
export function ofSeaArchetype(options: AutoMovieArchetypeSea.IOptions): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSea.ISea> {
  const height: number = options.height;
  if (height < 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "sea",
      axis: "height",
      value: height,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "m" },
      reason: `a significant wave height of ${height} m is no sea`,
      fix: "give the significant height in metres, 0 or more",
    });
  const random: IAutoMovieRandom = AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed(String(options.seed), "archetype", "sea"),
  );
  const heading: number =
    options.heading === undefined ? random.float(0) * 360 : options.heading;
  // Reduce whole turns before trigonometry so large headings retain angular periodicity.
  const bearing: number = heading % 360;
  const components: AutoMovieArchetypeSea.IComponent[] = [];
  if (height > 0) {
    const peak: number =
      (0.877 * AutoMovieEngineGravity.STANDARD * Math.sqrt(0.0246)) /
      (2 * Math.PI * 1.075 * Math.sqrt(height));
    const { minimum, maximum } = AutoMovieArchetypeSea.BAND;
    const width: number = (maximum - minimum) / AutoMovieArchetypeSea.COMPONENTS;
    const scale: number =
      (1.075 * 1.075) / (0.0246 * AutoMovieEngineGravity.STANDARD);

    // E(f) df becomes u19.5^4/g^2 times a dimensionless function of r=f/peak.
    // Taking its square root first leaves H as one final linear factor.
    for (let k: number = 0; k < AutoMovieArchetypeSea.COMPONENTS; k++) {
      const relative: number = minimum + (k + 0.5) * width;
      const frequency: number = peak * relative;
      const amplitude: number =
        height *
        (scale *
          Math.sqrt(
            ((2 * 0.0081 * width) / (0.877 ** 4 * relative ** 5)) *
              Math.exp(-0.74 / (0.877 * relative) ** 4),
          ));
      const wave: number =
        ((2 * Math.PI) / Math.sqrt(AutoMovieEngineGravity.STANDARD)) *
        frequency;
      components.push({
        frequency,
        wavenumber: wave * wave,
        amplitude,
        phase: random.float(k + 1) * 2 * Math.PI,
      });
    }
  }
  const crest: number = components.reduce(
    (sum: number, c: AutoMovieArchetypeSea.IComponent): number => sum + c.amplitude,
    0,
  );
  const steepest: number = components.reduce(
    (sum: number, c: AutoMovieArchetypeSea.IComponent): number => sum + c.amplitude * c.wavenumber,
    0,
  );
  if (
    Math.abs(crest) === Infinity ||
    Math.abs(steepest) === Infinity ||
    components.some(
      (c: AutoMovieArchetypeSea.IComponent): boolean =>
        c.frequency <= 0 || c.wavenumber <= 0 || c.amplitude <= 0,
    )
  )
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "sea",
      axis: "height",
      value: height,
      feasible: null,
      reason: `the spectrum at ${height} m has an unrepresentable component or summed bound`,
      fix: "choose a height whose frequencies, wavenumbers, amplitudes and summed bounds are representable",
    });

  const radians: number = bearing * AutoMovieArchetypeUnits.DEGREE;
  const headingX: number = Math.sin(radians);
  const headingZ: number = Math.cos(radians);
  const waves: readonly IWave[] = components.map(
    (component): IWave => ({
      ...component,
      angularRate: 2 * Math.PI * component.frequency,
      slopeAmplitude: component.amplitude * component.wavenumber,
    }),
  );
  function along(x: number, z: number): number {
    return x * headingX + z * headingZ;
  }
  const value: AutoMovieArchetypeSea.ISea = {
    heading,
    components,
    crest,
    steepest,
    elevation: (x: number, z: number, t: number): number => {
      const distance: number = along(x, z);
      return waves.reduce(
        (sum: number, c: IWave): number =>
          sum +
          c.amplitude *
            Math.cos(
              c.wavenumber * distance -
                c.angularRate * t +
                c.phase,
            ),
        0,
      );
    },
    slope: (x: number, z: number, t: number): IOfSlopeResult => {
      const distance: number = along(x, z);
      const rise: number = waves.reduce(
        (sum: number, c: IWave): number =>
          sum -
          c.slopeAmplitude *
            Math.sin(
              c.wavenumber * distance -
                c.angularRate * t +
                c.phase,
            ),
        0,
      );
      return { x: rise * headingX, z: rise * headingZ };
    },
  };
  return { success: true, value };
}

/** The surface's slope at a point, as `slope` returns it. */
interface IOfSlopeResult {
  /** The surface's rise per metre along `X`. */
  x: number;

  /** The surface's rise per metre along `Z`. */
  z: number;
}

interface IWave extends AutoMovieArchetypeSea.IComponent {
  angularRate: number;
  slopeAmplitude: number;
}
