// Ready-made models (public/assets/dad-models/).
// Sizes are [minX, maxX, minZ, maxZ] in model units; colliders are built from them.
// -Z is north; models face +Z.
export const PROPS = {
  communityCentre: { file: 'DAD_ENV_TroutLake_CommunityCenter', box: [-3.76, 3.77, -2.59, 2.62] },
  dock: { file: 'DAD_ENV_TroutLake_LakesideDock', box: [-1.09, 1.08, -2.27, 2.28] },
  parkSign: { file: 'DAD_ENV_TroutLake_ParkSign', box: [-1.53, 1.53, -0.51, 0.58] },
  picnic: { file: 'DAD_ENV_TroutLake_PicnicTable', box: [-1, 1, -0.79, 0.8] },
  playground: { file: 'DAD_ENV_TroutLake_Playground', box: [-2.5, 2.3, -1.5, 1.99] },
  deck: { file: 'DAD_ENV_Kitsilano_BackyardDeck', box: [-2.2, 2.2, -2.2, 2.2] },
  kiddiePool: { file: 'DAD_ENV_Kitsilano_KiddiePool', box: [-1.13, 1.19, -1.13, 1.23] },
  patio: { file: 'DAD_ENV_Kitsilano_PatioFurniture', box: [-1.28, 1.28, -1.28, 1.28] },
  volleyNet: { file: 'DAD_ENV_Kitsilano_VolleyballNet', box: [-2.07, 2.06, -0.15, 0.15] },
  bikeStand: { file: 'DAD_ENV_StanleyPark_BikeRentalStand', box: [-2.53, 2.23, -1.87, 1.34] },
  cedars: { file: 'DAD_ENV_StanleyPark_CedarTrees', box: [-1.7, 1.7, -1.4, 1.1] }, // trunks only; branches stick out
  railing: { file: 'DAD_ENV_StanleyPark_SeawallRailing', box: [0, 4.17, -2.14, 0.47] },
  bbq: { file: 'DAD_PRP_BBQGrill', box: [-0.35, 0.39, -0.35, 0.4] },
  gnome: { file: 'DAD_PRP_GardenGnome', box: [-0.22, 0.19, -0.15, 0.17] },
  mailbox: { file: 'DAD_PRP_Mailbox_Classic', box: [-0.14, 0.16, -0.25, 0.32] },
  fence: { file: 'DAD_PRP_PicketFence_Intact', box: [0, 2, -0.09, 0.02] },
  fenceBroken: { file: 'DAD_PRP_PicketFence_Broken', box: [0, 2, -0.4, 0.54] },
  flamingo: { file: 'DAD_PRP_PlasticFlamingo', box: [-0.15, 0.15, -0.25, 0.31] },
  mower: { file: 'DAD_PRP_PushLawnmower', box: [-0.34, 0.34, -0.74, 0.46] },
  recycling: { file: 'DAD_PRP_RecyclingBin', box: [-0.34, 0.34, -0.39, 0.35] },
  bicycle: { file: 'DAD_PRP_RetroBicycle', box: [-0.28, 0.27, -0.96, 0.95] },
  ladder: { file: 'DAD_PRP_Stepladder_Wooden', box: [-0.28, 0.28, -0.38, 0.38] },
  minivan: { file: 'DAD_VEH_FamilyMinivan', box: [-1.07, 1.07, -2.46, 2.46] },
  busStop: { file: 'DAD_ENV_Downtown_BusStopShelter', box: [-1.73, 2.38, -0.64, 0.83] },
  skytrain: { file: 'DAD_ENV_Downtown_SkyTrainPillar', box: [-0.6, 0.6, -0.7, 0.7] }, // pillar only; the track is overhead
  skyscraper: { file: 'DAD_ENV_Downtown_SkyscraperBlock', box: [-3.85, 3.85, -3.85, 5.16] },
  excavator: { file: 'DAD_ENV_Gastown_MiniExcavator', box: [-0.74, 0.74, -1.02, 2.28] },
  barrier: { file: 'DAD_ENV_Gastown_RoadworkBarrier', box: [0, 2, -0.31, 0.78] },
  steamClock: { file: 'DAD_ENV_Gastown_SteamClock', box: [-0.7, 0.7, -0.7, 0.7] },
  streetlamp: { file: 'DAD_ENV_Gastown_Streetlamp', box: [-0.93, 0.93, -0.28, 0.28] },
  wakeTower: { file: 'DAD_ENV_WakeUpTower_Intact', box: [-1.46, 1.46, -1.46, 1.46] },
  cone: { file: 'DAD_PRP_TrafficCone', box: [-0.2, 0.2, -0.2, 0.2] },
  bcPlace: { file: 'DAD_ENV_Landmark_BCPlaceStadium', box: [-7.04, 7.04, -6.42, 6.42] },
  canadaPlace: { file: 'DAD_ENV_Landmark_CanadaPlace', box: [-4.22, 2.83, -7.5, 8.1] },
  harbourCentre: { file: 'DAD_ENV_Landmark_HarbourCentre', box: [-2.9, 3.07, -2.9, 3.07] },
  maritimeMuseum: { file: 'DAD_ENV_Landmark_MaritimeMuseum', box: [-4.34, 4.28, -3.89, 4.81] },
  troutLakeCentre: { file: 'DAD_ENV_Landmark_TroutLakeCentre', box: [-4.5, 4.96, -4.08, 5.63] },
  scienceWorld: { file: 'DAD_ENV_Landmark_ScienceWorld', box: [-5.85, 5.85, -6.3, 6.58] },
  house1: { file: 'DAD_ENV_House01_VancouverCraftsman', box: [-3.38, 3.46, -3.67, 5.53] },
  house2: { file: 'DAD_ENV_House02_VancouverSpecial', box: [-3.58, 3.57, -3.68, 6.73] },
  shop1: { file: 'DAD_ENV_Shop01_CornerCafeBakery', box: [-2.15, 2.77, -2.15, 2.77] },
  shop2: { file: 'DAD_ENV_Shop02_80sVideoRecordStore', box: [-2.15, 2.15, -2.15, 2.3] },
  shop3: { file: 'DAD_ENV_Shop03_NeighborhoodGrocerDeli', box: [-2.15, 2.47, -2.15, 2.85] },
  glassTower1: { file: 'DAD_ENV_Downtown_GlassTower01_SlimCondo', box: [-2.88, 2.87, -2.67, 3.35] },
  glassTower2: { file: 'DAD_ENV_Downtown_GlassTower02_CurvedOffice', box: [-2.8, 2.8, -2.6, 2.6] },
  glassTower3: { file: 'DAD_ENV_Downtown_GlassTower03_SteppedSkyscraper', box: [-3.27, 3.27, -3, 3.49] },
  midRise: { file: 'DAD_ENV_Downtown_MidRiseApartment', box: [-3.26, 3.78, -2.76, 3.46] },
  marketStalls: { file: 'DAD_ENV_Landmark_FarmersMarketStalls', box: [-3.43, 4.28, -3.42, 3] },
  marketStall: { file: 'DAD_PRP_FarmersMarketStall_Single', box: [-1.25, 1.49, -1.25, 1.25] },
  poolPavilion: { file: 'DAD_ENV_Landmark_KitsilanoPoolPavilion', box: [-5.85, 5.86, -3.88, 5] },
  artGallery: { file: 'DAD_ENV_Landmark_VancouverArtGallery', box: [-7.7, 7.7, -4.7, 6.3] },
  skytrainCar: { file: 'DAD_VEH_VancouverSkyTrainCar', box: [-1.36, 1.37, -6.53, 6.53] },
  // extra environment models
  skytrainStation: { file: 'DAD_ENV_SkyTrainStation', box: [-13.06, 13.06, -5.5, 9.6] },
  poolBasin: { file: 'DAD_ENV_KitsPool_Basin', box: [-9.1, 9.1, -5.8, 5.8] },
  lifeguard: { file: 'DAD_ENV_Coastal_LifeguardTower', box: [-1.41, 1.46, -1.39, 1.88] },
  driftwood: { file: 'DAD_ENV_Coastal_DriftwoodLogs', box: [-2.14, 2.12, -1.18, 1.22] },
  rowboat: { file: 'DAD_ENV_Coastal_SmallBoat', box: [-1.19, 1.04, -1.9, 1.95] },
  sailboat: { file: 'DAD_ENV_Beach_SmallSailboat', box: [-0.7, 0.7, -1.98, 2.15] },
  streetTree: { file: 'DAD_ENV_StreetTree_Leafy', box: [-2.22, 2.22, -1.98, 2.11] },
  bush: { file: 'DAD_ENV_Bush_Round', box: [-0.83, 0.86, -0.68, 0.62] },
  sedan: { file: 'DAD_VEH_ParkedCar01_BoxySedan', box: [-0.86, 0.86, -2.2, 2.2] },
  hatchback: { file: 'DAD_VEH_ParkedCar02_CompactHatchback', box: [-0.82, 0.82, -1.9, 1.9] },
  wagon: { file: 'DAD_VEH_ParkedCar03_StationWagon', box: [-0.89, 0.89, -2.4, 2.4] },
  // street and work lamps
  lampStreet: { file: 'DAD_ENV_Lamp_Street', box: [-0.22, 2.01, -0.28, 0.28] },
  lampBroken: { file: 'DAD_ENV_Lamp_Street_Broken', box: [-0.56, 2.89, -0.56, 0.56] },
  lampPark: { file: 'DAD_ENV_Lamp_Park', box: [-0.25, 0.25, -0.25, 0.25] },
  lampGastown: { file: 'DAD_ENV_Lamp_Gastown', box: [-0.73, 0.73, -0.74, 0.74] },
  lampMarket: { file: 'DAD_ENV_Lamp_MarketString', box: [-2.82, 2.82, -0.34, 0.34] },
  floodlight: { file: 'DAD_ENV_Lamp_WorkFloodlight', box: [-0.56, 0.8, -0.35, 0.62] },
  // Chinatown
  gate: { file: 'DAD_ENV_CT_MillenniumGate', box: [-9.57, 9.57, -1.77, 1.77] },
  gardenArena: { file: 'DAD_ENV_CT_Garden_Arena', box: [-16.62, 16.62, -16.61, 17.7] },
  memorial: { file: 'DAD_ENV_CT_Memorial', box: [-4.96, 4.96, -4.96, 4.96] },
  samKee: { file: 'DAD_ENV_CT_SamKee', box: [-5.62, 5.62, -0.95, 1.5] },
  balconyA: { file: 'DAD_ENV_CT_BalconyBuilding_A', box: [-3.08, 3.08, -4, 4.95] },
  balconyB: { file: 'DAD_ENV_CT_BalconyBuilding_B', box: [-3.08, 3.08, -4, 4.94] },
  balconyC: { file: 'DAD_ENV_CT_BalconyBuilding_C', box: [-3.08, 3.08, -4, 4.95] },
  shopProduce: { file: 'DAD_ENV_CT_Shop_Produce', box: [-3.35, 3.65, -2.6, 2.75] },
  shopBBQ: { file: 'DAD_ENV_CT_Shop_BBQ', box: [-3.15, 3.15, -2.6, 2.12] },
  shopRestaurant: { file: 'DAD_ENV_CT_Shop_Restaurant', box: [-3.42, 3.42, -2.6, 2.32] },
  lampDragon: { file: 'DAD_ENV_CT_Lamp_Dragon', box: [-1.07, 1.07, -0.47, 0.67] },
  lanternString: { file: 'DAD_ENV_CT_Lantern_String', box: [-5.04, 5.04, -0.34, 0.34] },
  neonDragon: { file: 'DAD_ENV_CT_Neon_Dragon', box: [0, 1.61, -0.15, 0.15] },
  neonNoodle: { file: 'DAD_ENV_CT_Neon_Noodle', box: [0, 1.33, -0.14, 0.14] },
  neonHerbal: { file: 'DAD_ENV_CT_Neon_Herbal', box: [0, 1.28, -0.14, 0.14] },
  neonArcade: { file: 'DAD_ENV_CT_Neon_Arcade', box: [0, 1.36, -0.14, 0.14] },
  crates: { file: 'DAD_ENV_Prop_CratesHandCart', box: [-1.14, 1.29, -0.74, 0.54] },
  foodCart: { file: 'DAD_ENV_Prop_FoodCart', box: [-1.24, 1.48, -0.7, 0.8] },
  lionL: { file: 'DAD_ENV_Prop_StoneLion_L', box: [-0.46, 0.46, -0.63, 0.55] },
  lionR: { file: 'DAD_ENV_Prop_StoneLion_R', box: [-0.46, 0.46, -0.63, 0.55] },
  bambooRock: { file: 'DAD_ENV_Prop_BambooRock', box: [-1.64, 1.51, -0.98, 0.8] },
  fireEscape: { file: 'DAD_ENV_Prop_FireEscape', box: [-1.74, 1.74, -0.02, 1.16] },
  utilityPole: { file: 'DAD_ENV_Prop_UtilityPole', box: [-1.2, 1.2, -1.8, 1.8] },
  broadleaf: { file: 'DAD_ENV_Foliage_BroadleafStreetTree', box: [-1.75, 1.74, -1.6, 1.5] },
  bushSet: { file: 'DAD_ENV_Foliage_BushShrubSet', box: [-1.53, 1.43, -0.99, 0.9] },
  pine: { file: 'DAD_ENV_Foliage_PacificPineTree', box: [-1.62, 1.58, -1.5, 1.66] },
  // detail models that replace the plain boxes, kerbs, road marks and trees
  dtlWallAlleyBrickA: { file: 'DAD_ENV_DTL_Wall_AlleyBrick_A', box: [-3.1, 3.1, -0.36, 0.42] },
  dtlWallAlleyBrickB: { file: 'DAD_ENV_DTL_Wall_AlleyBrick_B', box: [-3.1, 3.1, -0.36, 0.38] },
  dtlWallAlleyBrickC: { file: 'DAD_ENV_DTL_Wall_AlleyBrick_C', box: [-3.1, 3.1, -0.36, 0.35] },
  dtlWallYardStone5m: { file: 'DAD_ENV_DTL_Wall_YardStone_5m', box: [-2.5, 2.5, -0.75, 0.75] },
  dtlWallYardStone5m5: { file: 'DAD_ENV_DTL_Wall_YardStone_5m5', box: [-2.75, 2.75, -0.75, 0.75] },
  dtlRinkBoardsA: { file: 'DAD_ENV_DTL_Rink_Boards_A', box: [-2, 2, -0.2, 0.12] },
  dtlRinkBoardsB: { file: 'DAD_ENV_DTL_Rink_Boards_B', box: [-2, 2, -0.2, 0.12] },
  dtlRinkIceMarkings: { file: 'DAD_ENV_DTL_Rink_IceMarkings', box: [-9.45, 9.1, -7.9, 7.9] },
  dtlPlanterRobson: { file: 'DAD_ENV_DTL_Planter_Robson', box: [-2.5, 2.5, -1.5, 1.5] },
  dtlKioskBeach: { file: 'DAD_ENV_DTL_Kiosk_Beach', box: [-3.5, 4.17, -2.5, 3.17] },
  dtlGranvilleW1Hotel: { file: 'DAD_ENV_DTL_Granville_W1_Hotel', box: [-7.03, 8.27, -10.03, 10.73] },
  dtlGranvilleW2Theatre: { file: 'DAD_ENV_DTL_Granville_W2_Theatre', box: [-7.03, 8.52, -13.53, 14.23] },
  dtlGranvilleW3Arcade: { file: 'DAD_ENV_DTL_Granville_W3_Arcade', box: [-7.03, 7.73, -9.53, 10.23] },
  dtlGranvilleE1Records: { file: 'DAD_ENV_DTL_Granville_E1_Records', box: [-5.53, 6.23, -10.03, 10.73] },
  dtlGranvilleE2Office: { file: 'DAD_ENV_DTL_Granville_E2_Office', box: [-5.53, 6.23, -13.53, 14.23] },
  dtlGranvilleE3Bar: { file: 'DAD_ENV_DTL_Granville_E3_Bar', box: [-5.53, 6.77, -9.53, 10.23] },
  dtlKerbsChinatown: { file: 'DAD_ENV_DTL_Kerbs_Chinatown', box: [-70, 70, -70, 70] },
  dtlRoadMarksChinatown: { file: 'DAD_ENV_DTL_RoadMarks_Chinatown', box: [-70, 70, -70, 70] },
  dtlKerbsDowntown: { file: 'DAD_ENV_DTL_Kerbs_Downtown', box: [-70, 70, -70, 70] },
  dtlRoadMarksDowntown: { file: 'DAD_ENV_DTL_RoadMarks_Downtown', box: [-70, 70, -70, 70] },
  dtlKerbsTroutLake: { file: 'DAD_ENV_DTL_Kerbs_TroutLake', box: [-70, 70, -70, 70] },
  dtlRoadMarksTroutLake: { file: 'DAD_ENV_DTL_RoadMarks_TroutLake', box: [-70, 70, -70, 70] },
  dtlTreesTroutLake: { file: 'DAD_ENV_DTL_Trees_TroutLake', box: [-70, 70, -70, 70] },
  dtlTreesKitsilano: { file: 'DAD_ENV_DTL_Trees_Kitsilano', box: [-70, 70, -70, 70] },
  dtlTreeParkA: { file: 'DAD_ENV_DTL_Tree_Park_A', box: [-1.6, 1.6, -1.6, 1.6] },
  dtlTreeParkB: { file: 'DAD_ENV_DTL_Tree_Park_B', box: [-1.6, 1.6, -1.6, 1.6] },
  dtlTreeParkC: { file: 'DAD_ENV_DTL_Tree_Park_C', box: [-1.6, 1.6, -1.6, 1.6] },
  // bare 6 m pole before the capture (only a weathered version exists)
  flagPole: { file: 'DAD_ENV_GRM_FlagPole_Bare', box: [-0.3, 0.3, -0.3, 0.3] },
  // pieces for the edges of the maps (only weathered versions exist)
  dtlBorderBarricade: { file: 'DAD_ENV_GRM_DTL_Border_Barricade', box: [-1.53, 1.53, -0.36, 0.36] },
  dtlBorderHedge: { file: 'DAD_ENV_GRM_DTL_Border_Hedge', box: [-1.56, 1.57, -0.47, 0.47] },
  dtlBorderSandbags: { file: 'DAD_ENV_GRM_DTL_Border_Sandbags', box: [-1.51, 1.51, -0.42, 0.41] },
  dtlBorderBus: { file: 'DAD_ENV_GRM_DTL_Border_CrashedBus', box: [-4.13, 4.57, -1.69, 1.62] },
  flag: { file: 'DAD_PRP_TerritoryFlag_Planted', box: [-0.28, 1.16, -0.28, 0.28] },
};

