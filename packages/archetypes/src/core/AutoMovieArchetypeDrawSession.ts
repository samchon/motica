import type { IArchetypeDrawState } from "../internal/seeded-parameters/IArchetypeDrawState";
import { createArchetypeDrawState } from "../internal/seeded-parameters/createArchetypeDrawState";
import { drawArchetypeDimensions } from "../internal/seeded-parameters/drawArchetypeDimensions";
import { recordDerivedArchetypeDimension } from "../internal/seeded-parameters/recordDerivedArchetypeDimension";
import { selectArchetypeCatalogueModel } from "../internal/seeded-parameters/selectArchetypeCatalogueModel";
import { snapshotArchetypeDrawProvenance } from "../internal/seeded-parameters/snapshotArchetypeDrawProvenance";
import type { AutoMovieArchetypeBandUnit } from "./AutoMovieArchetypeBandUnit";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IAutoMovieArchetypeBand } from "./IAutoMovieArchetypeBand";

/**
 * Collects a producer's band values, selected catalogue entries and derived
 * dimensions.
 *
 * The seed text and producer name identify each session stream. A dimension or
 * catalogue axis has its own stream, so drawing a different dimension does not
 * advance it. An unseeded session uses each band's midpoint and each
 * catalogue's first available entry.
 *
 * @template Dimension The producer's dimension names.
 */
export class AutoMovieArchetypeDrawSession<Dimension extends string> {
  /** Producer name used to key seeded draws and report structured refusals. */
  public readonly archetype: string;

  /** Seed and current dimension records owned by this session. */
  readonly #draw: IArchetypeDrawState<Dimension>;

  /**
   * Open a draw session with an empty value and provenance record.
   *
   * @param archetype Producer name for random streams and refusals.
   * @param units Unit of every available dimension, shared by bands and
   *   catalogue figures.
   * @param seed Numeric seed for independent draws. Pass `undefined` for band
   *   midpoints and the first catalogue entries.
   * @param fixed Optional finite author values in the producer's units. An
   *   absent or undefined value is drawn from the selected band.
   * @param errors An enclosing construction's error collection. A producer
   *   that supplies it must check the collection before using drawn values.
   */
  public constructor(
    archetype: string,
    units: Readonly<Record<Dimension, AutoMovieArchetypeDrawSession.Unit>>,
    seed: number | undefined,
    fixed: NoInfer<Partial<Record<Dimension, number | undefined>>> | undefined = undefined,
    errors?: IAutoMovieArchetypeError[],
  ) {
    this.archetype = archetype;
    this.#draw = createArchetypeDrawState(archetype, units, seed, fixed, errors);
  }

