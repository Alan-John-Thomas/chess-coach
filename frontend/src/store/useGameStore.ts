import { create } from 'zustand';
import { Chess } from 'chess.js';
import { GameDetailDto } from '../types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface ActiveVariation {
  baseFen: string;
  uciMoves: string[];
  sanMoves: string[];
  fens: string[];
  stepIndex: number; // 0 = baseFen, 1..uciMoves.length = variation plies
  label: string;
}

export interface GameState {
  // State
  currentGame: GameDetailDto | null;
  moves: string[];
  fens: string[];
  currentMoveIndex: number; // -1 = start position, 0 = after move 1
  currentFen: string;
  orientation: 'white' | 'black';
  activeVariation: ActiveVariation | null;

  // Actions
  setGame: (game: GameDetailDto) => void;
  goToMove: (index: number) => void;
  nextMove: () => void;
  prevMove: () => void;
  firstMove: () => void;
  lastMove: () => void;
  flipBoard: () => void;
  resetGame: () => void;
  loadInput: (raw: string) => { ok: boolean; error?: string };
  makeMove: (from: string, to: string, promotion?: string) => boolean;
  startVariation: (baseFen: string, uciMoves: string[], label?: string) => boolean;
  stepVariation: (stepIndex: number) => void;
  nextVariationStep: () => void;
  prevVariationStep: () => void;
  stopVariation: () => void;
}