// Landmarks of Gastown, Granville Island and Stanley Park (hand-made models; no weathered copies).
const LANDMARKS = {
  giShed: ['GI_MarketShed', [-9, 9, -5.03, 5.03]],
  gtStation: ['GT_WaterfrontStation', [-15, 15, -4.5, 4.5]],
  spLighthouse: ['SP_Lighthouse', [-1.75, 1.75, -1.75, 1.75]],
  spBowl: ['SP_MalkinBowl', [-5.5, 5.5, -3, 3]],
  giSilo: ['GI_Silo', [-3, 3, -3, 3]],
  giBridge: ['GI_BridgeSpan', [-10, 10, -4, 4]],
  gtWoodward: ['GT_WoodwardsW', [-9, 9, -7, 7]],
  spHollow: ['SP_HollowTree', [-3, 3, -3, 3]],
};
for (const [name, [file, box]] of Object.entries(LANDMARKS)) PROPS[name] = { file: `DAD_ENV_${file}`, box };
// The W on Woodward's roof is turned to the camera: flat on the building it does not read as a letter.
PROPS.gtWoodward.face = 'Glow';
// the market shed in other colours: `paint` recolours its walls (the material named Paint)
for (const [name, paint] of [['giShedGreen', '#4f7d5a'], ['giShedBlue', '#3f6f8f'], ['giShedRed', '#a8432f']]) PROPS[name] = { ...PROPS.giShed, paint };

