import { Chess } from 'chess.js';

/**
 * Formats PGN player names such as "Abdusattorov,Nodirbek" into "Nodirbek Abdusattorov".
 */
export function formatPlayerName(raw: string | null | undefined, fallback: string): string {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      return `${parts[1]} ${parts[0]}`;
    }
  }
  return trimmed;
}

/**
 * Normalizes backend chesslib enum strings (WHITE_WON, BLACK_WON, DRAW) into standard chess results.
 */
export function formatResultLabel(result: string | null | undefined): string {
  if (!result) return '*';
  switch (result.toUpperCase()) {
    case 'WHITE_WON':
    case '1-0':
      return '1–0';
    case 'BLACK_WON':
    case '0-1':
      return '0–1';
    case 'DRAW':
    case '1/2-1/2':
      return '½–½';
    default:
      return result;
  }
}

export function isWhiteWin(result: string | null | undefined): boolean {
  const r = result?.toUpperCase();
  return r === 'WHITE_WON' || r === '1-0';
}

export function isBlackWin(result: string | null | undefined): boolean {
  const r = result?.toUpperCase();
  return r === 'BLACK_WON' || r === '0-1';
}

/**
 * Converts a single move (LAN like "e2e4" or SAN like "Nf3") into crisp SAN using the pre-move FEN.
 */
export function toSanMove(preMoveFen: string | undefined, rawMove: string | undefined): string {
  if (!rawMove) return '';
  if (!preMoveFen) return rawMove;
  try {
    const chess = new Chess(preMoveFen);
    const played =
      rawMove.length >= 4 && /^[a-h][1-8][a-h][1-8]/.test(rawMove)
        ? chess.move({
            from: rawMove.slice(0, 2),
            to: rawMove.slice(2, 4),
            promotion: rawMove[4] || 'q',
          })
        : chess.move(rawMove);
    return played ? played.san : rawMove;
  } catch {
    return rawMove;
  }
}
