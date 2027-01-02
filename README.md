# D.A.D – Dads Against Dinosaurs

A 3D auto-shooter that runs in the browser. Two dads take Vancouver back from the dinosaurs, one neighbourhood at a time.

Pick one dad and the other fights beside you. You walk with the keys and point the gun with the mouse, and your dad fires by himself at dinosaurs inside his range and cone. You also decide when he dashes out of trouble and when he uses his special move. On touch screens the aiming is automatic.

**Status:** early development. The game is playable, but the balance, models and maps are still changing.

## How it plays

The home page is where a game starts: choose one dad, two dads or two players, then your dad and a map, and press Play.

- **Pick a dad.** Alex fires wide, short blasts that suit a crowd. Murat fires narrow, long shots that go through a whole line of dinosaurs.
- **Play together.** A second player with a gamepad can take over the other dad, on the same screen.
- **Look after each other.** The other dad moves, shoots and picks his own upgrades. When one of you goes down, the other can help him up. The run ends when both are down.
- **Raise the flags.** Each flag is a stand of about 25 seconds in its ring, against three announced surges of dinosaurs from more sides at every later flag. A raised flag is a safe zone and lets you pick a reward. The last flag unlocks after the others and is taken from a boss.
- **Risk overtime.** After any flag but the last, you can trade your reward for one more surge and 15 seconds in the ring. Win and you get two rewards; let a dad go down or stay out of the ring too long and you get none.
- **Choose your target.** Shoot a bomber and it takes its pack with it, hit a caller hard enough to cut off its call, and punish a salesman who has just missed a charge.
- **Survive the way there.** Gangs wait in the streets, and a boss sleeps on the last flag. Charging enemies knock over dinosaurs in their way too.
- **Beat the bosses.** Each boss changes phase as its health drops. Big attacks are marked on the ground first and leave an opening afterwards. Some of the final boss's attacks need both dads to split up or stick together.
- **Use your special.** Alex's leaf blower pushes a whole pack away. Murat throws an ice cooler that chills everything around it.
- **Mix fire, ice and electricity.** Hit a chilled dinosaur with fire, for example, and it bursts into steam.
- **Level up.** Collect bottle caps and choose one of three cards. The cards wait until the fight is over, and each comes as Common, Rare or Epic. Upgrades are few but big, about eight to ten in a run, and each card shows what it changes. Some are weapons, such as BBQ Tongs, Backyard Grill or a Dad Joke so bad that dinosaurs freeze. At level 5 you pick a role, such as Grill Master or Ice Fisher.
- **Get out alive.** After the last flag, run back to the minivan to win the map.
- **Come back stronger.** Every run earns Dad Points for permanent upgrades in The Garage, and goals unlock new cards. Your progress is saved in your browser. The end screen shows how close you came, what hurt you most, and your time against your best.

Maps: Trout Lake, Kitsilano, Downtown, Chinatown, Gastown, Granville Island and Stanley Park.

**Survive the wave:** on the Art Gallery map, picked on the home page or the map screen, hold off ten waves of dinosaurs behind barricades. Repair them and pick your upgrades in the rest between waves.

### Controls

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD or the arrow keys | Drag anywhere |
| Dash | Space or Shift | On-screen button |
| Special move | E or Q | On-screen button |
| Aim | Point with the mouse; T switches to automatic aim | Automatic |
| Shoot | Automatic, at dinosaurs in range and inside the cone | Automatic |
| Choose a dad | Click, or press 1 or 2 | Tap |
| Start from the home page | Click Play, or press Enter | Tap Play |
| Choose a card | Click, or press 1, 2 or 3 | Tap |
| Open the map | M, or click the minimap | Tap the minimap |
| Settings | Esc | On-screen button |

### Gamepad

