import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { HANDHELD_DEVICE_BANDS } from "../internal/handheld-electronics/HANDHELD_DEVICE_BANDS";
import { HANDHELD_DEVICE_KINDS } from "../internal/handheld-electronics/HANDHELD_DEVICE_KINDS";
import { HANDHELD_DEVICE_MODELS } from "../internal/handheld-electronics/HANDHELD_DEVICE_MODELS";
import { HANDHELD_DEVICE_UNITS } from "../internal/handheld-electronics/HANDHELD_DEVICE_UNITS";
import type { HandheldDeviceAffordance } from "../internal/handheld-electronics/HandheldDeviceAffordance";
import type { HandheldDeviceDimension } from "../internal/handheld-electronics/HandheldDeviceDimension";
import type { HandheldDeviceFigures } from "../internal/handheld-electronics/HandheldDeviceFigures";
import type { HandheldDeviceKind } from "../internal/handheld-electronics/HandheldDeviceKind";
import type { HandheldDeviceModel } from "../internal/handheld-electronics/HandheldDeviceModel";
import type { IHandheldDeviceParams } from "../internal/handheld-electronics/IHandheldDeviceParams";
import { createDeviceArchetype } from "../internal/seeded-parameters/createDeviceArchetype";
import { AutoMovieArchetypeCamera } from "./AutoMovieArchetypeCamera";
import { AutoMovieArchetypePhone } from "./AutoMovieArchetypePhone";
import { AutoMovieArchetypeRadio } from "./AutoMovieArchetypeRadio";
import { AutoMovieArchetypeRemote } from "./AutoMovieArchetypeRemote";
import { AutoMovieArchetypeTablet } from "./AutoMovieArchetypeTablet";

/** Replays saved handheld device recipes through their named producers. */
export namespace AutoMovieArchetypeDevice {
  /**
   * Build the saved phone, camera, remote, tablet or two-way radio.
   *
   * @param params Saved kind, optional scene ID and applicable fixed settings.
   *   Camera, tablet and radio use `model`. Saved phone and remote records
   *   ignore the field and use their bands.
   * @param seed Numeric seed for omitted dimensions or model. Without it, bands
   *   use midpoints and catalogues use their first entry.
   * @returns The admitted model or independent authored input findings.local contact frames.

   */
  export function create(
    params: AutoMovieArchetypeDevice.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDevice.Affordance,
    AutoMovieArchetypeDevice.Dimension
  > {
    return createDeviceArchetype(params, seed);
  }

  /**
   * The kinds, each built by its own producer: `phone`
   * (`AutoMovieArchetypePhone`), `camera`, a compact camera
   * (`AutoMovieArchetypeCamera`), `remote`, a remote control
   * (`AutoMovieArchetypeRemote`), `tablet` (`AutoMovieArchetypeTablet`) and
   * `walkieTalkie`, a two-way radio (`AutoMovieArchetypeRadio`).
   */
  export type Kind = HandheldDeviceKind;

  /** Saved device selectors in their catalogue order. */
  export const KINDS: readonly Kind[] = HANDHELD_DEVICE_KINDS;

  /**
   * The affordance ids across the kinds; each kind builds the subset its own
   * producer lists:
   *
   * - `grip`: the hand's power grip on the case's back, across its thickness;
   *   every kind.
   * - `pinch`: a lateral pinch across the case 2 cm above its bottom; a phone and
   *   a remote.
   * - `support`: the lower outer edge braced from below; a camera.
   * - `screen`: the display, on the front of a phone or tablet and on the back of
   *   a camera.
   * - `lens`: the lens on a camera's front or a phone's back.
   * - `button`: a remote's front button or a camera's shutter button.
   * - `speaker`: a walkie-talkie's front speaker grille.
   */
  export type Affordance = HandheldDeviceAffordance;

  /**
   * Case width, height and thickness in metres and body mass in kilograms.
   * Camera thickness excludes its forward lens projection.
   */
  export type Dimension = HandheldDeviceDimension;

  /** Units shared by the device bands and catalogue figures. */
  export const UNITS: typeof HANDHELD_DEVICE_UNITS = HANDHELD_DEVICE_UNITS;

  /**
   * Saved kind, optional ID and applicable fixed dimensions or catalogue model.
   * Saved phone and remote recipes ignore a recorded model field.
   */
  export type IParams = IHandheldDeviceParams;

  /** Dimensions of one catalogue entry, in metres and kilograms. */
  export type Figures = HandheldDeviceFigures;

  /**
   * Model labels for the compact cameras, tablet configurations and radio
   * battery configurations.
   */
  export type Model = HandheldDeviceModel;

  /**
   * Catalogue dimensions and mass by device kind and model. Each row keeps its
   * correlated figures.
   */
  export const MODELS: typeof HANDHELD_DEVICE_MODELS = HANDHELD_DEVICE_MODELS;

  /**
   * Applicable free dimensions by kind. Phone and remote use bands for their
   * entire size and mass.
   */
  export const BANDS: typeof HANDHELD_DEVICE_BANDS = HANDHELD_DEVICE_BANDS;

  /** Named device factories by saved selector. */
  export interface IProducers {
    /** Smartphone factory with optional fixed band dimensions. */
    phone: typeof AutoMovieArchetypePhone.create;

    /** Compact camera factory with a catalogue body choice. */
    camera: typeof AutoMovieArchetypeCamera.create;

    /** Remote-control factory with optional fixed band dimensions. */
    remote: typeof AutoMovieArchetypeRemote.create;

    /** Tablet factory for Wi-Fi and cellular configurations. */
    tablet: typeof AutoMovieArchetypeTablet.create;

    /** Radio factory with a catalogue battery and body configuration. */
    walkieTalkie: typeof AutoMovieArchetypeRadio.create;
  }

  /**
   * Public factories keyed by saved kind. Pass each selected factory its own
   * options.
   */
  export const PRODUCERS: Readonly<IProducers> = {
    phone: AutoMovieArchetypePhone.create,
    camera: AutoMovieArchetypeCamera.create,
    remote: AutoMovieArchetypeRemote.create,
    tablet: AutoMovieArchetypeTablet.create,
    walkieTalkie: AutoMovieArchetypeRadio.create,
  };
}
