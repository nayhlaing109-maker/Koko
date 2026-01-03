
import React from 'react';
import { SymbolType } from '../types';
import Counter from './Counter';

interface SlotFrameProps {
  columns: SymbolType[][];
  isSpinning: boolean;
  imageMap: Record<string, string>;
  winningSymbols: Map<SymbolType, number>;
  rowCount: number;
}

const Reel: React.FC<{ 
  symbols: SymbolType[]; 
  spinning: boolean; 
  delay: number; 
  imageMap: Record<string, string>;
  winners: Map<SymbolType, number>;
  colIndex: number;
  rowCount: number;
}> = ({ symbols, spinning, delay, imageMap, winners, colIndex, rowCount }) => {
  
  const isWinningInThisReel = (symbolInSlot: SymbolType) => {
    if (symbolInSlot === 'scatter') return winners.has('scatter');
    if (symbolInSlot === 'wild') {
      let anyWinCoversThisReel = false;
      winners.forEach((streakLength, sym) => {
        if (sym !== 'scatter' && colIndex < streakLength) anyWinCoversThisReel = true;
      });
      return anyWinCoversThisReel;
    }
    const streakLength = winners.get(symbolInSlot);
    return streakLength !== undefined && colIndex < streakLength;
  };

  return (
    <div className="flex-1 h-full bg-[#fdf5e6] border-r border-[#8b4513]/40 relative overflow-hidden last:border-r-0">
      <div 
        className={`flex flex-col h-full transition-all duration-[2000ms] ${spinning ? 'animate-reel-scroll' : ''}`}
        style={{ animationDelay: `${delay}ms` }}
      >
        {[...symbols, ...symbols, ...symbols].map((symbol, i) => (
          <div 
            key={i} 
            className="w-full flex-shrink-0 flex items-center justify-center"
            style={{ height: `${100 / rowCount}%` }}
          >
            <Counter 
              symbol={symbol} 
              imageUrl={imageMap[symbol]} 
              isWinner={!spinning && isWinningInThisReel(symbol)} 
            />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-black/30 to-transparent pointer-events-none z-10"></div>
      <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/30 to-transparent pointer-events-none z-10"></div>
    </div>
  );
};

const SlotFrame: React.FC<SlotFrameProps> = ({ columns, isSpinning, imageMap, winningSymbols, rowCount }) => {
  return (
    <div className="relative flex items-center w-full h-full p-2">
      {/* Golden Pillar Sidebars - Text removed for cleaner look */}
      <div className="h-full w-8 bg-gradient-to-r from-[#d4af37] via-[#f9d423] to-[#8b6508] border-2 border-[#5c4033] flex items-center justify-center rounded-l-md shadow-2xl relative overflow-hidden">
        <div className="absolute inset-0 bg-white/10 mix-blend-overlay"></div>
      </div>

      {/* Main Grid Area */}
      <div className="relative flex-grow h-full bg-[#8b4513] p-[3px] shadow-[inset_0_0_20px_rgba(0,0,0,0.8)]">
        <div className="flex w-full h-full border-[1px] border-[#fb8c00]/50 overflow-hidden">
          {columns.map((col, i) => (
            <Reel 
              key={i} 
              symbols={col} 
              spinning={isSpinning} 
              delay={i * 80} 
              imageMap={imageMap}
              winners={winningSymbols}
              colIndex={i}
              rowCount={rowCount}
            />
          ))}
        </div>
      </div>

      {/* Right Golden Pillar - Text removed for cleaner look */}
      <div className="h-full w-8 bg-gradient-to-l from-[#d4af37] via-[#f9d423] to-[#8b6508] border-2 border-[#5c4033] flex items-center justify-center rounded-r-md shadow-2xl relative overflow-hidden">
        <div className="absolute inset-0 bg-white/10 mix-blend-overlay"></div>
      </div>

      {/* Decorative Golden Trim Top/Bottom */}
      <div className="absolute -top-1 inset-x-4 h-2 bg-[#f9d423] border border-[#8b6508] rounded-full z-20 shadow-lg"></div>
      <div className="absolute -bottom-1 inset-x-4 h-2 bg-[#f9d423] border border-[#8b6508] rounded-full z-20 shadow-lg"></div>
    </div>
  );
};

export default SlotFrame;