  /**
   * Snapshot of recorded scalar dimensions, in the units declared by the
   * producer.
   */
  public get values(): Readonly<Partial<Record<Dimension, number>>> {
    return { ...this.#draw.values };
  }

  /**
   * Snapshot of the admitted bands, selected models, figure sources and units
   * of recorded dimensions.
   */
  public get provenance(): AutoMovieArchetypeDrawSession.IProvenance<Dimension> {
    return snapshotArchetypeDrawProvenance(this.#draw);
  }

  /**
   * Resolve applicable fixed values and draw the remaining band values.
   *
   * A fixed value must lie inside its band. The seed fixes the draw for that
   * dimension. An unseeded draw uses the midpoint. Catalogue figures already
   * recorded in the session retain their provenance and take precedence in the
   * session's values.
   *
   * The result has a number for every dimension the band map declares, and an
   * optional one where the map's entry is optional. A union of variant maps
   * gives the union of their results, so narrowing the variant narrows the
   * dimensions it has.
   *
   * @param bands Applicable band per dimension for this variant.
   * @param family Optional variant band maps for recognizing fixed settings
   *   intended for another variant.
   * @returns The band values, keyed by dimensions with supplied bands.
   * @throws {IAutoMovieArchetypeError} If an author value is incompatible with
   *   its band or belongs only to a different variant.
   * @throws {Error} If a band's unit differs from the dimension declaration.
   */
  public dimensions<
    Bands extends Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>,
  >(
    bands: Bands,
    family?: Readonly<
      Record<string, Readonly<Partial<Record<string, IAutoMovieArchetypeBand>>>>
    >,
  ): AutoMovieArchetypeDrawSession.Dimensions<Bands>;

  /**
   * Read every dimension in a complete band map.
   *
   * @param bands Band for every dimension in the result.
   * @param family Optional bands by variant, used to detect fixed fields that
   *   belong only to a different variant.
   * @returns A value for each supplied band.
   */
  public dimensions<Drawn extends Dimension>(
    bands: Readonly<Record<Drawn, IAutoMovieArchetypeBand>>,
    family?: Readonly<
      Record<string, Readonly<Partial<Record<string, IAutoMovieArchetypeBand>>>>
    >,
  ): Record<Drawn, number>;

  /**
   * Read the supported dimensions in a partial band map.
   *
   * @param bands Bands to draw. Entries without a band are omitted.
   * @param family Optional bands by variant for validating fixed fields.
   * @returns Values keyed by the dimensions with supplied bands.
   */
  public dimensions<Drawn extends Dimension>(
    bands: Readonly<Partial<Record<Drawn, IAutoMovieArchetypeBand>>>,
    family?: Readonly<
      Record<string, Readonly<Partial<Record<string, IAutoMovieArchetypeBand>>>>
    >,
  ): Partial<Record<Drawn, number>>;

  public dimensions<Drawn extends Dimension>(
    bands: Readonly<Partial<Record<Drawn, IAutoMovieArchetypeBand>>>,
    family: Readonly<
      Record<string, Readonly<Partial<Record<string, IAutoMovieArchetypeBand>>>>
    > | undefined = undefined,
  ): Partial<Record<Drawn, number>> {
    return drawArchetypeDimensions(this.archetype, this.#draw, bands, family);
  }

  /**
   * Record a producer-computed value in its declared unit.
   *
   * A derived value replaces that dimension's recorded band or catalogue figure
   * source. The independent catalogue selection stays recorded.
   *
   * @param dimension Producer dimension receiving the result.
   * @param value Computed value in the dimension's unit.
   * @returns The recorded value.
   */
  public derive(dimension: Dimension, value: number): number {
    return recordDerivedArchetypeDimension(this.#draw, dimension, value);
  }
  /**
   * Select and record a whole catalogue entry on one axis.
   *
   * An explicit name selects that entry. An omitted name draws from the
   * remaining entries, using the first entry without a seed. A catalogue figure
   * takes precedence over the session's band value for its dimension.
   *
   * A complete catalogue of literal names always selects one entry, so its
   * result names that entry and types its figures by the entries' own shape. A
   * catalogue keyed by any string may be empty and keeps the optional result.
   *
   * @param axis Name of the selection, such as `model` or `size`.
   * @param value Explicit entry name, or `undefined` to select one.
   * @param models Available entries and their figures by dimension. For a
   *   dependent selection, supply only entries admitted by the earlier choice.
   * @returns The name and figures, or an undefined name and empty figures for
   *   an empty selection.
   * @throws {IAutoMovieArchetypeError} If an explicit name is unavailable or
   *   the author fixed a dimension owned by the selected entry.
   */
  public model<
    Name extends string,
    Figures extends Readonly<Partial<Record<Dimension, number>>>,
  >(
    axis: string,
    value: Name | undefined,
    models: Readonly<Record<Name, Figures>>,
  ): string extends Name
    ? AutoMovieArchetypeDrawSession.IModel<Name, Dimension>
    : AutoMovieArchetypeDrawSession.IModelEntry<Name, Figures>;

  public model<Name extends string>(
    axis: string,
    value: Name | undefined,
    models:
      | Readonly<
          Partial<Record<Name, Readonly<Partial<Record<Dimension, number>>>>>
        >
      | undefined,
  ): AutoMovieArchetypeDrawSession.IModel<Name, Dimension>;

  public model<Name extends string>(
    axis: string,
    value: Name | undefined,
    models:
      | Readonly<
          Partial<Record<Name, Readonly<Partial<Record<Dimension, number>>>>>
        >
      | undefined,
  ): AutoMovieArchetypeDrawSession.IModel<Name, Dimension> {
    return selectArchetypeCatalogueModel(
      this.archetype,
      this.#draw,
      axis,
      value,
      models,
    );
  }
}

/** Units, catalogue choices and provenance records from a draw session. */
export namespace AutoMovieArchetypeDrawSession {
  /**
   * Unit shared by an authored bound, a sampled value and its recorded
   * provenance.
   */
  export type Unit = AutoMovieArchetypeBandUnit;

  /**
   * Values drawn from a band map: a number for each dimension it bands, optional
   * where its entry is optional.
   *
   * It distributes over a union of variant maps, so each variant keeps its own
   * dimensions.
   */
  export type Dimensions<Bands> = { -readonly [Name in keyof Bands]: number };

  /** Associates recorded dimensions with their bands, catalogue axes and units. */
  export interface IProvenance<Dimension extends string> {
    /**
     * Admitted bands keyed by dimensions whose recorded values came from a
     * band.
     */
    bands: Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>;

    /**
     * Selected catalogue names keyed by selection axis, such as `{ size:
     * "175cm" }`.
     */
    models: Readonly<Record<string, string>>;

    /**
     * Catalogue axis that supplied each recorded figure, such as `{ length:
     * "size" }`.
     */
    figures: Readonly<Partial<Record<Dimension, string>>>;

    /**
     * Producer-declared unit for each recorded dimension, including derived
     * values.
     */
    units: Readonly<Partial<Record<Dimension, Unit>>>;
  }

  /** A selected catalogue name with its dimensions from one entry. */
  export interface IModel<Name extends string, Dimension extends string> {
    /** Selected catalogue name, or undefined when no model was available. */
    name: Name | undefined;

    /**
     * Numeric dimensions provided by the selected entry, in the producer's
     * units.
     */
    figures: Readonly<Partial<Record<Dimension, number>>>;
  }

  /** The selected entry of a complete catalogue: its name and its own figures. */
  export interface IModelEntry<Name extends string, Figures> {
    /** Selected catalogue name. */
    name: Name;

    /** The selected entry's figures, in the producer's units. */
    figures: Figures;
  }
}
