import { IAutoMovieCamera, IAutoMovieShot } from "@automovie/interface";

/**
 * One camera that plays in the shot and declares a clearance envelope.
 */
export interface ITake {
  /**
   * The staged camera, with its envelope.
   */
  camera: IAutoMovieCamera;

  /**
   * Index of the camera in the staged scene, for violation paths.
   */
  index: number;

  /**
   * The take's camera clip, or null for a locked-off camera.
   */
  motion: IAutoMovieShot["cameraMotion"];

  /** Input path of the take's clip. */
  motionPath: string;
}
