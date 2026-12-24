import { findBestMove, type LevelConfig } from "./ai";

self.onmessage = (e: MessageEvent<{ id: number; fen: string; cfg: LevelConfig }>) => {
  const { id, fen, cfg } = e.data;
  self.postMessage({ id, move: findBestMove(fen, cfg) });
};
