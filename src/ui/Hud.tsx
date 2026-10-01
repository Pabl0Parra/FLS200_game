import type { HudState } from '../game/bus';

export function Hud({ hud, hi }: { hud: HudState; hi: number }) {
  return (
    <div className="hud">
      <div className="hud-hp" aria-label={`Hull ${hud.hp} of ${hud.maxHp}`}>
        {Array.from({ length: hud.maxHp }, (_, i) => (
          <span key={i} className={i < hud.hp ? 'pip on' : 'pip'} />
        ))}
      </div>
      <div className="hud-mid">
        <strong>{hud.score}</strong>
        <small>HI {Math.max(hi, hud.score)}</small>
        <small>LEVEL {hud.level}</small>
      </div>
      <div className="hud-right">
        <span>LASER {hud.laser}</span>
        <span className="meter" aria-label="Dive charge">
          <i style={{ width: `${Math.round(hud.diveCharge * 100)}%` }} />
        </span>
      </div>
    </div>
  );
}
