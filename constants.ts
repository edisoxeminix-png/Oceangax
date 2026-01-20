
import { MapConfig } from './types';

export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const PLAYER_SIZE = 60;
export const OXYGEN_DEPLETION_RATE = 0.15;
export const OXYGEN_REFILL_AMOUNT = 15;
export const TRASH_SPAWN_CHANCE = 0.02;
export const BUBBLE_SPAWN_CHANCE = 0.01;
export const INITIAL_OXYGEN = 100;

export const TRASH_VALUE = 10;

export const DEFAULT_MAPS: MapConfig[] = [
  {
    id: 'default-ocean',
    name: 'Océano Tropical',
    creator: 'Eco-System',
    bgColorTop: '#0ea5e9',
    bgColorBottom: '#0c4a6e',
    trashSpawnRate: 0.02,
    bubbleSpawnRate: 0.01,
    gameSpeed: 1,
    environmentType: 'tropical'
  },
  {
    id: 'arctic-waste',
    name: 'Glaciar Tóxico',
    creator: 'Eco-System',
    bgColorTop: '#f0f9ff',
    bgColorBottom: '#0ea5e9',
    trashSpawnRate: 0.04,
    bubbleSpawnRate: 0.005,
    gameSpeed: 0.8,
    environmentType: 'arctic'
  },
  {
    id: 'abyssal-trench',
    name: 'Fosa Abisal',
    creator: 'Eco-System',
    bgColorTop: '#1e1b4b',
    bgColorBottom: '#020617',
    trashSpawnRate: 0.03,
    bubbleSpawnRate: 0.02,
    gameSpeed: 1.5,
    environmentType: 'deep'
  }
];

export const SKINS = [
  { id: 'classic', name: 'Classic Yellow', url: 'https://cdn-icons-png.flaticon.com/512/1048/1048953.png', price: 0 },
  { id: 'pro', name: 'Ocean Blue', url: 'https://cdn-icons-png.flaticon.com/512/1048/1048949.png', price: 500 },
  { id: 'eco', name: 'Eco Green', url: 'https://cdn-icons-png.flaticon.com/512/1048/1048950.png', price: 1200 },
  { id: 'deep', name: 'Deep Purple', url: 'https://cdn-icons-png.flaticon.com/512/1048/1048960.png', price: 2500 }
];

export const UPGRADE_DATA = {
  speed: {
    levels: [5, 6, 7.5, 9, 11],
    prices: [0, 200, 500, 1000, 2000]
  },
  inventory: {
    levels: [5, 12, 25, 50, 100],
    prices: [0, 150, 400, 800, 1500]
  },
  oxygen: {
    levels: [1, 0.85, 0.7, 0.55, 0.4], // depletion multiplier
    prices: [0, 300, 700, 1200, 2500]
  }
};

export const TRASH_SPRITES = {
  BOTTLE: 'https://cdn-icons-png.flaticon.com/512/3050/3050113.png',
  BAG: 'https://cdn-icons-png.flaticon.com/512/2666/2666679.png',
  CAN: 'https://cdn-icons-png.flaticon.com/512/2913/2913501.png',
  NET: 'https://cdn-icons-png.flaticon.com/512/4232/4232252.png'
};

export const BUBBLE_SPRITE = 'https://cdn-icons-png.flaticon.com/512/2202/2202302.png';
