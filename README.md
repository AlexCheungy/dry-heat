# Dry Heat

A free-roam driving game in three.js. You are a jackrabbit on a three-wheeler, with a desert full
of red rock, raised highways, a loop and the whole Las Vegas Strip to jump off.

**[Play it in your browser](https://alexcheungy.github.io/dry-heat/)**

![The jackrabbit driving up the Strip at sunset](docs/strip.jpg)

|                                                      |                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| ![A barrel roll high above the Strip](docs/roll.jpg) | ![The desert road, with a ramp and the loop](docs/desert.jpg) |

![Parked in front of the Lucky Lepus neon sign](docs/neon-rabbit.jpg)

## What there is to do

There is no clock and no goal. Some places to start:

- Jump the canyon, or climb the red rock and leap off the top.
- Drive the raised highways, on or off them wherever you like, and go round the Big Zero loop.
- Ride the observation tower's elevator, then drive off the edge.
- Climb the black pyramid, or launch off the Eiffel Tower ramp.
- Take a ramp over the lake to set off the fountains, and drive through the mall.
- Drive into a dust devil and let it throw you.
- Flip, spin and roll in the air. A clean landing counts, and the longest jump is remembered.

## Run it

There is no build step. The browser loads the files in `src/` directly, but it needs a web server
to do so: opening `index.html` from disk will not work.

```sh
git clone https://github.com/AlexCheungy/dry-heat.git
cd dry-heat
npm start        # serves http://localhost:8123 (needs Python)
```

Any other static file server works too.

## Controls

| Key                 | On the ground | In the air                       |
| ------------------- | ------------- | -------------------------------- |
| W / S, up / down    | Gas / brake   | Press W again to dive / backflip |
| A / D, left / right | Steer         | Spin and steer                   |
| Space               | Drift         | Hold with A or D to roll         |
| Shift               | Nitro         | Nitro, wherever the nose points  |

R returns to the road, P pauses, M mutes and U switches between mph and km/h.

Phones get buttons: Left, Right, Brake, Gas and Nitro, which also holds the gas. Turning while
braking drifts. In the air, tap Gas again to dive, or hold Brake to backflip.

## Develop

```sh
npm install      # test and lint tools only: the game itself has no installed dependencies
npm test         # builds the whole world in Node and drives it, no browser needed
npm run lint
npm run format
```

For each release, raise the version in both `package.json` and `index.html`, which shows it on the
start page. A test checks that they match.

## How it fits together

| Path              | Job                                                                 |
| ----------------- | ------------------------------------------------------------------- |
| `src/main.js`     | Starts the game and runs the frame loop                             |
| `src/controls.js` | What the player is asking for, whichever key or button asked        |
| `src/car/`        | The car: state, physics, tricks, model and dust                     |
| `src/world/`      | Terrain, highways, landmarks and sky. `strip/` holds the Vegas part |
| `src/ui/`         | Camera, on-screen text, minimap, keys and touch, sound              |

- **Units** are metres, seconds and radians. +z is north, towards the Strip.
- **Physics** runs in fixed steps of 1/120 s and never touches the page. It reports what happened
  through `carEvents` in `src/car/car.js`, and `main.js` connects those to sound and text.
- **Collisions** use the simple shapes in `src/world/colliders.js`, not the drawn meshes. Anything
  new that should be solid has to register there. `addBuilding` and `addRamp` do both.
- **The map is random but repeatable.** Everything draws from one seeded generator, in the order
  set by `src/world/index.js`. Changing that order moves the plants and rocks.
- **Adding a building or ramp?** The tests fail if a ramp throws the car into a building.

## Visitor counts

The live page uses [GoatCounter](https://www.goatcounter.com) to count visits and presses of the
Drive button. It sets no cookies. To count your own copy, change the address in `index.html`, or
delete that script to count nothing.

## Credits

- [three.js](https://threejs.org) r128, loaded from cdnjs.
- The Las Vegas welcome sign is Betty Willis's 1959 design, which she left in the public domain.
- The neon rabbit and the painted boulder arches are original designs for this game.

## License

[MIT](LICENSE)