Made for Xbox-style controllers (the browser's standard gamepad layout). It has not been tried with a real controller yet.

| Action | Controller |
|---|---|
| Move | Left stick |
| Aim | Right stick (the gun fires by itself) |
| Dash | A, LB or LT |
| Special move | X, RB or RT |
| Settings / pause | Start |
| Map | View |
| Menus and cards | D-pad or left stick to choose, A to press, B to go back |
| Home page | LB and RB switch between flag maps and Survive the wave; Start plays |

### Two players on one screen

Player one can use the keyboard and mouse or a controller. Player two needs their own controller and holds Y for about a second to join, and again to leave. Player two takes over the dad the computer was playing and picks their own level-up cards. The camera looks between the two dads, so they cannot walk further apart than the screen holds.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173. If it runs slowly, open Settings (Esc) and pick a graphics level: Auto, High, Medium or Low. Auto starts at a level that suits your graphics chip and steps down if the game stays slow. Some parts of a new level apply after you reload the page.

To make a finished build and look at it:

```
npm run build
npm run preview
```

### Start it with a double-click (Windows)

`PLAY.bat` opens the last finished version of the game, without the dev server. The finished versions are not in this repository, so make one first:

```
npm install
npx playwright install chromium
npm run publish-game
```

`publish-game` builds the game, opens every map in a test browser and puts the result in the `play` folder. After that, double-click `PLAY.bat` and keep its window open while you play. Run `npm run publish-game` again whenever you change the code. `VANCOUVER.bat` opens the Vancouver diorama from the same version.

## Built with

- [three.js](https://threejs.org) and [React Three Fiber](https://github.com/pmndrs/react-three-fiber) for 3D, with [Drei](https://github.com/pmndrs/drei) and [postprocessing](https://github.com/pmndrs/postprocessing)
- [React](https://react.dev) for the menus and on-screen display
- [Rapier](https://rapier.rs) for physics
- [Vite](https://vite.dev) for the dev server and builds
- [Playwright](https://playwright.dev) for tests in a real browser
- [Blender](https://www.blender.org) for the models

The code, some of the models, the portraits, posters and minimaps, the music and some of the sounds were made with the help of AI tools.

## Where things are

| Folder | What is in it |
|---|---|
| `src/game/` | Rules: movement, physics, combat, the second dad, upgrades, progress between runs |
| `src/level/` | Maps; each file is the source for both the visuals and the collisions |
| `src/scene/`, `src/gfx/` | 3D scene, lighting and effects |
| `src/audio/` | Sound and music |
| `src/ui/` | Dad select screen, health, cards, The Garage, map screen, settings |
| `src/vancouver/` | A separate Vancouver diorama page (`/vancouver.html`), built from open map data |
| `scripts/` | Tests, balance bot and build tools |
| `public/assets/` | Models, ground textures, sounds, fonts, the flag, portraits, posters and minimaps |

## Tests

The browser tests need Chromium once: `npx playwright install chromium`.

| Command | What it checks |
|---|---|
| `npm run test:mvp` | Camera, movement, collisions, touch |
| `npm run test:maps` | Every flag can be reached and raised |
| `npm run test:combat` | Dinosaurs, waves, bosses, upgrades |
| `npm run test:aim` | Mouse aim and the firing cone (no browser) |
| `npm run test:ai` | How dinosaurs and the second dad decide (no browser) |
| `npm run test:partner` | The second dad |
| `npm run test:meta` | Dad Points, The Garage and goals |
| `npm run test:skills` | Dash, special moves, enemy types |
| `npm run test:stand` | The flag stands, surges and rewards (no browser) |
| `npm run test:overtime` | Overtime at the flags and what it pays (no browser) |
| `npm run test:waves` | The wave mode and its barricades (no browser) |
| `npm run test:choices` | Bombers, callers and salesmen as aiming choices (no browser) |
| `npm run test:cards` | Level-up cards and evolutions (no browser) |
| `node scripts/coop-test.mjs` | Gamepads and two players, with made-up pads (no browser) |
| `node scripts/pad-test.mjs` | The same in the running game, with made-up pads |
| `npm run test:bosses` | Boss phases and attacks (no browser) |
| `npm run test:gates` | Barricades and stashes (no browser) |
| `npm run test:world` | Hazards, side jobs, settings |
| `npm run test:audio` | Sound and music on every map |
| `npm run test:select` | Dad select screen |
| `npm run test:play` | A bot plays every map to the end in the browser |
| `npm run balance -- 10` | A bot plays every map with both dads (no browser) |

## Credits and licence

Third-party models, textures, sounds, fonts, icons, map data and libraries are listed with their licences in [CREDITS.md](CREDITS.md).

No licence has been chosen for the game itself yet, so all rights are reserved for now.
