import { PieceRenderObject } from 'react-chessboard';

const PIECE_CODES = [
  'wK',
  'wQ',
  'wR',
  'wB',
  'wN',
  'wP',
  'bK',
  'bQ',
  'bR',
  'bB',
  'bN',
  'bP',
] as const;

export const CUSTOM_CHESS_PIECES: PieceRenderObject = PIECE_CODES.reduce<PieceRenderObject>(
  (acc, code) => {
    acc[code] = (props) => (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2%',
          ...props?.svgStyle,
        }}
      >
        <img
          src={`/pieces/${code}.png`}
          alt={code}
          draggable={false}
          className={
            code.startsWith('w')
              ? 'chess-piece-img chess-piece-white'
              : 'chess-piece-img'
          }
        />
      </div>
    );
    return acc;
  },
  {}
);
