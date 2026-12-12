/**
 * Draw calls a host keeps asked for beyond the one it writes.
 *
 * `renderDrawnVideo` asks this many frames ahead, and a capture run this many
 * cells. Two let the page place one call while it reads the previous one back,
 * and the host write a picture meanwhile; more would only hold more pictures
 * in memory.
 */
export const DRAWN_AHEAD: number = 2;