// Art Gallery wave mode: sizes in metres (no weathered copies)
const GALLERY = {
  agBarricadeWhole: ['Barricade_Whole', [-1.5, 1.5, -0.5, 0.5]], agBarricadeDamaged: ['Barricade_Damaged', [-1.5, 1.5, -0.5, 0.5]],
  agBarricadeWrecked: ['Barricade_Wrecked', [-1.5, 1.5, -0.5, 0.5]], agFoodTruck: ['FoodTruck', [-2.5, 2.5, -1.2, 1.2]],
  agLawnChair: ['LawnChair', [-2, 2, -2, 2]], agBanner: ['Banner', [-0.7, 0.7, -0.3, 0.3]],
};
for (const [name, [file, box]] of Object.entries(GALLERY)) PROPS[name] = { file: `DAD_ENV_AG_${file}`, box };

// Dark, weathered copies of the models (DAD_ENV_GRM_*, same footprint and origin). Set GRIME to false to
// go back to the clean ones; KEEP lists single models that stay clean.
const GRIME = true;
// no weathered copy exists for the lamps and the flag
const KEEP = ['lampStreet', 'lampBroken', 'lampPark', 'lampGastown', 'lampMarket', 'floodlight', 'lampDragon', 'flag', ...Object.keys(LANDMARKS), ...Object.keys(GALLERY), 'giShedGreen', 'giShedBlue', 'giShedRed'];
if (GRIME) {
  for (const [name, prop] of Object.entries(PROPS)) {
    if (KEEP.includes(name)) continue;
    prop.file = prop.file.replace(/^DAD_(ENV_DTL|PRP|VEH|ENV)_/, (_, kind) => `DAD_ENV_GRM_${kind === 'ENV' ? '' : `${kind.replace('ENV_', '')}_`}`);
  }
}

