import type { IHumanSkinCacheServer } from "./IHumanSkinCacheServer";

/** Vite hooks used by the production's installed Vite. */
export interface IHumanSkinCachePlugin {
  name: string;
  configureServer(server: IHumanSkinCacheServer): void;
  configurePreviewServer(server: IHumanSkinCacheServer): void;
}
