import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";
import type { IPlanarSupportCoordinates } from "./IPlanarSupportCoordinates";

/** Bounds on relative terminal Z, final heading and final joint turn. */
export type PlanarSupportBox = IPlanarSupportCoordinates<AutoMovieEnginePlanarSupport.IBounds>;