// redone versions of the pieces that looked crude from the game camera
const REDONE = {
  dtlBorderBarricade: 'DAD_ENV_GRM_DTL_Border_Barricade',
  dtlBorderHedge: 'DAD_ENV_GRM_DTL_Border_Hedge',
  dtlBorderSandbags: 'DAD_ENV_GRM_DTL_Border_Sandbags',
  dtlBorderBus: 'DAD_ENV_GRM_DTL_Border_CrashedBus',
  flagPole: 'DAD_ENV_GRM_FlagPole_Bare', streetTree: 'DAD_ENV_GRM_StreetTree_Leafy_v2',
  bushSet: 'DAD_ENV_GRM_Foliage_BushShrubSet_v2',
  broadleaf: 'DAD_ENV_GRM_Foliage_BroadleafStreetTree_v2',
  dtlTreeParkA: 'DAD_ENV_GRM_DTL_Tree_Park_A_v2',
  dtlTreeParkB: 'DAD_ENV_GRM_DTL_Tree_Park_B_v2',
  dtlTreeParkC: 'DAD_ENV_GRM_DTL_Tree_Park_C_v2',
  dtlTreesKitsilano: 'DAD_ENV_GRM_DTL_Trees_Kitsilano_v2',
  dtlTreesTroutLake: 'DAD_ENV_GRM_DTL_Trees_TroutLake_v2',
  house1: 'DAD_ENV_GRM_House01_VancouverCraftsman_v2',
  house2: 'DAD_ENV_GRM_House02_VancouverSpecial_v2',
  flag: 'DAD_ENV_GRM_PRP_TerritoryFlag_Planted_v2',
  shop2: 'DAD_ENV_GRM_Shop02_80sVideoRecordStore_v2', // new model; the old file stays beside it
};
if (GRIME) for (const [name, file] of Object.entries(REDONE)) PROPS[name].file = file;

export const propUrl = (file) => `/assets/dad-models/${file}.glb`;
