
export interface MathChallenge {
  question: string;
  targetCount: number;
  explanation: string;
  type: 'addition' | 'subtraction' | 'counting' | 'subitizing';
}

export type SymbolType = 'buffalo' | 'deer' | 'elephant' | 'lion' | 'zebra' | '9' | '10' | 'jack' | 'queen' | 'king' | 'ace' | 'scatter' | 'wild';

export interface Slot {
  id: number;
  filled: boolean;
  symbol: SymbolType;
}
