import type { IPoseFigure } from "./IPoseFigure";

/**
 * Read, for the bones asked, each figure an object draws: its joints' world
 * positions and its placement's handedness, as the last world-matrix update
 * left them.
 */
export type HumanoidJointSource = (bones: ReadonlySet<string>) => IPoseFigure[];