// how the store is initialized on startup
// create fn is called with the arrow fn given below and zustand (create fn) will call this arrow fn with its set and get function
export const useGameStore = create<GameState>((set, get) => ({
  currentGame: null,
  moves: [],
  fens: [START_FEN],
  currentMoveIndex: -1,
  currentFen: START_FEN,
  orientation: 'white',
  activeVariation: null,

  // Load a full game from the backend (backend sends gameDetailDto)
  setGame: (game: GameDetailDto) => {
    const fens = game.fens && game.fens.length > 0 ? game.fens : [START_FEN];
    set({
      currentGame: game,
      moves: game.moves || [],
      fens: fens,
      currentMoveIndex: -1,
      currentFen: fens[0] || START_FEN,
      // Default orientation to white unless user played black
      orientation: 'white',
      activeVariation: null,
    });
  },

  // Jump directly to a move index (-1 to moves.length - 1)
  goToMove: (index: number) => {
    const { moves, fens } = get();
    if (index < -1 || index >= moves.length) return;

    // fens[0] is start position; fens[index + 1] is position after moves[index]
    const targetFen = fens[index + 1] || START_FEN;
    set({
      currentMoveIndex: index,
      currentFen: targetFen,
      activeVariation: null,
    });
  },

  // Advance 1 move forward
  nextMove: () => {
    const { currentMoveIndex, moves, goToMove } = get();
    if (currentMoveIndex < moves.length - 1) {
      goToMove(currentMoveIndex + 1);
    }
  },

  // Step 1 move backward
  prevMove: () => {
    const { currentMoveIndex, goToMove } = get();
    if (currentMoveIndex > -1) {
      goToMove(currentMoveIndex - 1);
    }
  },

  // Jump to start of game
  firstMove: () => {
    get().goToMove(-1);
  },

  // Jump to final position of game
  lastMove: () => {
    const { moves, goToMove } = get();
    if (moves.length > 0) {
      goToMove(moves.length - 1);
    }
  },

  // Toggle board perspective
  flipBoard: () => {
    set((state) => ({
      orientation: state.orientation === 'white' ? 'black' : 'white',
    }));
  },

  // Clear active game and reset to standard starting board
  resetGame: () => {
    set({
      currentGame: null,
      moves: [],
      fens: [START_FEN],
      currentMoveIndex: -1,
      currentFen: START_FEN,
      orientation: 'white',
      activeVariation: null,
    });
  },

  // Load raw PGN or FEN directly into the local sandbox board
  loadInput: (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: false, error: 'Paste a PGN or FEN string first.' };

    // Try FEN first (single line with piece placement slashes)
    if (!trimmed.includes('\n') && trimmed.split('/').length === 8) {
      try {
        const fenChess = new Chess(trimmed);
        const canonicalFen = fenChess.fen();
        set({
          currentGame: null,
          moves: [],
          fens: [canonicalFen],
          currentMoveIndex: -1,
          currentFen: canonicalFen,
          orientation: fenChess.turn() === 'b' ? 'black' : 'white',
          activeVariation: null,
        });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Invalid FEN string.' };
      }
    }

    // Try PGN
    try {
      const pgnChess = new Chess();
      pgnChess.loadPgn(trimmed);
      const history = pgnChess.history({ verbose: true });
      if (history.length === 0) {
        return { ok: false, error: 'No valid moves found in PGN.' };
      }
      const replay = new Chess();
      const fens = [replay.fen()];
      const moves: string[] = [];
      for (const mv of history) {
        replay.move(mv.san);
        moves.push(mv.san);
        fens.push(replay.fen());
      }
      set({
        currentGame: null,
        moves,
        fens,
        currentMoveIndex: -1,
        currentFen: fens[0],
        orientation: 'white',
        activeVariation: null,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse as PGN or FEN.' };
    }
  },

  // Execute an interactive piece move on the active board
  makeMove: (from: string, to: string, promotion = 'q') => {
    const { currentGame, currentFen, moves, fens, currentMoveIndex, activeVariation } = get();

    // If exploring a custom "what-if" line over a saved game, extend that overlay instead of mutating PGN
    if (activeVariation && activeVariation.label === 'Custom line') {
      try {
        const baseForStep = activeVariation.fens[activeVariation.stepIndex] || activeVariation.baseFen;
        const chess = new Chess(baseForStep);
        const moveResult = chess.move({ from, to, promotion });
        if (!moveResult) return false;

        const nextUci = `${moveResult.from}${moveResult.to}${moveResult.promotion || ''}`;
        const updatedUci = [...activeVariation.uciMoves.slice(0, activeVariation.stepIndex), nextUci];
        const updatedSan = [...activeVariation.sanMoves.slice(0, activeVariation.stepIndex), moveResult.san];
        const updatedFens = [...activeVariation.fens.slice(0, activeVariation.stepIndex + 1), chess.fen()];

        set({
          activeVariation: {
            ...activeVariation,
            uciMoves: updatedUci,
            sanMoves: updatedSan,
            fens: updatedFens,
            stepIndex: activeVariation.stepIndex + 1,
          },
        });
        return true;
      } catch {
        return false;
      }
    }

    try {
      const chess = new Chess(currentFen);
      const moveResult = chess.move({
        from,
        to,
        promotion,
      });

      // Illegal move attempted
      if (!moveResult) return false;

      const newFen = chess.fen();
      const newMoveSan = moveResult.san;
      const newMoveUci = `${moveResult.from}${moveResult.to}${moveResult.promotion || ''}`;

      // When a saved PGN game is loaded, NEVER overwrite its move list on a custom move
      if (currentGame) {
        const nextGameMove = moves[currentMoveIndex + 1];
        if (nextGameMove && (nextGameMove === newMoveSan || nextGameMove === newMoveUci)) {
          set({
            currentMoveIndex: currentMoveIndex + 1,
            currentFen: fens[currentMoveIndex + 2] || newFen,
            activeVariation: null,
          });
          return true;
        }

        // Open non-destructive Custom line overlay so original PGN stays intact
        set({
          activeVariation: {
            baseFen: currentFen,
            uciMoves: [newMoveUci],
            sanMoves: [newMoveSan],
            fens: [currentFen, newFen],
            stepIndex: 1,
            label: 'Custom line',
          },
        });
        return true;
      }

      // Sandbox board (no saved game): allow normal branching
      const updatedMoves = [...moves.slice(0, currentMoveIndex + 1), newMoveSan];
      const updatedFens = [...fens.slice(0, currentMoveIndex + 2), newFen];
      const newIndex = currentMoveIndex + 1;

      set({
        moves: updatedMoves,
        fens: updatedFens,
        currentMoveIndex: newIndex,
        currentFen: newFen,
        activeVariation: null,
      });

      return true;
    } catch {
      return false;
    }
  },

  // Temporarily overlay an engine/coach UCI variation onto the board without overwriting game history
  startVariation: (baseFen: string, uciMoves: string[], label = 'Coach Variation') => {
    if (!baseFen || uciMoves.length === 0) return false;

    try {
      const chess = new Chess(baseFen);
      const variationFens = [baseFen];
      const sanMoves: string[] = [];

      for (const uci of uciMoves) {
        if (uci.length < 4) break;
        const move = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        if (!move) break;
        sanMoves.push(move.san);
        variationFens.push(chess.fen());
      }

      if (sanMoves.length === 0) return false;

      set({
        activeVariation: {
          baseFen,
          uciMoves: uciMoves.slice(0, sanMoves.length),
          sanMoves,
          fens: variationFens,
          stepIndex: 0,
          label,
        },
      });
      return true;
    } catch {
      return false;
    }
  },

  stepVariation: (stepIndex: number) => {
    const { activeVariation } = get();
    if (!activeVariation) return;
    const clamped = Math.max(0, Math.min(activeVariation.fens.length - 1, stepIndex));
    set({
      activeVariation: {
        ...activeVariation,
        stepIndex: clamped,
      },
    });
  },

  nextVariationStep: () => {
    const { activeVariation, stepVariation } = get();
    if (!activeVariation) return;
    if (activeVariation.stepIndex < activeVariation.fens.length - 1) {
      stepVariation(activeVariation.stepIndex + 1);
    }
  },

  prevVariationStep: () => {
    const { activeVariation, stepVariation } = get();
    if (!activeVariation) return;
    if (activeVariation.stepIndex > 0) {
      stepVariation(activeVariation.stepIndex - 1);
    }
  },

  stopVariation: () => {
    set({ activeVariation: null });
  },
}));