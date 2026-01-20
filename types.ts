
export interface Position {
  x: number;
  y: number;
}

export interface GameObject {
  id: string;
  pos: Position;
  width: number;
  height: number;
  type: 'trash' | 'bubble';
  subType?: string;
  velocity: number;
}

export interface RemotePlayer {
  id: string;
  name: string;
  pos: Position;
  skinId: string;
  inventory: number;
  lastUpdate: number;
  flipX: boolean;
}

export interface Upgrades {
  speed: number;
  inventory: number;
  oxygen: number;
}

export interface Friend {
  id: string;
  name: string;
}

export interface GameState {
  money: number;
  inventory: number;
  oxygen: number;
  isGameOver: boolean;
  isStarted: boolean;
  highScore: number;
  selectedSkinId: string;
  playerName: string;
  roomCode: string;
  upgrades: Upgrades;
  unlockedSkins: string[];
  friends: Friend[];
}

export interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export type NetworkMessage = 
  | { type: 'JOIN'; id: string; name: string; skinId: string }
  | { type: 'MOVE'; id: string; pos: Position; flipX: boolean }
  | { type: 'COLLECT'; trashId: string; playerId: string }
  | { type: 'CHAT'; id: string; senderName: string; text: string }
  | { type: 'HEARTBEAT'; id: string; name: string; skinId: string; inventory: number }
  | { type: 'FRIEND_REQUEST'; fromId: string; fromName: string; toId: string }
  | { type: 'FRIEND_ACCEPT'; fromId: string; fromName: string; toId: string };
