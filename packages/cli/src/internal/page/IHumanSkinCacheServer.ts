import type { IncomingMessage, ServerResponse } from "node:http";

/** The middleware interface shared by Vite's development and preview servers. */
export interface IHumanSkinCacheServer {
  middlewares: {
    use(
      route: string,
      handle: (req: IncomingMessage, res: ServerResponse) => void,
    ): void;
  };
}
