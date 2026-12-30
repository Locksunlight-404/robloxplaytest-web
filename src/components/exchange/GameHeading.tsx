import type { ReactNode } from "react";
import type { ExchangeGameDTO } from "@/lib/exchange/types";

export function GameHeading({
  game,
  label,
  children,
}: {
  game: ExchangeGameDTO;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <div className="ex-game-top">
      {game.iconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={game.iconUrl} alt="" className="ex-game-icon" />
      ) : (
        <div className="ex-game-icon" />
      )}
      <div className="ex-game-meta">
        {label ? <div className="ex-kicker">{label}</div> : null}
        <h3>{game.title}</h3>
        {children ?? <div className="ex-game-creator">by {game.creatorName}</div>}
      </div>
    </div>
  );
}
