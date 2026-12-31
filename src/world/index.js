import { buildDesertLandmarks, buildGasStation } from './desert.js';
import { buildDustDevils, moveDustDevils } from './dustDevils.js';
import { buildGround } from './ground.js';
import { buildHighways } from './highways.js';
import { buildPlants } from './plants.js';
import { buildRoadsideSigns } from './signs.js';
import { buildSky } from './sky.js';
import { buildBigWheel, buildBoulevard, buildHotels, buildPyramid } from './strip/boulevard.js';
import { buildCasinos } from './strip/casinos.js';
import { buildEiffelTower } from './strip/eiffelTower.js';
import { buildFountainLake } from './strip/fountainLake.js';
import { buildLedSphere } from './strip/ledSphere.js';
import { buildMall } from './strip/mall.js';
import { buildNeonRabbit } from './strip/neonRabbit.js';
import { buildObservationTower } from './strip/observationTower.js';

/** Order matters: signs avoid landmarks and highways, and plants avoid all three. */
export function buildWorld() {
  buildSky();
  buildGround();
  buildHighways();
  buildDesertLandmarks();
  buildRoadsideSigns();
  buildGasStation();
  buildPlants();

  buildBoulevard();
  buildPyramid();
  buildLedSphere();
  buildFountainLake();
  buildEiffelTower();
  buildMall();
  buildObservationTower();
  buildNeonRabbit();
  buildHotels();
  buildCasinos();
  buildBigWheel();

  buildDustDevils();
  moveDustDevils(0);
}
