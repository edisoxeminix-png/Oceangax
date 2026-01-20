
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  GAME_WIDTH, 
  GAME_HEIGHT, 
  PLAYER_SIZE, 
  OXYGEN_DEPLETION_RATE, 
  OXYGEN_REFILL_AMOUNT,
  TRASH_SPAWN_CHANCE,
  BUBBLE_SPAWN_CHANCE,
  INITIAL_OXYGEN,
  TRASH_SPRITES,
  BUBBLE_SPRITE,
  SKINS,
  UPGRADE_DATA,
  TRASH_VALUE
} from '../constants';
import { GameObject, Position, RemotePlayer, NetworkMessage, Upgrades, ChatMessage, Friend } from '../types';

interface OceanGameProps {
  playerName: string;
  selectedSkinId: string;
  roomCode: string;
  upgrades: Upgrades;
  existingFriends: Friend[];
  onGameOver: (moneyEarned: number) => void;
  onAddFriend: (friend: Friend) => void;
}

const OceanGame: React.FC<OceanGameProps> = ({ playerName, selectedSkinId, roomCode, upgrades, existingFriends, onGameOver, onAddFriend }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const myId = useRef(Math.random().toString(36).substr(2, 9));
  
  // Game Refs
  const inventoryRef = useRef(0);
  const moneyEarnedRef = useRef(0);
  const oxygenRef = useRef(INITIAL_OXYGEN);
  const playerPos = useRef<Position>({ x: 100, y: GAME_HEIGHT / 2 });
  const flipX = useRef(false);
  const objectsRef = useRef<GameObject[]>([]);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  
  // Upgrades
  const playerSpeed = UPGRADE_DATA.speed.levels[upgrades.speed];
  const maxInventory = UPGRADE_DATA.inventory.levels[upgrades.inventory];
  const oxygenMultiplier = UPGRADE_DATA.oxygen.levels[upgrades.oxygen];

  // Networking & Social
  const remotePlayersRef = useRef<Map<string, RemotePlayer>>(new Map());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<RemotePlayer | null>(null);
  const [notifications, setNotifications] = useState<{id: string, text: string, type: 'info' | 'friend'}[]>([]);
  
  // UI State
  const [uiInventory, setUiInventory] = useState(0);
  const [uiOxygen, setUiOxygen] = useState(INITIAL_OXYGEN);
  const [onlineCount, setOnlineCount] = useState(1);
  const imagesRef = useRef<{ [key: string]: HTMLImageElement }>({});

  // Mobile Controls
  const joystickRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const [joystickUI, setJoystickUI] = useState<{ active: boolean; startX: number; startY: number; currX: number; currY: number } | null>(null);

  const addNotification = (text: string, type: 'info' | 'friend' = 'info') => {
    const id = Math.random().toString();
    setNotifications(prev => [...prev, { id, text, type }]);
    setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 4000);
  };

  const renderTextWithEmojis = (text: string) => {
    return text.split(/([\uD800-\uDBFF][\uDC00-\uDFFF])/).map((part, i) => {
      const isEmoji = /([\uD800-\uDBFF][\uDC00-\uDFFF])/.test(part);
      return isEmoji ? <span key={i} className="emoji-3d">{part}</span> : <span key={i}>{part}</span>;
    });
  };

  // Joystick Input Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Only activate joystick if touching the canvas area (avoiding fixed UI)
    if (touch.clientX > rect.left && touch.clientX < rect.right && touch.clientY > rect.top && touch.clientY < rect.bottom) {
        setJoystickUI({ 
            active: true, startX: touch.clientX, startY: touch.clientY, currX: touch.clientX, currY: touch.clientY 
        });
        joystickRef.current.active = true;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!joystickUI) return;
    const touch = e.touches[0];
    const dx = touch.clientX - joystickUI.startX;
    const dy = touch.clientY - joystickUI.startY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxDist = 60;
    
    const limitedX = dist > maxDist ? (dx / dist) * maxDist : dx;
    const limitedY = dist > maxDist ? (dy / dist) * maxDist : dy;

    setJoystickUI(prev => prev ? { ...prev, currX: joystickUI.startX + limitedX, currY: joystickUI.startY + limitedY } : null);
    joystickRef.current.x = limitedX / maxDist;
    joystickRef.current.y = limitedY / maxDist;
  };

  const handleTouchEnd = () => {
    setJoystickUI(null);
    joystickRef.current = { active: false, x: 0, y: 0 };
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let clickedAny = false;
    remotePlayersRef.current.forEach(p => {
        if (x > p.pos.x && x < p.pos.x + PLAYER_SIZE && y > p.pos.y && y < p.pos.y + PLAYER_SIZE) {
            setSelectedPlayer({ ...p });
            clickedAny = true;
        }
    });
    if (!clickedAny) setSelectedPlayer(null);
  };

  const sendFriendRequest = () => {
    if (!selectedPlayer) return;
    channelRef.current?.postMessage({ type: 'FRIEND_REQUEST', fromId: myId.current, fromName: playerName, toId: selectedPlayer.id });
    addNotification(`¡Solicitud enviada a ${selectedPlayer.name}! 📨`);
    setSelectedPlayer(null);
  };

  const sendChatMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatInput.trim()) return;
    channelRef.current?.postMessage({ type: 'CHAT', id: myId.current, senderName: playerName, text: chatInput });
    setChatMessages(prev => [...prev.slice(-12), { id: Math.random().toString(), senderName: playerName, text: chatInput, timestamp: Date.now() }]);
    setChatInput('');
  };

  const handleSell = () => {
    if (inventoryRef.current > 0) {
      const earned = inventoryRef.current * TRASH_VALUE;
      moneyEarnedRef.current += earned;
      inventoryRef.current = 0;
      setUiInventory(0);
      addNotification(`¡Vendido por $${earned}! 💰`);
      channelRef.current?.postMessage({ type: 'HEARTBEAT', id: myId.current, name: playerName, skinId: selectedSkinId, inventory: 0 });
    }
  };

  // Main Networking Loop
  useEffect(() => {
    channelRef.current = new BroadcastChannel(`eco_cleanup_${roomCode}`);
    channelRef.current.onmessage = (event: MessageEvent<NetworkMessage>) => {
      const msg = event.data;
      switch (msg.type) {
        case 'JOIN':
          if (msg.id !== myId.current) {
            remotePlayersRef.current.set(msg.id, { id: msg.id, name: msg.name, skinId: msg.skinId, pos: { x: 100, y: 300 }, inventory: 0, lastUpdate: Date.now(), flipX: false });
            channelRef.current?.postMessage({ type: 'HEARTBEAT', id: myId.current, name: playerName, skinId: selectedSkinId, inventory: inventoryRef.current });
          }
          break;
        case 'MOVE':
          const rp = remotePlayersRef.current.get(msg.id);
          if (rp) { rp.pos = msg.pos; rp.flipX = msg.flipX; rp.lastUpdate = Date.now(); }
          break;
        case 'CHAT':
          setChatMessages(prev => [...prev.slice(-12), { id: Math.random().toString(), senderName: msg.senderName, text: msg.text, timestamp: Date.now() }]);
          break;
        case 'FRIEND_REQUEST':
          if (msg.toId === myId.current) {
            addNotification(`¡${msg.fromName} quiere ser tu amigo! 📩`, 'friend');
            channelRef.current?.postMessage({ type: 'FRIEND_ACCEPT', fromId: myId.current, fromName: playerName, toId: msg.fromId });
          }
          break;
        case 'FRIEND_ACCEPT':
          if (msg.toId === myId.current) {
            onAddFriend({ id: msg.fromId, name: msg.fromName });
            addNotification(`¡${msg.fromName} es ahora tu amigo! 🤝`);
          }
          break;
        case 'COLLECT':
          objectsRef.current = objectsRef.current.filter(o => o.id !== msg.trashId);
          break;
        case 'HEARTBEAT':
          if (msg.id !== myId.current) {
            remotePlayersRef.current.set(msg.id, {
              id: msg.id, name: msg.name, skinId: msg.skinId, 
              pos: remotePlayersRef.current.get(msg.id)?.pos || { x: 100, y: 300 },
              inventory: msg.inventory, lastUpdate: Date.now(), flipX: remotePlayersRef.current.get(msg.id)?.flipX || false
            });
          }
          break;
      }
    };
    channelRef.current.postMessage({ type: 'JOIN', id: myId.current, name: playerName, skinId: selectedSkinId });
    const cleanInterval = setInterval(() => {
      const now = Date.now();
      remotePlayersRef.current.forEach((p, id) => { if (now - p.lastUpdate > 4000) remotePlayersRef.current.delete(id); });
      setOnlineCount(remotePlayersRef.current.size + 1);
    }, 2000);
    return () => { clearInterval(cleanInterval); channelRef.current?.close(); };
  }, [playerName, selectedSkinId, roomCode, onAddFriend]);

  // Loading Assets
  useEffect(() => {
    const assets = { bubble: BUBBLE_SPRITE, ...TRASH_SPRITES };
    SKINS.forEach(s => { (assets as any)[s.id] = s.url; });
    Object.entries(assets).forEach(([k, v]) => {
      const img = new Image(); img.src = v as string; imagesRef.current[k] = img;
    });
    const kd = (e: KeyboardEvent) => keysRef.current[e.code] = true;
    const ku = (e: KeyboardEvent) => keysRef.current[e.code] = false;
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  // Update loop
  const update = useCallback((time: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    
    let pdx = 0; let pdy = 0;
    if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) pdy -= 1;
    if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) pdy += 1;
    if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) { pdx -= 1; flipX.current = true; }
    if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) { pdx += 1; flipX.current = false; }
    
    if (joystickRef.current.active) {
        pdx = joystickRef.current.x; pdy = joystickRef.current.y;
        if (pdx !== 0) flipX.current = pdx < 0;
    }

    playerPos.current.x = Math.max(0, Math.min(GAME_WIDTH - PLAYER_SIZE, playerPos.current.x + pdx * playerSpeed));
    playerPos.current.y = Math.max(0, Math.min(GAME_HEIGHT - PLAYER_SIZE, playerPos.current.y + pdy * playerSpeed));
    
    if (pdx !== 0 || pdy !== 0) channelRef.current?.postMessage({ type: 'MOVE', id: myId.current, pos: playerPos.current, flipX: flipX.current });
    oxygenRef.current = Math.max(0, oxygenRef.current - (OXYGEN_DEPLETION_RATE * oxygenMultiplier));
    
    // Spawning
    if (Math.random() < TRASH_SPAWN_CHANCE) objectsRef.current.push({
        id: 't-' + Math.random().toString(36).substr(2, 6),
        pos: { x: GAME_WIDTH + 50, y: Math.random() * (GAME_HEIGHT - 60) },
        width: 45, height: 45, type: 'trash', subType: Object.keys(TRASH_SPRITES)[Math.floor(Math.random() * 4)], velocity: 2 + Math.random() * 2.5
    });
    if (Math.random() < BUBBLE_SPAWN_CHANCE) objectsRef.current.push({
        id: 'b-' + Math.random().toString(36).substr(2, 6),
        pos: { x: GAME_WIDTH + 50, y: Math.random() * (GAME_HEIGHT - 40) },
        width: 35, height: 35, type: 'bubble', velocity: 3.5
    });

    objectsRef.current = objectsRef.current.filter(obj => {
      obj.pos.x -= obj.velocity;
      const collided = playerPos.current.x < obj.pos.x + obj.width && playerPos.current.x + PLAYER_SIZE > obj.pos.x &&
                       playerPos.current.y < obj.pos.y + obj.height && playerPos.current.y + PLAYER_SIZE > obj.pos.y;
      if (collided) {
        if (obj.type === 'trash' && inventoryRef.current < maxInventory) {
            inventoryRef.current += 1;
            channelRef.current?.postMessage({ type: 'COLLECT', trashId: obj.id, playerId: myId.current });
            return false;
        } else if (obj.type === 'bubble') {
            oxygenRef.current = Math.min(INITIAL_OXYGEN, oxygenRef.current + OXYGEN_REFILL_AMOUNT);
            return false;
        }
      }
      return obj.pos.x > -100;
    });

    if (oxygenRef.current <= 0) { cancelAnimationFrame(requestRef.current!); onGameOver(moneyEarnedRef.current); return; }

    // Rendering
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const bg = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    bg.addColorStop(0, '#0ea5e9'); bg.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Light Rays Ambience
    ctx.globalAlpha = 0.08; ctx.fillStyle = '#fff';
    for(let i=0; i<3; i++) {
        const offset = Math.sin(time/2000 + i)*120;
        ctx.beginPath(); ctx.moveTo(100+i*300+offset, 0); ctx.lineTo(250+i*300+offset, 0);
        ctx.lineTo(150+i*300+offset, GAME_HEIGHT); ctx.lineTo(0+i*300+offset, GAME_HEIGHT); ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    objectsRef.current.forEach(obj => {
      const img = obj.type === 'bubble' ? imagesRef.current['bubble'] : imagesRef.current[obj.subType || 'BOTTLE'];
      if (img?.complete) ctx.drawImage(img, obj.pos.x, obj.pos.y, obj.width, obj.height);
    });

    const drawDiver = (p: { id: string, pos: Position; name: string; skinId: string; inventory: number; flipX: boolean }, isMe: boolean) => {
        const img = imagesRef.current[p.skinId];
        if (img?.complete) {
            const bob = Math.sin(time / 450) * 6;
            ctx.save();
            ctx.translate(p.pos.x + PLAYER_SIZE/2, p.pos.y + PLAYER_SIZE/2 + bob);
            if (p.flipX) ctx.scale(-1, 1);
            ctx.rotate(Math.sin(time / 700) * 0.12);
            ctx.drawImage(img, -PLAYER_SIZE/2, -PLAYER_SIZE/2, PLAYER_SIZE, PLAYER_SIZE);
            ctx.restore();

            ctx.font = 'bold 12px Fredoka'; ctx.textAlign = 'center';
            ctx.fillStyle = isMe ? '#fbbf24' : (existingFriends.find(f => f.id === p.id) ? '#c084fc' : '#fff');
            ctx.shadowBlur = 4; ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.fillText(`${p.name}`, p.pos.x + PLAYER_SIZE/2, p.pos.y - 18 + bob);
            ctx.font = 'bold 9px Fredoka';
            ctx.fillText(`📦 ${p.inventory}/${isMe ? maxInventory : '?'}`, p.pos.x + PLAYER_SIZE/2, p.pos.y - 5 + bob);
            ctx.shadowBlur = 0;

            if (selectedPlayer?.id === p.id) {
                ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; 
                ctx.strokeRect(p.pos.x - 8, p.pos.y - 8 + bob, PLAYER_SIZE + 16, PLAYER_SIZE + 16);
            }
        }
    };

    remotePlayersRef.current.forEach(rp => drawDiver(rp, false));
    drawDiver({ id: myId.current, pos: playerPos.current, name: playerName, skinId: selectedSkinId, inventory: inventoryRef.current, flipX: flipX.current }, true);

    if (Math.round(time) % 10 === 0) { setUiInventory(inventoryRef.current); setUiOxygen(Math.round(oxygenRef.current)); }
    requestRef.current = requestAnimationFrame(update);
  }, [onGameOver, playerName, selectedSkinId, playerSpeed, maxInventory, oxygenMultiplier, existingFriends, selectedPlayer]);

  useEffect(() => { requestRef.current = requestAnimationFrame(update); return () => cancelAnimationFrame(requestRef.current!); }, [update]);

  return (
    <div className="relative flex flex-col items-center touch-none" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
      <div className="relative group">
        <canvas ref={canvasRef} width={GAME_WIDTH} height={GAME_HEIGHT} onClick={handleCanvasClick} className="rounded-[40px] shadow-[0_25px_60px_rgba(0,0,0,0.5)] border-4 border-white/10 max-w-full h-auto cursor-crosshair transition-all group-hover:border-sky-400/30" />
        
        {/* TOP INTERFACE */}
        <div className="absolute top-8 left-8 right-8 flex justify-between pointer-events-none">
          <div className="flex flex-col gap-3">
              <div className={`glass-panel px-6 py-4 rounded-[30px] transition-all duration-300 ${uiInventory >= maxInventory ? 'inventory-full' : ''}`}>
                  <p className="text-sky-300 text-[10px] font-bold uppercase tracking-[0.2em] mb-1">Mochila {renderTextWithEmojis('🎒')}</p>
                  <p className={`text-3xl font-black ${uiInventory >= maxInventory ? 'text-red-400' : 'text-white'}`}>{uiInventory}/{maxInventory}</p>
              </div>
              {uiInventory > 0 && (
                <button onClick={handleSell} className="pointer-events-auto bg-emerald-500 hover:bg-emerald-400 text-white font-black py-5 px-8 rounded-[25px] shadow-2xl border-2 border-emerald-300 transform transition-all active:scale-90 hover:scale-105 flex items-center gap-3">
                  VENDER {renderTextWithEmojis('💰')}
                </button>
              )}
          </div>
          <div className="glass-panel px-8 py-5 rounded-[30px] w-56">
              <div className="flex justify-between items-center mb-2">
                  <p className="text-sky-300 text-[10px] font-bold uppercase tracking-[0.2em]">Aire {renderTextWithEmojis('🫧')}</p>
                  <span className={`text-sm font-black ${uiOxygen < 30 ? 'text-red-400 animate-pulse' : 'text-sky-200'}`}>{uiOxygen}%</span>
              </div>
              <div className="h-4 bg-black/40 rounded-full overflow-hidden p-1 border border-white/5">
                  <div className={`h-full rounded-full transition-all duration-500 ${uiOxygen < 30 ? 'bg-gradient-to-r from-red-600 to-orange-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]' : 'bg-gradient-to-r from-sky-400 to-blue-500 shadow-[0_0_15px_rgba(56,189,248,0.5)]'}`} style={{ width: `${uiOxygen}%` }} />
              </div>
          </div>
        </div>

        {/* NOTIFICATIONS */}
        <div className="absolute top-36 left-1/2 -translate-x-1/2 flex flex-col gap-3 pointer-events-none">
            {notifications.map(n => (
                <div key={n.id} className="bg-white/95 backdrop-blur-md px-8 py-3 rounded-full text-sky-950 font-black text-xs shadow-2xl border-2 border-sky-400 flex items-center gap-2 animate-bounce">
                    {renderTextWithEmojis(n.text)}
                </div>
            ))}
        </div>

        {/* JOYSTICK DISPLAY */}
        {joystickUI && (
            <div 
                className="fixed pointer-events-none z-50 flex items-center justify-center rounded-full bg-white/5 backdrop-blur-md border-2 border-white/20 shadow-2xl"
                style={{ left: joystickUI.startX - 65, top: joystickUI.startY - 65, width: 130, height: 130 }}
            >
                <div 
                    className="absolute w-16 h-16 rounded-full bg-gradient-to-br from-sky-300 to-blue-600 shadow-xl border-4 border-white/40 flex items-center justify-center transition-transform duration-75"
                    style={{ left: (joystickUI.currX - joystickUI.startX) + 33, top: (joystickUI.currY - joystickUI.startY) + 33 }}
                >
                   <div className="w-8 h-8 rounded-full bg-white/10 border border-white/20" />
                </div>
            </div>
        )}

        {/* PLAYER ACTION MODAL */}
        {selectedPlayer && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 glass-panel p-10 rounded-[45px] animate-in zoom-in duration-300 flex flex-col items-center pointer-events-auto min-w-[300px]">
                <div className="text-6xl mb-6">{renderTextWithEmojis('👋')}</div>
                <h3 className="text-white font-black text-3xl mb-1 tracking-tighter">{selectedPlayer.name}</h3>
                <p className="text-sky-300 text-[10px] uppercase font-bold tracking-[0.3em] mb-8">Buzo en Línea</p>
                {existingFriends.find(f => f.id === selectedPlayer.id) ? (
                    <div className="bg-emerald-500/20 text-emerald-400 px-10 py-4 rounded-3xl text-sm font-black tracking-widest border border-emerald-500/30">¡SON AMIGOS! 🤝</div>
                ) : (
                    <button onClick={sendFriendRequest} className="bg-sky-500 hover:bg-sky-400 text-white px-12 py-5 rounded-[25px] font-black shadow-2xl transition-all active:scale-90 hover:scale-105 flex items-center gap-3">
                        AGREGAR AMIGO ➕
                    </button>
                )}
                <button onClick={() => setSelectedPlayer(null)} className="mt-8 text-white/40 text-[10px] font-bold uppercase hover:text-white transition-all tracking-widest">Cerrar</button>
            </div>
        )}

        {/* SOCIAL & ROOM STATUS */}
        <div className="absolute bottom-8 right-8 flex flex-col items-end gap-3 pointer-events-none">
            <div className="glass-panel px-8 py-5 rounded-[30px] flex flex-col items-center shadow-2xl">
                <span className="text-sky-400 text-[10px] font-black uppercase tracking-[0.3em] mb-1">Sala IP</span>
                <span className="text-3xl font-mono text-white tracking-[0.2em] drop-shadow-[0_0_10px_rgba(56,189,248,0.6)]">{roomCode}</span>
                <div className="h-px w-full bg-white/10 my-3" />
                <span className="text-[10px] text-sky-200 font-bold uppercase opacity-60">{onlineCount} Buzos Online</span>
            </div>
        </div>

        {/* CHAT BOX */}
        <div className="absolute bottom-8 left-8 w-80 pointer-events-auto">
            <div className="glass-panel rounded-[35px] p-4 h-64 flex flex-col shadow-2xl border-white/5">
                <div className="flex-1 overflow-y-auto space-y-2 mb-4 pr-1 scrollbar-hide">
                    {chatMessages.map(msg => (
                        <div key={msg.id} className="text-[11px] text-white chat-bubble bg-white/5 p-3 rounded-2xl border border-white/5">
                            <span className="font-black text-sky-300 mr-2 uppercase text-[9px]">{msg.senderName}:</span>
                            <span className="font-medium">{renderTextWithEmojis(msg.text)}</span>
                        </div>
                    ))}
                    <div ref={chatEndRef} />
                </div>
                <form onSubmit={sendChatMessage} className="flex gap-2">
                    <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value.slice(0, 50))} placeholder="Di algo... ✨" className="flex-1 bg-black/20 border border-white/10 rounded-2xl px-5 py-3 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-sky-400 shadow-inner" />
                    <button type="submit" className="bg-sky-500 text-white rounded-2xl px-6 py-3 text-[11px] font-black shadow-lg">OK</button>
                </form>
            </div>
        </div>
      </div>
    </div>
  );
};

export default OceanGame;
