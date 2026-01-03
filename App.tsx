
import React, { useState, useCallback, useEffect, useRef } from 'react';
import SlotFrame from './components/SlotFrame';
import { SymbolType } from './types';
import { GoogleGenAI } from "@google/genai";
import { audioService } from './services/audioService';

const REGULAR_SYMBOLS: SymbolType[] = ['buffalo', 'lion', 'elephant', 'zebra', 'deer', 'ace', 'king', 'queen', 'jack', '10', '9'];
const NON_SCATTER_SYMBOLS: SymbolType[] = [...REGULAR_SYMBOLS, 'wild'];
const ALL_SYMBOLS: SymbolType[] = [...REGULAR_SYMBOLS, 'scatter', 'wild'];

const PAYOUT_BASE: Record<string, number> = {
  '9': 0.1,
  '10': 0.2,
  'jack': 0.3,
  'queen': 0.4,
  'king': 0.5,
  'ace': 0.6,
  'deer': 0.7,
  'zebra': 0.8,
  'elephant': 0.9,
  'lion': 1.0,
  'buffalo': 1.2,
};

const SYMBOL_LABELS: Record<string, string> = {
  buffalo: '🦬 Buffalo',
  lion: '🦁 Lion',
  elephant: '🐘 Elephant',
  zebra: '🦓 Zebra',
  deer: '🦌 Deer',
  ace: 'A Ace',
  king: 'K King',
  queen: 'Q Queen',
  jack: 'J Jack',
  '10': '10 Ten',
  '9': '9 Nine',
  scatter: '⭐ Scatter',
  wild: '💎 Wild'
};

const BET_TIERS: Record<string, number[]> = {
  '1c': [80, 160, 320, 480, 880],
  '5c': [440, 880, 1600, 3200, 4400],
  '10c': [3200, 4400, 6400, 8800],
  '20c': [6400, 8800, 12000, 16000],
};

const TIER_ORDER = ['1c', '5c', '10c', '20c'];

const RECHARGE_AMOUNTS = [5000, 10000, 50000, 100000, 500000];
const AUTO_OPTIONS = [10, 20, 50, 100, 500];

const GRID_COLS = 5;
const GRID_ROWS = 4;

