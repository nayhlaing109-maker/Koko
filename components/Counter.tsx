
import React from 'react';
import { SymbolType } from '../types';

interface CounterProps {
  symbol: SymbolType;
  imageUrl?: string;
  isWinner?: boolean;
}

const Counter: React.FC<CounterProps> = ({ symbol, imageUrl, isWinner }) => {
  const isAnimal = ['buffalo', 'deer', 'elephant', 'lion', 'zebra'].includes(symbol);

  // Precision styling based on the provided screenshot colors
  const symbolConfig: Record<string, { label: string; color: string; bg: string; border: string; decoration?: string }> = {
    '9': { label: '9', color: 'text-[#4caf50]', bg: 'bg-transparent', border: 'border-transparent' },
    '10': { label: '10', color: 'text-[#f44336]', bg: 'bg-transparent', border: 'border-transparent' },
    jack: { label: 'J', color: 'text-[#2196f3]', bg: 'bg-transparent', border: 'border-transparent', decoration: '⚜️' },
    queen: { label: 'Q', color: 'text-[#ffeb3b]', bg: 'bg-transparent', border: 'border-transparent', decoration: '💍' },
    king: { label: 'K', color: 'text-[#ff9800]', bg: 'bg-transparent', border: 'border-transparent', decoration: '👑' },
    ace: { label: 'A', color: 'text-[#e91e63]', bg: 'bg-transparent', border: 'border-transparent', decoration: '💎' },
    
    // Buffalo updated to match Purple/Gold majestic theme from user image
    buffalo: { label: '🦬', color: 'text-white', bg: 'bg-gradient-to-br from-[#4a044e] via-[#701a75] to-[#fbbf24]', border: 'border-[#fbbf24]' },
    lion: { label: '🦁', color: '', bg: 'bg-gradient-to-b from-[#ef5350] to-[#b71c1c]', border: 'border-red-500' },
    zebra: { label: '🦓', color: '', bg: 'bg-gradient-to-b from-[#ab47bc] to-[#4a148c]', border: 'border-purple-500' },
    elephant: { label: '🐘', color: '', bg: 'bg-gradient-to-b from-[#66bb6a] to-[#1b5e20]', border: 'border-green-500' },
    deer: { label: '🦌', color: '', bg: 'bg-gradient-to-b from-[#42a5f5] to-[#0d47a1]', border: 'border-blue-500' },
    
    scatter: { label: '⭐', color: 'text-yellow-400', bg: 'bg-gradient-to-b from-yellow-500 to-amber-950', border: 'border-yellow-300' },
    wild: { label: 'WILD', color: 'text-white font-black', bg: 'bg-gradient-to-b from-blue-500 to-indigo-900', border: 'border-blue-300' },
  };

  const config = symbolConfig[symbol] || symbolConfig['9'];

  return (
    <div className={`relative w-full h-full flex items-center justify-center p-1 ${isWinner ? 'animate-win' : ''}`}>
      <div
        className={`
          relative w-[95%] h-[95%] flex items-center justify-center
          transition-all duration-300
          ${isAnimal || symbol === 'scatter' || symbol === 'wild' 
            ? 'rounded-[100%/115%] border-[2px] shadow-[0_4px_8px_rgba(0,0,0,0.5)]' 
            : 'rounded-lg'}
          ${config.bg} ${isWinner ? 'border-yellow-300 scale-110 brightness-125 z-10' : config.border}
          overflow-hidden
        `}
      >
        {/* Glossy Reflection overlay */}
        {(isAnimal || symbol === 'scatter' || symbol === 'wild') && (
           <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-white/30 pointer-events-none"></div>
        )}

        {imageUrl ? (
          <img 
            src={imageUrl} 
            alt={symbol} 
            className="w-[85%] h-[85%] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
          />
        ) : (
          <div className="relative flex flex-col items-center justify-center">
            <span 
              className={`
                casino-font ${config.color || 'text-white'} 
                ${symbol === 'wild' ? 'text-xs' : isAnimal || symbol === 'scatter' ? 'text-4xl' : 'text-5xl'}
                drop-shadow-[2px_2px_0px_rgba(0,0,0,0.8)]
                select-none font-bold italic tracking-tighter
              `}
            >
              {config.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default Counter;
