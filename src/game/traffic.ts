/** Traffic decisions kept separate from rendering and game state for testability. */

import { CFG } from './config';
import { overlap } from './util';

const PLAYER_LOOKAHEAD_SEGMENTS = 20;
const TRAFFIC_WIDTH = 0.32;

/**
 * Steer away from the player when either vehicle is closing from behind.
 * `relativeZ` is the traffic car's signed shortest distance from the player.
 */
export function playerAvoidanceSteer(
  playerX: number,
  carOffset: number,
  relativeZ: number,
  playerSpeed: number,
  carSpeed: number,
): number {
  if (relativeZ === 0) return 0;

  const gap = Math.ceil(Math.abs(relativeZ) / CFG.segLen);
  if (gap < 1 || gap >= PLAYER_LOOKAHEAD_SEGMENTS) return 0;

  const closingSpeed = relativeZ > 0
    ? playerSpeed - carSpeed
    : carSpeed - playerSpeed;
  if (closingSpeed <= 0) return 0;
  if (!overlap(playerX, CFG.playerW * 2, carOffset, TRAFFIC_WIDTH, 1.2)) return 0;

  let direction: number;
  if (playerX > 0.5) direction = -1;
  else if (playerX < -0.5) direction = 1;
  else direction = carOffset > playerX ? 1 : -1;

  return (direction * closingSpeed) / (gap * CFG.maxSpeed);
}
