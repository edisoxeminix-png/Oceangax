
import React, { useState, useEffect, useCallback } from 'react';
import OceanGame from './components/OceanGame';
import SandboxEditor from './components/SandboxEditor';
import { getOceanFact } from './services/geminiService';
import { GameState, Upgrades, Friend, MapConfig } from './types';
import { SKINS, UPGRADE_DATA, DEFAULT_MAPS } from './constants';

const App: React.FC = () => {
  const [view, setView] = useState<'menu' | 'game' | 'shop' | 'social' | 'maps' | 'sandbox'>('menu');
  const [gameState, setGameState] = useState<GameState>(() => {
    const saved = localStorage.getItem('ecoDiver_vFinal_v3');
    const defaultData: GameState = {
      money: 500, 
      inventory: 0,
      oxygen: 100,
      isGameOver: false,
      isStarted: false,
      highScore: 0,
      selectedSkinId: 'classic',
      playerName: 'Buzo Explorador',
      roomCode: Math.floor(1000 + Math.random() * 8999).toString(),
      upgrades: { speed: 0, inventory: 0, oxygen: 0 },
      unlockedSkins: ['classic'],
      friends: [],
      customMaps: [],
      selectedMap: DEFAULT_MAPS[0]
    };
    return saved ? { ...defaultData, ...JSON.parse(saved) } : defaultData;
  });

  const [publicMaps, setPublicMaps] = useState<MapConfig[]>([]);
  const [loadingFact, setLoadingFact] = useState(false);
  const [aiContent, setAiContent] = useState<{ fact: string; message: string } | null>(null);

  useEffect(() => {
    localStorage.setItem('ecoDiver_vFinal_v3', JSON.stringify(gameState));
  }, [gameState]);

  useEffect(() => {
    const gallery = localStorage.getItem('ecoDiver_MapGallery_v2') || '[]';
    setPublicMaps(JSON.parse(gallery));
  }, [view]);

  const handleGameOver = useCallback(async (finalMoneyEarned: number) => {
    setGameState(prev => ({
      ...prev,
      isGameOver: true,
      money: prev.money + finalMoneyEarned,
      highScore: Math.max(prev.highScore, finalMoneyEarned)
    }));
    setLoadingFact(true);
    const fact = await getOceanFact(finalMoneyEarned);
    setAiContent(fact);
    setLoadingFact(false);
  }, []);

  const buyUpgrade = useCallback((type: keyof Upgrades) => {
    const currentLevel = gameState.upgrades[type];
    const nextPrice = UPGRADE_DATA[type].prices[currentLevel + 1];
    if (nextPrice !== undefined && gameState.money >= nextPrice) {
      setGameState(prev => ({
        ...prev,
        money: prev.money - nextPrice,
        upgrades: { ...prev.upgrades, [type]: currentLevel + 1 }
      }));
    }
  }, [gameState.money, gameState.upgrades]);

  const buySkin = useCallback((skinId: string, price: number) => {
    const isUnlocked = gameState.unlockedSkins.includes(skinId);
    if (isUnlocked) {
      setGameState(prev => ({ ...prev, selectedSkinId: skinId }));
    } else if (gameState.money >= price) {
      setGameState(prev => ({
        ...prev,
        money: prev.money - price,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        selectedSkinId: skinId
      }));
    }
  }, [gameState.money, gameState.unlockedSkins]);

  const renderEmoji = (emoji: string) => <span className="emoji-3d mx-1">{emoji}</span>;

  const handleSaveMap = (newMap: MapConfig) => {
    setGameState(prev => ({
      ...prev,
      customMaps: [...prev.customMaps.filter(m => m.id !== newMap.id), newMap]
    }));
    
    // Publish to simulated cloud
    const gallery: MapConfig[] = JSON.parse(localStorage.getItem('ecoDiver_MapGallery_v2') || '[]');
    const updatedGallery = [newMap, ...gallery.filter(m => m.id !== newMap.id)].slice(0, 50);
    localStorage.setItem('ecoDiver_MapGallery_v2', JSON.stringify(updatedGallery));
    
    setView('maps');
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-sky-950 flex items-center justify-center font-['Fredoka']">
      <div className="absolute inset-0 pointer-events-none">
        <div className="w-full h-full bg-[radial-gradient(circle_at_50%_0%,_#0ea5e9_0%,_transparent_70%)] opacity-30"></div>
      </div>

      {view === 'menu' && !gameState.isGameOver && (
        <div className="z-10 glass-panel p-8 rounded-[40px] text-center w-[90%] max-w-xl animate-in fade-in zoom-in duration-500">
          <div className="mb-8">
            <h1 className="text-6xl font-black text-sky-300 tracking-tighter drop-shadow-[0_5px_15px_rgba(14,165,233,0.4)]">
              ECO-DIVER {renderEmoji('🌊')}
            </h1>
            <p className="text-sky-200 mt-2 font-medium tracking-wide uppercase text-xs opacity-80 italic">Geometry Dash Sandbox Editor</p>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="text-left space-y-1">
              <label className="text-sky-300 text-[10px] font-bold uppercase ml-2">Apodo 👤</label>
              <input value={gameState.playerName} onChange={(e) => setGameState(prev => ({ ...prev, playerName: e.target.value.slice(0, 12) }))} className="w-full bg-white/5 border border-white/20 rounded-2xl px-5 py-3 text-white focus:outline-none focus:ring-2 focus:ring-sky-400" />
            </div>
            <div className="text-left space-y-1">
              <label className="text-sky-300 text-[10px] font-bold uppercase ml-2">IP Sala 📡</label>
              <input value={gameState.roomCode} onChange={(e) => setGameState(prev => ({ ...prev, roomCode: e.target.value.replace(/\D/g, '').slice(0, 4) }))} className="w-full bg-white/5 border border-white/20 rounded-2xl px-5 py-3 text-white font-mono text-center text-xl tracking-widest focus:outline-none" />
            </div>
          </div>

          <button onClick={() => setView('game')} className="w-full py-6 mb-4 bg-gradient-to-br from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 text-white rounded-[30px] text-3xl font-black shadow-2xl transition-all transform hover:scale-[1.02] active:scale-95">
            JUGAR {renderEmoji('🐬')}
          </button>

          <div className="grid grid-cols-4 gap-3">
            <button onClick={() => setView('shop')} className="py-4 bg-white/10 hover:bg-white/20 text-white rounded-2xl font-bold flex flex-col items-center justify-center border border-white/10 transition-all">
               <span className="text-xl">🛒</span>
               <span className="text-[8px] uppercase mt-1">Tienda</span>
            </button>
            <button onClick={() => setView('social')} className="py-4 bg-white/10 hover:bg-white/20 text-white rounded-2xl font-bold flex flex-col items-center justify-center border border-white/10 transition-all">
               <span className="text-xl">👥</span>
               <span className="text-[8px] uppercase mt-1">Amigos</span>
            </button>
            <button onClick={() => setView('maps')} className="py-4 bg-white/10 hover:bg-white/20 text-white rounded-2xl font-bold flex flex-col items-center justify-center border border-white/10 transition-all">
               <span className="text-xl">🗺️</span>
               <span className="text-[8px] uppercase mt-1">Mapas</span>
            </button>
            <button onClick={() => setView('sandbox')} className="py-4 bg-emerald-500 hover:bg-emerald-400 text-white rounded-2xl font-bold flex flex-col items-center justify-center border border-emerald-500/20 shadow-lg transition-all">
               <span className="text-xl">🛠️</span>
               <span className="text-[8px] uppercase mt-1 font-black">Editor</span>
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 flex justify-between items-center px-4">
             <div className="text-left">
               <span className="text-sky-400 text-[10px] font-bold uppercase">Saldo</span>
               <p className="text-emerald-400 text-2xl font-black">${gameState.money}</p>
             </div>
             <div className="text-right">
               <span className="text-sky-400 text-[10px] font-bold uppercase">Mapa Actual</span>
               <p className="text-white text-sm font-bold truncate max-w-[150px]">{gameState.selectedMap.name}</p>
             </div>
          </div>
        </div>
      )}

      {view === 'sandbox' && (
        <SandboxEditor 
          initialMap={{
            id: 'custom-' + Date.now(),
            name: 'Nuevo Nivel',
            creator: gameState.playerName,
            bgColorTop: '#0ea5e9',
            bgColorBottom: '#0c4a6e',
            trashSpawnRate: 0.02,
            bubbleSpawnRate: 0.01,
            gameSpeed: 1,
            environmentType: 'tropical',
            placedObjects: [],
            levelLength: 5000
          }}
          onSave={handleSaveMap}
          onBack={() => setView('menu')}
        />
      )}

      {view === 'maps' && (
        <div className="z-10 glass-panel p-10 rounded-[40px] w-[95%] max-w-2xl max-h-[85vh] overflow-hidden flex flex-col animate-in slide-in-from-bottom-10 duration-500">
           <div className="flex justify-between items-center mb-8">
             <button onClick={() => setView('menu')} className="bg-white/10 p-3 rounded-2xl text-white">← Menú</button>
             <h2 className="text-3xl font-black text-white tracking-tighter">EXPLORAR MAPAS {renderEmoji('🌐')}</h2>
           </div>
           
           <div className="flex-1 overflow-y-auto pr-2 space-y-6 scrollbar-hide">
              <section>
                <h3 className="text-sky-300 text-[10px] font-bold uppercase tracking-widest mb-3 ml-2">Mapas Oficiales</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {DEFAULT_MAPS.map(m => (
                    <button key={m.id} onClick={() => { setGameState(p => ({...p, selectedMap: m})); setView('menu'); }} 
                      className={`p-4 rounded-3xl border-2 transition-all text-left ${gameState.selectedMap.id === m.id ? 'border-sky-400 bg-sky-400/20' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                      <p className="text-white font-bold text-sm truncate">{m.name}</p>
                      <p className="text-sky-400 text-[8px] font-bold uppercase">OFICIAL</p>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="text-emerald-300 text-[10px] font-bold uppercase tracking-widest mb-3 ml-2">Nube: Comunidad</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {publicMaps.length === 0 ? (
                    <div className="col-span-2 py-10 bg-black/20 rounded-3xl text-center text-sky-200/50 text-xs italic">Aún no hay mapas compartidos.</div>
                  ) : (
                    publicMaps.map(m => (
                      <button key={m.id} onClick={() => { setGameState(p => ({...p, selectedMap: m})); setView('menu'); }} 
                        className={`p-5 rounded-[30px] border-2 transition-all flex justify-between items-center ${gameState.selectedMap.id === m.id ? 'border-sky-400 bg-sky-400/20' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                        <div className="flex-1 overflow-hidden pr-2">
                          <p className="text-white font-bold text-lg truncate">{m.name}</p>
                          <p className="text-emerald-400 text-[9px] font-bold uppercase">Creador: {m.creator}</p>
                        </div>
                        <div className="w-10 h-10 rounded-2xl border border-white/20 shadow-lg flex-shrink-0" style={{ background: `linear-gradient(${m.bgColorTop}, ${m.bgColorBottom})` }} />
                      </button>
                    ))
                  )}
                </div>
              </section>
           </div>
        </div>
      )}

      {view === 'shop' && (
        <div className="z-10 glass-panel p-10 rounded-[40px] w-[95%] max-w-3xl max-h-[90vh] overflow-y-auto scrollbar-hide">
           <div className="flex justify-between items-center mb-10">
             <button onClick={() => setView('menu')} className="bg-white/10 p-3 rounded-2xl text-white hover:bg-white/20 transition-all">← Volver</button>
             <div className="text-center">
                <h2 className="text-4xl font-black text-white tracking-tighter">MEJORAS 🛒</h2>
                <p className="text-emerald-400 font-black text-xl mt-1">${gameState.money}</p>
             </div>
             <div className="w-16"></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {Object.keys(UPGRADE_DATA).map((key) => {
              const type = key as keyof Upgrades;
              const level = gameState.upgrades[type];
              const nextPrice = UPGRADE_DATA[type].prices[level + 1];
              const isMax = level >= UPGRADE_DATA[type].levels.length - 1;
              const labels = { speed: { n: 'Motores', e: '⚡' }, inventory: { n: 'Mochila', e: '🎒' }, oxygen: { n: 'Tanque', e: '🫧' } };
              return (
                <div key={key} className="bg-white/5 p-6 rounded-[30px] border border-white/10 flex flex-col justify-between items-center group hover:bg-white/10 transition-all">
                  <span className="text-4xl mb-4 group-hover:scale-125 transition-transform">{renderEmoji(labels[type].e)}</span>
                  <div className="text-center mb-6">
                    <p className="text-sky-300 text-[10px] font-bold uppercase tracking-widest mb-1">{labels[type].n}</p>
                    <p className="text-white text-2xl font-black">Nivel {level + 1}</p>
                  </div>
                  <button 
                    disabled={isMax || gameState.money < (nextPrice || 0)}
                    onClick={() => buyUpgrade(type)}
                    className={`w-full py-4 rounded-2xl text-xs font-black tracking-widest transition-all transform active:scale-95 ${isMax ? 'bg-gray-700 text-gray-400 cursor-not-allowed' : 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg'}`}
                  >
                    {isMax ? 'MÁXIMO' : `COMPRAR ($${nextPrice})`}
                  </button>
                </div>
              );
            })}
          </div>

          <h3 className="text-white text-xs font-bold uppercase tracking-[0.2em] mb-6 text-left border-l-4 border-sky-400 pl-4">Colección de Trajes</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {SKINS.map(skin => {
              const unlocked = gameState.unlockedSkins.includes(skin.id);
              const selected = gameState.selectedSkinId === skin.id;
              return (
                <button
                  key={skin.id}
                  onClick={() => buySkin(skin.id, skin.price)}
                  className={`relative p-5 rounded-[30px] transition-all border-2 flex flex-col items-center group ${selected ? 'border-sky-400 bg-sky-400/20 scale-105 shadow-xl' : 'border-transparent bg-white/5 hover:bg-white/10'}`}
                >
                  <img src={skin.url} className={`w-16 h-16 object-contain mb-4 group-hover:rotate-12 transition-transform ${selected ? 'animate-bounce' : ''}`} />
                  <p className="text-[10px] text-white font-bold mb-2 uppercase tracking-tight">{skin.name}</p>
                  <div className={`w-full py-2 rounded-xl text-[9px] font-black uppercase ${unlocked ? (selected ? 'bg-sky-400 text-white' : 'bg-white/10 text-sky-400') : 'bg-emerald-500 text-white'}`}>
                    {unlocked ? (selected ? 'EQUIPADO' : 'PONER') : `$${skin.price}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'social' && (
        <div className="z-10 glass-panel p-10 rounded-[40px] w-[90%] max-w-md animate-in slide-in-from-bottom-10 duration-500">
          <div className="flex justify-between items-center mb-8">
             <button onClick={() => setView('menu')} className="bg-white/10 p-3 rounded-2xl text-white hover:bg-white/20 transition-all">← Menú</button>
             <h2 className="text-3xl font-black text-white tracking-tighter">AMIGOS {renderEmoji('🤝')}</h2>
          </div>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-2 scrollbar-hide">
            {gameState.friends.length === 0 ? (
                <div className="bg-black/20 p-8 rounded-3xl text-center text-sky-300 opacity-60 italic text-sm">
                    No tienes amigos aún.
                </div>
            ) : (
                gameState.friends.map(f => (
                    <div key={f.id} className="bg-white/5 p-4 rounded-3xl flex justify-between items-center border border-white/5 hover:border-sky-400/50 transition-all">
                        <span className="text-white font-bold">{f.name}</span>
                        <div className="flex gap-2">
                           <span className="text-[9px] bg-emerald-500/20 text-emerald-400 px-3 py-1 rounded-full font-bold uppercase tracking-widest">Amigo</span>
                        </div>
                    </div>
                ))
            )}
          </div>
        </div>
      )}

      {gameState.isGameOver && (
        <div className="z-20 glass-panel p-12 rounded-[50px] max-w-lg w-[90%] text-center animate-in zoom-in duration-300">
          <div className="text-7xl mb-6">{renderEmoji('😵')}</div>
          <h2 className="text-5xl font-black text-red-400 mb-2 tracking-tighter italic">¡DIVER DOWN!</h2>
          <div className="bg-black/30 p-8 rounded-[35px] text-left border border-white/10 mb-8">
            {loadingFact ? <div className="animate-pulse text-sky-400 text-center uppercase text-[10px] font-black py-10">Conectando...</div> : aiContent ? (
              <div>
                <h3 className="text-sky-400 font-black mb-3 uppercase tracking-tighter text-xs flex items-center gap-2">{renderEmoji('💬')} GUARDIÁN</h3>
                <p className="text-white font-medium italic mb-6 leading-relaxed">"{aiContent.message}"</p>
                <p className="text-sky-100 text-sm leading-relaxed"><strong className="text-sky-400 uppercase text-[9px] tracking-widest block mb-1">Dato:</strong> {aiContent.fact}</p>
              </div>
            ) : null}
          </div>
          <button onClick={() => { setGameState(prev => ({ ...prev, isGameOver: false })); setView('menu'); }} className="w-full py-6 bg-sky-500 hover:bg-sky-400 text-white rounded-[30px] text-2xl font-black shadow-2xl">CONTINUAR</button>
        </div>
      )}

      {view === 'game' && !gameState.isGameOver && (
        <OceanGame 
          playerName={gameState.playerName}
          selectedSkinId={gameState.selectedSkinId}
          roomCode={gameState.roomCode}
          upgrades={gameState.upgrades}
          existingFriends={gameState.friends}
          mapConfig={gameState.selectedMap}
          onGameOver={handleGameOver}
          onAddFriend={(friend) => setGameState(prev => ({
            ...prev,
            friends: prev.friends.find(f => f.id === friend.id) ? prev.friends : [...prev.friends, friend]
          }))}
        />
      )}
    </div>
  );
};

export default App;
