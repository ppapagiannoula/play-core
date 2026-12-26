import { EngineId } from '../core/models';
import { BreakoutGame } from './breakout';
import { GameLogic } from './engine';
import { MeteorGame } from './meteor';
import { PongGame } from './pong';
import { SnakeGame } from './snake';

const FACTORIES: Record<EngineId, () => GameLogic> = {
  snake: () => new SnakeGame(),
  pong: () => new PongGame(),
  breakout: () => new BreakoutGame(),
  meteor: () => new MeteorGame(),
};

export const createGame = (engine: EngineId): GameLogic => FACTORIES[engine]();
