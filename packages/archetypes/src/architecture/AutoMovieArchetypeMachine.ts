import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { SERVICE_CABINET_BANDS } from "../internal/cabinet-and-appliance/SERVICE_CABINET_BANDS";
import { SERVICE_CABINET_MODELS } from "../internal/cabinet-and-appliance/SERVICE_CABINET_MODELS";
import { createMachineArchetype } from "../internal/mounted-fixtures/createMachineArchetype";
import { fixtureDrawMachine } from "../internal/mounted-fixtures/fixtureDrawMachine";
import { AutoMovieArchetypeAtm } from "./AutoMovieArchetypeAtm";
import { AutoMovieArchetypePayStation } from "./AutoMovieArchetypePayStation";
import { AutoMovieArchetypeVendingMachine } from "./AutoMovieArchetypeVendingMachine";

/** Constructs the machine archetype from its recipe. */
export namespace AutoMovieArchetypeMachine {
  /**
   * Read a saved machine recipe and call the corresponding fixed producer.
   *
   * @param params The saved kind and its recorded model, dimensions or
   *   identifier.
   * @param seed The seed used by the selected producer under the original draw
   *   key.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeMachine.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMachine.Affordance,
    AutoMovieArchetypeMachine.Dimension
  > {
    return createMachineArchetype(params, seed);
  }

  /**
   * The kinds of machine, each built by its own producer:
   *
   * - `vendingMachine`: a snack vending machine,
   *   `AutoMovieArchetypeVendingMachine`.
   * - `payStation`: a parking pay station, `AutoMovieArchetypePayStation`.
   * - `atm`: a cash machine, `AutoMovieArchetypeAtm`.
   */
  export type Kind = "vendingMachine" | "payStation" | "atm";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["vendingMachine", "payStation", "atm"];

  /**
   * The affordance ids:
   *
   * - `front`: the front face, `+Z`.
   * - `side`: the `+X` side face.
   * - `key5`, `cardReader`, `cash`, `receipt`, `screen`: an ATM's No. 5 key (a
   *   button), card reader, cash slot and receipt slot (sockets) and
   *   touchscreen (a surface), each at NCR's read place.
   */
  export type Affordance =
    | "front"
    | "side"
    | "key5"
    | "cardReader"
    | "cash"
    | "receipt"
    | "screen";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`, `height`, `depth`: the cabinet along `X`, `Y` and `Z`; a pay
   *   station's body, under its spacer and head; a vending machine's width is
   *   its model's.
   * - `mass`: the empty machine, kilograms.
   */
  export type Dimension = "width" | "height" | "depth" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: typeof fixtureDrawMachine = fixtureDrawMachine;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which machine. */
    kind: K;

    /**
     * A vending machine's model; drawn from the seed when absent. Other kinds
     * have none.
     */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `machine` when absent. */
    id?: string;
  }

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** Crane's Merchant 4 and Merchant 6, 895 and 1180 mm wide. */
    vendingMachine: "Merchant 4" | "Merchant 6";

    /** A pay station has no read model names. */
    payStation: never;

    /** An ATM has no read model names. */
    atm: never;
  }

  /**
   * The vending machines read: Crane's Merchant 4 and Merchant 6, 895 and 1180
   * mm wide.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models with the width each gives, metres, the default first: a
   * vending machine's Merchant 4 and Merchant 6; the other kinds have one read
   * model.
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<
        IKindModels[K],
        Readonly<Partial<Record<AutoMovieArchetypeMachine.Dimension, number>>>
      >
    >;
  }> = SERVICE_CABINET_MODELS;

  /** The band of each free dimension, by kind. */
  export const BANDS: typeof SERVICE_CABINET_BANDS = SERVICE_CABINET_BANDS;

  /** The fixed producer of each saved kind. */
  export const PRODUCERS = {
    vendingMachine: AutoMovieArchetypeVendingMachine.create,
    payStation: AutoMovieArchetypePayStation.create,
    atm: AutoMovieArchetypeAtm.create,
  } as const satisfies Readonly<
    Record<Kind, (...args: never[]) => AutoMovieArchetype.IAdmission<AutoMovieArchetype>>
  >;
}
