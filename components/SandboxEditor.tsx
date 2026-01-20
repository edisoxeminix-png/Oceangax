
import React, { useState, useRef, useEffect } from 'react';
import { GAME_WIDTH, GAME_HEIGHT, TRASH_SPRITES, BUBBLE_SPRITE } from '../constants';
import { MapConfig, PlacedObject } from '../types';

interface SandboxEditorProps {
  initialMap: MapConfig;
  onSave: (map: MapConfig) => void;
  onBack: () => void;
}

const SandboxEditor: React.FC<SandboxEditorProps> = ({ initialMap, onSave, onBack }) => {
  const [map, setMap] = useState<MapConfig>({
    ...initialMap,
    placedObjects: initialMap.placedObjects || [],
    levelLength: initialMap.levelLength || 5000
  });
  
  const [scrollX, setScrollX] = useState(0);
  const [mode, setMode] = useState<'build' | 'edit' | 'delete'>('build');
  const [selectedType, setSelectedType] = useState<string>('trash');
  const [selectedSubType, setSelectedSubType] = useState<string>('BOTTLE');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const GRID_SIZE = 40;

  const handleCanvasClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const x = e.clientX - rect.left + scrollX;
    const y = Math.round((e.clientY - rect.top) / (GRID_SIZE / 2)) * (GRID_SIZE / 2);
    const snapX = Math.round(x / GRID_SIZE) * GRID_SIZE;

    if (mode === 'build') {
      const newObj: PlacedObject = {
        id: 'obj-' + Date.now() + Math.random(),
        type: selectedType as any,
        subType: selectedType === 'trash' ? selectedSubType : undefined,
        x: snapX,
        y: y
      };
      setMap(prev => ({ ...prev, placedObjects: [...(prev.placedObjects || []), newObj] }));
    } else if (mode === 'delete') {
      setMap(prev => ({
        ...prev,
        placedObjects: prev.placedObjects?.filter(o => 
          Math.abs(o.x - snapX) > GRID_SIZE / 2 || Math.abs(o.y - y) > GRID_SIZE / 2
        )
      }));
    }
  };

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    
    // Draw BG
    const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    gradient.addColorStop(0, map.bgColorTop);
    gradient.addColorStop(1, map.bgColorBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let x = - (scrollX % GRID_SIZE); x < GAME_WIDTH; x += GRID_SIZE) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, GAME_HEIGHT); ctx.stroke();
    }
    for (let y = 0; y < GAME_HEIGHT; y += GRID_SIZE) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(GAME_WIDTH, y); ctx.stroke();
    }

    // Draw Objects
    map.placedObjects?.forEach(obj => {
      const screenX = obj.x - scrollX;
      if (screenX > -100 && screenX < GAME_WIDTH + 100) {
        ctx.fillStyle = obj.type === 'trash' ? '#fbbf24' : obj.type === 'bubble' ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.arc(screenX, obj.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.stroke();
      }
    });

  }, [map, scrollX]);

  return (
    <div className="fixed inset-0 z-50 bg-[#121212] flex flex-col font-['Fredoka']">
      {/* Top Bar */}
      <div className="bg-[#1a1a1a] p-4 flex justify-between items-center border-b border-white/10">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="bg-white/10 px-4 py-2 rounded-xl text-white font-bold hover:bg-white/20">SALIR</button>
          <input 
            value={map.name} 
            onChange={e => setMap(p => ({...p, name: e.target.value}))}
            className="bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-white font-bold focus:ring-2 focus:ring-sky-400 outline-none"
          />
        </div>
        <div className="flex gap-4">
          <button onClick={() => onSave(map)} className="bg-emerald-500 px-8 py-2 rounded-xl text-white font-black shadow-lg hover:bg-emerald-400">GUARDAR</button>
        </div>
      </div>

      {/* Editor Main */}
      <div className="flex-1 relative overflow-hidden bg-black flex items-center justify-center">
        <canvas 
          ref={canvasRef} 
          width={GAME_WIDTH} 
          height={GAME_HEIGHT} 
          onClick={handleCanvasClick}
          className="bg-sky-900 shadow-2xl cursor-crosshair border border-white/5"
        />
        
        {/* Timeline Scrollbar */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[80%] h-8 bg-black/60 rounded-full border border-white/10 overflow-hidden flex items-center px-4">
          <input 
            type="range" 
            min="0" 
            max={map.levelLength - GAME_WIDTH} 
            value={scrollX} 
            onChange={e => setScrollX(parseInt(e.target.value))}
            className="w-full accent-sky-400 opacity-80"
          />
        </div>
      </div>

      {/* GD Style Bottom Menu */}
      <div className="bg-[#1a1a1a] p-4 border-t border-white/10 flex flex-col gap-4">
        <div className="flex justify-center gap-2 mb-2">
          <button onClick={() => setMode('build')} className={`px-6 py-2 rounded-t-xl font-bold transition-all ${mode === 'build' ? 'bg-sky-500 text-white' : 'bg-white/5 text-white/40'}`}>BUILD</button>
          <button onClick={() => setMode('edit')} className={`px-6 py-2 rounded-t-xl font-bold transition-all ${mode === 'edit' ? 'bg-emerald-500 text-white' : 'bg-white/5 text-white/40'}`}>EDIT</button>
          <button onClick={() => setMode('delete')} className={`px-6 py-2 rounded-t-xl font-bold transition-all ${mode === 'delete' ? 'bg-red-500 text-white' : 'bg-white/5 text-white/40'}`}>DELETE</button>
        </div>

        {mode === 'build' && (
          <div className="flex justify-center gap-4 bg-black/40 p-4 rounded-3xl border border-white/5">
            <div className="flex flex-col items-center gap-2">
              <button 
                onClick={() => setSelectedType('trash')}
                className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl transition-all border-2 ${selectedType === 'trash' ? 'border-sky-400 bg-sky-400/20' : 'border-white/10 bg-white/5'}`}
              >
                🗑️
              </button>
              <span className="text-[10px] text-white/40 font-bold uppercase">Basura</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button 
                onClick={() => setSelectedType('bubble')}
                className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl transition-all border-2 ${selectedType === 'bubble' ? 'border-sky-400 bg-sky-400/20' : 'border-white/10 bg-white/5'}`}
              >
                🫧
              </button>
              <span className="text-[10px] text-white/40 font-bold uppercase">Aire</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button 
                onClick={() => setSelectedType('obstacle')}
                className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl transition-all border-2 ${selectedType === 'obstacle' ? 'border-sky-400 bg-sky-400/20' : 'border-white/10 bg-white/5'}`}
              >
                🪨
              </button>
              <span className="text-[10px] text-white/40 font-bold uppercase">Roca</span>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center px-8">
           <div className="flex gap-4 items-center">
              <label className="text-white/40 text-[10px] font-black uppercase">Fondo</label>
              <input type="color" value={map.bgColorTop} onChange={e => setMap(p => ({...p, bgColorTop: e.target.value}))} className="w-8 h-8 rounded-lg overflow-hidden border-none" />
              <input type="color" value={map.bgColorBottom} onChange={e => setMap(p => ({...p, bgColorBottom: e.target.value}))} className="w-8 h-8 rounded-lg overflow-hidden border-none" />
           </div>
           <div className="flex gap-4 items-center">
              <label className="text-white/40 text-[10px] font-black uppercase">Largo Nivel</label>
              <input 
                type="number" 
                value={map.levelLength} 
                onChange={e => setMap(p => ({...p, levelLength: Math.max(800, parseInt(e.target.value) || 800)}))}
                className="bg-black/40 border border-white/10 rounded-xl px-4 py-1 text-white text-xs w-24 outline-none"
              />
           </div>
        </div>
      </div>
    </div>
  );
};

export default SandboxEditor;