const App: React.FC = () => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isDisplayingWin, setIsDisplayingWin] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showRecharge, setShowRecharge] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAutoOptions, setShowAutoOptions] = useState(false);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState<number>(0);
  const [imageMap, setImageMap] = useState<Record<string, string>>({});
  const [winningSymbols, setWinningSymbols] = useState<Map<SymbolType, number>>(new Map());
  const [winMessage, setWinMessage] = useState<{ text: string | null; type: 'normal' | 'big' | 'super' | 'mega'; amount?: number }>({ text: null, type: 'normal' });
  const [totalWin, setTotalWin] = useState<number>(0);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  
  const [freeSpinsLeft, setFreeSpinsLeft] = useState<number>(0);
  const [freeSpinAccumulatedWin, setFreeSpinAccumulatedWin] = useState<number>(0);
  const [showFreeSpinSummary, setShowFreeSpinSummary] = useState(false);
  const [wasInFreeSpins, setWasInFreeSpins] = useState(false);
  
  const [balance, setBalance] = useState<number>(10000);
  const [currentTier, setCurrentTier] = useState<string>('1c');
  const [betAmount, setBetAmount] = useState<number>(BET_TIERS['1c'][0]);
  
  const autoSpinTimeoutRef = useRef<number | null>(null);
  const [results, setResults] = useState<SymbolType[][]>([]);

  useEffect(() => {
    setResults(
      Array.from({ length: GRID_COLS }, (_, colIndex) => 
        Array.from({ length: GRID_ROWS }, (_, rowIndex) => 
          ALL_SYMBOLS[(colIndex + rowIndex) % ALL_SYMBOLS.length]
        )
      )
    );
  }, []);

  useEffect(() => {
    const checkKey = async () => {
      const selected = await (window as any).aistudio.hasSelectedApiKey();
      setHasApiKey(selected);
    };
    checkKey();
    return () => {
      if (autoSpinTimeoutRef.current) clearTimeout(autoSpinTimeoutRef.current);
    };
  }, []);

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioService.setMute(nextMuted);
    audioService.playClick();
  };

  const handleSelectKey = async () => {
    audioService.playClick();
    await (window as any).aistudio.openSelectKey();
    setHasApiKey(true);
  };

  const handleRecharge = (amount: number) => {
    setBalance(prev => prev + amount);
    audioService.playWin();
    setShowRecharge(false);
    setShowSettings(false);
  };

  const cycleTier = () => {
    if (isSpinning || freeSpinsLeft > 0 || autoSpinsLeft > 0 || isDisplayingWin) return;
    audioService.playClick();
    const currentIndex = TIER_ORDER.indexOf(currentTier);
    const nextIndex = (currentIndex + 1) % TIER_ORDER.length;
    const nextTier = TIER_ORDER[nextIndex];
    setCurrentTier(nextTier);
    setBetAmount(BET_TIERS[nextTier][0]);
  };

  const changeBet = (delta: number) => {
    if (isSpinning || freeSpinsLeft > 0 || autoSpinsLeft > 0 || isDisplayingWin) return;
    audioService.playClick();
    const options = BET_TIERS[currentTier];
    const currentIndex = options.indexOf(betAmount);
    const nextIndex = Math.min(Math.max(currentIndex + delta, 0), options.length - 1);
    setBetAmount(options[nextIndex]);
  };

  const checkWins = (grid: SymbolType[][], currentBet: number, isFreeSpin: boolean) => {
    const winners = new Map<SymbolType, number>();
    let sessionTotalMultiplier = 0;
    let scatterCount = 0;
    let hasWildInWin = false;
    
    REGULAR_SYMBOLS.forEach(symbol => {
      if (!grid[0].includes(symbol)) return; 
      
      let streak = 1;
      for (let i = 1; i < grid.length; i++) {
        if (grid[i].includes(symbol) || grid[i].includes('wild')) {
          if (grid[i].includes('wild')) hasWildInWin = true;
          streak++;
        } else break;
      }
      if (streak >= 3) {
        winners.set(symbol, streak);
        const base = PAYOUT_BASE[symbol as string];
        let mult = streak === 5 ? base * 12 : streak === 4 ? base * 4 : base;
        sessionTotalMultiplier += mult;
      }
    });

    grid.forEach(col => col.forEach(symbol => symbol === 'scatter' && scatterCount++));
    const sessionWinAmount = Math.floor(sessionTotalMultiplier * currentBet);

    let winType: 'normal' | 'big' | 'super' | 'mega' = 'normal';
    if (sessionTotalMultiplier >= 12) winType = 'mega';
    else if (sessionTotalMultiplier >= 8) winType = 'super';
    else if (sessionTotalMultiplier >= 5) winType = 'big';

    setWinningSymbols(winners);

    const finalizeWin = () => {
      if (scatterCount >= 3) {
        let bonusSpins = scatterCount === 3 ? 8 : (scatterCount === 4 ? 10 : 15);
        setFreeSpinsLeft(prev => prev + bonusSpins);
        audioService.playScatterTrigger();
      }

      if (isFreeSpin) {
        setFreeSpinsLeft(prev => Math.max(0, prev - 1));
      } else {
        if (sessionWinAmount > 0) {
          setBalance(prev => prev + sessionWinAmount);
          if (hasWildInWin) audioService.playWildZap();
        }
      }
      setIsDisplayingWin(false);
      setTimeout(() => setWinMessage(prev => ({ ...prev, text: null, type: 'normal' })), 1000);
    };

    if (sessionWinAmount > 0) {
      if (isFreeSpin) {
        setFreeSpinAccumulatedWin(prev => {
          const newTotal = prev + sessionWinAmount;
          setTotalWin(newTotal);
          return newTotal;
        });
      } else {
        setTotalWin(sessionWinAmount);
      }
      
      audioService.playWin();

      if (winType !== 'normal') {
        setIsDisplayingWin(true);
        setWinMessage({ 
            text: `${winType.toUpperCase()} WIN!`, 
            type: winType,
            amount: sessionWinAmount
        });
        
        setTimeout(() => {
          finalizeWin();
        }, 3500);
      } else {
        finalizeWin();
      }
    } else {
      if (scatterCount >= 3) {
          let bonusSpins = scatterCount === 3 ? 8 : (scatterCount === 4 ? 10 : 15);
          setFreeSpinsLeft(prev => prev + bonusSpins);
          audioService.playScatterTrigger();
      }
      if (isFreeSpin) setFreeSpinsLeft(prev => Math.max(0, prev - 1));
      setIsDisplayingWin(false);
      setWinMessage({ text: null, type: 'normal' });
    }
  };

  const spin = useCallback(() => {
    if (isSpinning || isEnhancing || isDisplayingWin || showRecharge || showSettings) return;
    
    if (showFreeSpinSummary) {
      setShowFreeSpinSummary(false);
      setFreeSpinAccumulatedWin(0);
      setTotalWin(0);
      setWasInFreeSpins(false);
      setWinMessage({ text: null, type: 'normal' });
    }

    const isFreeSpinSession = freeSpinsLeft > 0;
    if (!isFreeSpinSession && balance < betAmount) { 
        setShowRecharge(true); 
        setAutoSpinsLeft(0);
        return; 
    }

    audioService.playSpin();
    setIsSpinning(true);
    setWinningSymbols(new Map());
    
    if (!isFreeSpinSession) {
      setTotalWin(0);
      setBalance(prev => prev - betAmount);
      if (autoSpinsLeft > 0) setAutoSpinsLeft(prev => prev - 1);
      setWasInFreeSpins(false);
    } else {
      setWasInFreeSpins(true);
    }
    
    setWinMessage({ text: null, type: 'normal' });

    setTimeout(() => {
      let scatterCountToPlace = 0;

      if (!isFreeSpinSession) {
        const triggerChance = Math.random();
        const threshold = 0.08; 
        
        if (triggerChance < threshold) {
          const dice = Math.random();
          if (dice < 0.6) scatterCountToPlace = 3;
          else if (dice < 0.9) scatterCountToPlace = 4;
          else scatterCountToPlace = 5;
        } else {
          const dice = Math.random();
          if (dice < 0.7) scatterCountToPlace = 0;
          else if (dice < 0.9) scatterCountToPlace = 1;
          else scatterCountToPlace = 2;
        }
      }

      let newResults: SymbolType[][] = Array.from({ length: GRID_COLS }, () => []);
      for (let c = 0; c < GRID_COLS; c++) {
        for (let r = 0; r < GRID_ROWS; r++) {
          const pool = c === 0 ? REGULAR_SYMBOLS : NON_SCATTER_SYMBOLS;
          newResults[c][r] = pool[Math.floor(Math.random() * pool.length)];
        }
      }

      if (scatterCountToPlace > 0) {
        const availablePositions: [number, number][] = [];
        for (let c = 0; c < GRID_COLS; c++) {
          for (let r = 0; r < GRID_ROWS; r++) {
            availablePositions.push([c, r]);
          }
        }
        for (let i = availablePositions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [availablePositions[i], availablePositions[j]] = [availablePositions[j], availablePositions[i]];
        }
        for (let i = 0; i < scatterCountToPlace; i++) {
          const [c, r] = availablePositions[i];
          newResults[c][r] = 'scatter';
        }
      }

      setResults(newResults);
      setIsSpinning(false);
      audioService.playLand();
      checkWins(newResults, betAmount, isFreeSpinSession);
    }, 1200);
  }, [isSpinning, isEnhancing, isDisplayingWin, freeSpinsLeft, balance, betAmount, showRecharge, autoSpinsLeft, showSettings, showFreeSpinSummary]);

  useEffect(() => {
    if (!isSpinning && !isDisplayingWin) {
      if (freeSpinsLeft > 0) {
        autoSpinTimeoutRef.current = window.setTimeout(() => spin(), 1500);
      } else if (wasInFreeSpins) {
        setShowFreeSpinSummary(true);
        setBalance(prev => prev + freeSpinAccumulatedWin);
        setWinMessage({ text: `TOTAL WIN: ${freeSpinAccumulatedWin.toLocaleString()}`, type: 'mega' });
        audioService.playWin();
        setWasInFreeSpins(false);
      } else if (autoSpinsLeft > 0) {
        autoSpinTimeoutRef.current = window.setTimeout(() => spin(), 1500);
      }
    }
    return () => {
        if (autoSpinTimeoutRef.current) clearTimeout(autoSpinTimeoutRef.current);
    }
  }, [isSpinning, isDisplayingWin, freeSpinsLeft, autoSpinsLeft, spin, wasInFreeSpins, freeSpinAccumulatedWin]);

  const startAutoSpin = (count: number) => {
    audioService.playClick();
    setAutoSpinsLeft(count);
    setShowAutoOptions(false);
    if (!isSpinning && !isDisplayingWin) spin();
  };

  const stopAutoSpin = () => {
    audioService.playClick();
    setAutoSpinsLeft(0);
  };

  const generatePremiumImages = async () => {
    audioService.playClick();
    setShowSettings(false);
    if (!hasApiKey) await handleSelectKey();
    setIsEnhancing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const newImageMap = { ...imageMap };
      for (const symbol of ALL_SYMBOLS) {
        let prompt = `Luxurious casino slot icon for ${symbol}, high detail, vibrant, transparent bg, vector.`;
        if (symbol === 'buffalo') {
          prompt = "Luxurious casino slot icon of a majestic African Cape Buffalo, front view with massive horns. Cinematic lighting with deep purple and golden hues. Luxurious, high detail, vibrant, transparent background, vector style.";
        }

        const response = await ai.models.generateContent({
          model: 'gemini-3-pro-image-preview',
          contents: { parts: [{ text: prompt }] },
        });
        const imgPart = response.candidates[0].content.parts.find(p => p.inlineData);
        if (imgPart) {
          newImageMap[symbol] = `data:image/png;base64,${imgPart.inlineData.data}`;
          setImageMap({ ...newImageMap });
        }
      }
    } catch (e) { console.error(e); }
    finally { setIsEnhancing(false); }
  };

  const getStatusText = () => {
    if (freeSpinsLeft > 0) return `FREE SPINS: ${freeSpinsLeft}`;
    if (isSpinning) return 'SPINNING...';
    if (showFreeSpinSummary) return 'CONGRATS!';
    if (winMessage.text) return winMessage.text;
    if (totalWin > 0) return 'WINNER!';
    if (autoSpinsLeft > 0) return `AUTO: ${autoSpinsLeft}`;
    return 'READY';
  };

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-between p-1 overflow-hidden select-none relative">
      <div className="absolute top-4 right-4 z-50">
         <button 
           onClick={() => { audioService.playClick(); setShowSettings(true); }}
           className="w-12 h-12 bg-gradient-to-b from-[#8b0000] to-[#4a0000] border-2 border-[#fb8c00] rounded-full flex items-center justify-center text-white shadow-xl hover:brightness-110 active:scale-90 transition-all"
         >
           <span className="text-2xl drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">⚙️</span>
         </button>
      </div>

      <header className="w-[85%] max-w-4xl h-[12%] mt-1 flex items-center justify-center relative">
         <div className="w-full h-full bg-gradient-to-b from-[#8b0000] to-[#4a0000] border-t-2 border-l-2 border-r-2 border-[#fb8c00] rounded-t-[40px] flex items-center justify-around px-8 shadow-2xl relative">
            <div className="flex flex-col items-center">
                <span className="gold-text casino-font text-[10px] tracking-widest font-black">CREDIT</span>
                <span className="text-white heading-font text-xl drop-shadow-md">{balance.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div className="flex flex-col items-center border-l border-r border-[#fb8c00]/30 px-10">
                <span className="gold-text casino-font text-[10px] tracking-widest font-black">BET</span>
                <span className="text-white heading-font text-xl drop-shadow-md">{betAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div className="flex flex-col items-center">
                <span className="gold-text casino-font text-[10px] tracking-widest font-black">WIN</span>
                <span className="text-white heading-font text-xl drop-shadow-md">{totalWin.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
         </div>
      </header>

      <main className="flex-grow w-full max-w-5xl h-[65%] flex items-center justify-center px-4">
        <div className="relative w-full h-full">
           <SlotFrame columns={results} isSpinning={isSpinning} imageMap={imageMap} winningSymbols={winningSymbols} rowCount={GRID_ROWS} />
           
           {isDisplayingWin && winMessage.text && (winMessage.type === 'big' || winMessage.type === 'super' || winMessage.type === 'mega') && (
             <div className="absolute inset-0 flex items-center justify-center z-[60] pointer-events-none">
                <div className={`
                    heading-font p-12 rounded-[4rem] border-8 backdrop-blur-xl animate-win flex flex-col items-center justify-center text-center
                    ${winMessage.type === 'mega' ? 'text-purple-400 bg-purple-950/90 border-purple-500 shadow-[0_0_150px_purple]' : ''}
                    ${winMessage.type === 'super' ? 'text-red-400 bg-red-950/90 border-red-500 shadow-[0_0_150px_red]' : ''}
                    ${winMessage.type === 'big' ? 'text-orange-400 bg-orange-950/90 border-orange-500 shadow-[0_0_150px_orange]' : ''}
                `}>
                   <span className="text-4xl drop-shadow-[0_4px_10px_rgba(0,0,0,1)] uppercase tracking-[0.2em] mb-4">
                     {winMessage.type} WIN!
                   </span>
                   <span className="text-7xl drop-shadow-[0_6px_20px_rgba(0,0,0,1)] text-white italic">
                     {winMessage.amount?.toLocaleString()} <span className="text-2xl not-italic opacity-80">Ks</span>
                   </span>
                </div>
             </div>
           )}

           {showFreeSpinSummary && (
             <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none">
                <div className="heading-font text-5xl text-yellow-400 drop-shadow-[0_0_30px_rgba(255,215,0,0.8)] animate-win bg-black/80 px-10 py-8 rounded-[2.5rem] border-4 border-yellow-500 backdrop-blur-lg text-center flex flex-col items-center gap-3">
                   <span className="text-2xl text-white opacity-90 uppercase tracking-[0.3em] mb-2">Session Complete</span>
                   <span className="drop-shadow-[0_4px_10px_rgba(0,0,0,1)]">{winMessage.text}</span>
                   <button onClick={() => { audioService.playClick(); setShowFreeSpinSummary(false); setTotalWin(0); }} className="mt-6 pointer-events-auto bg-gradient-to-r from-green-500 to-green-700 text-white text-lg font-black tracking-widest px-10 py-3 rounded-full border-2 border-white/40 hover:brightness-125 transition-all active:scale-95 shadow-xl">
                      CONTINUE
                   </button>
                </div>
             </div>
           )}
        </div>
      </main>

      <footer className="w-full h-[22%] bg-[#1a0f0a] border-t-2 border-[#fb8c00] flex items-center justify-between px-6 shadow-[0_-10px_30px_rgba(0,0,0,0.8)] relative">
        {/* SECTION 1: BET MULTIPLIER */}
        <div className="flex flex-col items-center shrink-0">
           <span className="gold-text text-[9px] font-black casino-font uppercase mb-1">Multiplier</span>
           <div className="flex items-center bg-black/60 border border-amber-900 p-1 rounded-md">
               <button onClick={() => changeBet(-1)} className="w-8 h-8 bg-gradient-to-b from-zinc-700 to-zinc-900 border border-amber-600 rounded text-amber-500 font-black text-lg active:scale-95 shadow-md">-</button>
               <div className="w-16 text-center text-white heading-font text-lg">{betAmount.toFixed(0)}</div>
               <button onClick={() => changeBet(1)} className="w-8 h-8 bg-gradient-to-b from-zinc-700 to-zinc-900 border border-amber-600 rounded text-amber-500 font-black text-lg active:scale-95 shadow-md">+</button>
           </div>
        </div>

        {/* SECTION 2: CONSOLIDATED DENOMINATION (BETWEEN MULTIPLIER AND READY BAR) */}
        <div className="mx-4 shrink-0">
             <button
                onClick={cycleTier}
                disabled={isSpinning || freeSpinsLeft > 0 || autoSpinsLeft > 0 || isDisplayingWin}
                className="group relative flex flex-col items-center justify-center w-20 h-14 rounded-2xl bg-gradient-to-b from-zinc-800 to-black border-2 border-[#fb8c00]/60 hover:border-[#fb8c00] hover:shadow-[0_0_15px_rgba(251,140,0,0.3)] transition-all active:scale-95 overflow-hidden"
             >
                <span className="gold-text text-[8px] font-black casino-font uppercase tracking-tighter opacity-70 group-hover:opacity-100 transition-opacity">Denom</span>
                <span className="text-[#fb8c00] heading-font text-xl leading-none">{currentTier}</span>
                <div className="absolute bottom-0 inset-x-0 h-1 bg-[#fb8c00]/10 group-hover:bg-[#fb8c00]/30 transition-colors"></div>
             </button>
        </div>

        {/* SECTION 3: STATUS (READY) BAR */}
        <div className="flex-grow h-12 bg-black border-2 border-[#fb8c00]/50 rounded-lg flex items-center justify-center shadow-inner relative overflow-hidden">
            <span className={`heading-font text-xl tracking-[0.2em] animate-pulse uppercase transition-colors duration-500
                ${winMessage.type === 'mega' ? 'text-purple-400' : ''}
                ${winMessage.type === 'super' ? 'text-red-400' : ''}
                ${winMessage.type === 'big' ? 'text-orange-400' : ''}
                ${winMessage.type === 'normal' ? 'text-[#00e5ff]' : ''}
            `}>
                {getStatusText()}
            </span>
        </div>

        {/* SECTION 4: AUTO & SPIN */}
        <div className="flex items-center gap-3 ml-4 shrink-0 relative">
            <div className="relative">
                {showAutoOptions && (
                   <div className="absolute bottom-full mb-4 right-0 bg-[#1a0f0a] border-2 border-[#fb8c00] rounded-xl p-2 flex flex-col gap-2 shadow-2xl z-[100] animate-slide-up min-w-[80px]">
                      {AUTO_OPTIONS.map(opt => (
                        <button key={opt} onClick={() => startAutoSpin(opt)} className="w-full py-2 px-4 rounded bg-zinc-800 text-white heading-font text-sm hover:bg-[#fb8c00] transition-colors">
                            {opt}
                        </button>
                      ))}
                      <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[10px] border-t-[#fb8c00] absolute top-full right-4"></div>
                   </div>
                )}
                <button 
                  onClick={autoSpinsLeft > 0 ? stopAutoSpin : () => setShowAutoOptions(!showAutoOptions)}
                  className={`w-14 h-14 rounded-full border-2 heading-font text-xs flex items-center justify-center transition-all shadow-lg active:scale-90 
                    ${autoSpinsLeft > 0 ? 'bg-red-700 border-red-400 text-white animate-pulse' : 'bg-zinc-800 border-amber-600 text-amber-500'}`}
                >
                    {autoSpinsLeft > 0 ? 'STOP' : 'AUTO'}
                </button>
            </div>

            <button
                onClick={spin}
                disabled={isSpinning || isEnhancing || freeSpinsLeft > 0 || isDisplayingWin}
                className={`
                  w-32 h-14 rounded-xl border-t-4 border-white/30 heading-font text-2xl shadow-[0_10px_20px_rgba(0,0,0,0.4)] transition-all transform active:translate-y-1 active:shadow-none
                  ${isSpinning || isEnhancing || freeSpinsLeft > 0 || isDisplayingWin
                    ? 'bg-zinc-700 text-zinc-500 border-zinc-800'
                    : 'bg-gradient-to-b from-green-400 to-green-700 text-white hover:brightness-110 shadow-[0_4px_0_#064e3b]'}
                `}
            >
                SPIN
            </button>
        </div>
      </footer>

      {showSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-slide-up">
           <div className="bg-gradient-to-b from-[#2a1a1a] to-[#0a0503] border-4 border-[#fb8c00] rounded-[2rem] w-full max-w-2xl max-h-[90vh] shadow-[0_0_100px_rgba(251,140,0,0.4)] relative flex flex-col">
              <button onClick={() => setShowSettings(false)} className="absolute top-4 right-6 text-zinc-500 text-3xl hover:text-white z-10">×</button>
              <div className="p-8 pb-4 flex-shrink-0">
                  <h2 className="heading-font text-2xl text-[#fb8c00] text-center uppercase tracking-widest font-black">Settings & Paytable</h2>
              </div>
              <div className="flex-grow overflow-y-auto px-8 py-4 custom-scrollbar">
                  <div className="mb-8">
                      <h3 className="gold-text casino-font text-sm font-black mb-4 border-b border-[#fb8c00]/30 pb-1">Symbol Payouts (Current Bet: {betAmount} Ks)</h3>
                      <div className="grid grid-cols-1 gap-2">
                          {REGULAR_SYMBOLS.map(symbol => {
                              const base = PAYOUT_BASE[symbol];
                              return (
                                  <div key={symbol} className="flex items-center justify-between p-3 bg-zinc-900/60 rounded-lg border border-amber-900/30">
                                      <div className="flex items-center gap-4 w-1/3">
                                          <span className="text-2xl drop-shadow-sm">{SYMBOL_LABELS[symbol].split(' ')[0]}</span>
                                          <span className="text-white heading-font text-xs uppercase tracking-tighter opacity-70">{SYMBOL_LABELS[symbol].split(' ').slice(1).join(' ')}</span>
                                      </div>
                                      <div className="flex flex-grow justify-around items-center text-[10px] heading-font tracking-wide">
                                          <div className="flex flex-col items-center">
                                              <span className="text-zinc-500 uppercase text-[8px]">3x</span>
                                              <span className="text-yellow-600">{(base * betAmount).toLocaleString()} Ks</span>
                                          </div>
                                          <div className="flex flex-col items-center">
                                              <span className="text-zinc-500 uppercase text-[8px]">4x</span>
                                              <span className="text-yellow-500">{(base * 4 * betAmount).toLocaleString()} Ks</span>
                                          </div>
                                          <div className="flex flex-col items-center">
                                              <span className="text-zinc-400 uppercase text-[8px]">5x</span>
                                              <span className="text-yellow-400">{(base * 12 * betAmount).toLocaleString()} Ks</span>
                                          </div>
                                      </div>
                                  </div>
                              );
                          })}
                      </div>
                  </div>
                  <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-3 gap-3">
                          <button onClick={toggleMute} className="flex flex-col items-center gap-2 p-4 bg-zinc-900 border border-amber-900 rounded-xl hover:border-[#fb8c00] transition-all">
                             <span className="text-2xl">{isMuted ? '🔇' : '🔊'}</span>
                             <span className="heading-font text-[10px] text-zinc-400 uppercase">Audio</span>
                          </button>
                          <button onClick={generatePremiumImages} className="flex flex-col items-center gap-2 p-4 bg-zinc-900 border border-amber-900 rounded-xl hover:border-[#fb8c00] transition-all">
                             <span className="text-2xl">✨</span>
                             <span className="heading-font text-[10px] text-zinc-400 uppercase">Graphics</span>
                          </button>
                          <button onClick={() => { setShowRecharge(true); setShowSettings(false); }} className="flex flex-col items-center gap-2 p-4 bg-zinc-900 border border-amber-900 rounded-xl hover:border-[#fb8c00] transition-all">
                             <span className="text-2xl">💰</span>
                             <span className="heading-font text-[10px] text-zinc-400 uppercase">Top-up</span>
                          </button>
                      </div>
                  </div>
              </div>
              <div className="p-8 pt-4 flex-shrink-0">
                  <button onClick={() => setShowSettings(false)} className="w-full py-4 bg-gradient-to-b from-green-500 to-green-800 text-white heading-font rounded-xl shadow-lg active:scale-95 text-lg">BACK TO GAME</button>
              </div>
           </div>
        </div>
      )}

      {showRecharge && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="bg-gradient-to-b from-[#2a1a1a] to-[#0a0503] border-4 border-[#fb8c00] p-8 rounded-[2rem] w-full max-w-lg shadow-[0_0_100px_rgba(251,140,0,0.5)]">
            <h2 className="heading-font text-3xl text-[#fb8c00] text-center uppercase tracking-widest font-black mb-6">Top Up Credit</h2>
            <div className="grid grid-cols-2 gap-4">
              {RECHARGE_AMOUNTS.map(amt => (
                <button key={amt} onClick={() => handleRecharge(amt)} className="p-4 bg-zinc-900 border border-amber-900 text-white rounded-xl heading-font text-lg hover:border-[#fb8c00] active:scale-95 transition-all shadow-lg">
                  {amt.toLocaleString()} Ks
                </button>
              ))}
            </div>
            <button onClick={() => setShowRecharge(false)} className="mt-8 w-full text-zinc-500 hover:text-white uppercase font-bold py-3 rounded-full bg-zinc-950 border border-zinc-800">Close</button>
          </div>
        </div>
      )}

      {isEnhancing && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 backdrop-blur-xl">
          <div className="flex flex-col items-center gap-6">
            <div className="w-16 h-16 border-4 border-[#fb8c00] border-t-transparent rounded-full animate-spin"></div>
            <span className="heading-font text-[#fb8c00] text-2xl tracking-widest animate-pulse">UPGRADING GRAPHICS...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
