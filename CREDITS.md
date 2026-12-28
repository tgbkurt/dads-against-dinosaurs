# Credits and licences

What in this repository comes from somewhere else, and under which terms.

## 3D models

| Files | Source | Licence |
|---|---|---|
| `public/assets/kaykit-city/` | [KayKit City Builder Bits 1.0](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) by Kay Lousberg | CC0 1.0 (`LICENSE.txt` in the folder) |
| `public/assets/dads/`, `public/assets/dinos/`, `public/assets/dad-models/` | Made for this game in Blender, with the help of AI tools | Part of this project |
| `public/models/` | Made for this game with `assets/blender/build_landmarks.py`; building outlines come from the map data below | Part of this project |

The Gastown test area's buildings, trees, steam clock and ground textures are generated in code.

Some models are stylised versions of real places in Vancouver. The game is not affiliated with or endorsed by the owners of those places.

## Interface

| Files | Source | Licence |
|---|---|---|
| `public/assets/ui/fonts/Anton-Regular.woff2` | [Anton](https://fonts.google.com/specimen/Anton) by the Anton Project Authors | SIL Open Font License 1.1 (`OFL-anton.txt` in the folder) |
| `public/assets/ui/fonts/BarlowCondensed-*.woff2` | [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) by the Barlow Project Authors | SIL Open Font License 1.1 (`OFL-barlowcondensed.txt` in the folder) |
| Icon shapes in `src/ui/hud/Icon.jsx` | [game-icons.net](https://game-icons.net) by Lorc and Delapouite, some adapted | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (also credited on the map screen, M) |
| `public/assets/ui/faces/` | Rendered from this game's own 3D models | Part of this project |

## Map data (Vancouver diorama)

`public/data/*.json` and `assets/blender/footprints-*.json` are made from these sources and are available under the Open Database License (ODbL) 1.0, whatever licence the rest of the project has:

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Buildings: © OpenStreetMap contributors, [Overture Maps Foundation](https://docs.overturemaps.org/attribution), ODbL 1.0. Includes Microsoft ML Buildings and City of Vancouver footprints.
- Street trees: [City of Vancouver Open Data](https://opendata.vancouver.ca). Contains information licensed under the Open Government Licence – Vancouver.

The levels of the game itself are laid out by hand and do not use this data.

## Libraries

Installed by npm, not copied into this repository.

| Library | Licence |
|---|---|
| three | MIT |
| react, react-dom | MIT |
| @react-three/fiber, @react-three/drei, @react-three/postprocessing | MIT |
| postprocessing | Zlib |
| @dimforge/rapier3d-compat | Apache-2.0 |
| three.quarks | MIT |
| tone | MIT |
| vite, @vitejs/plugin-react | MIT |
| playwright | Apache-2.0 |
