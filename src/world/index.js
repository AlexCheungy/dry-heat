import { buildDesertLandmarks, buildGasStation } from './desert.js';
import { buildDustDevils, moveDustDevils } from './dustDevils.js';
import { buildGround } from './ground.js';
import { buildHighways } from './highways.js';
import { buildPlants } from './plants.js';
import { buildRoadsideSigns } from './signs.js';
import { scene } from './scene.js';
import { indexSolids } from './solids.js';
import { buildSky } from './sky.js';
import {
  buildBigWheel,
  buildBoulevard,
  buildHotels,
  buildPalmsAndLamps,
  buildPyramid,
} from './strip/boulevard.js';
import { buildCasinos } from './strip/casinos.js';
import { casinoRoutes } from './strip/tracks.js';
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
  const start = scene.children.length;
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
  buildPalmsAndLamps(casinoRoutes);
  buildBigWheel();

  indexSolids(scene.children.slice(start));
  buildDustDevils();
  moveDustDevils(0);
}
