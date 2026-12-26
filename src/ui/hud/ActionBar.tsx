import type {
  BuffSlotVm,
  CooldownVm,
  HudVm,
  SkillSlotVm,
} from "../../view-models/hudVm.ts";
import { AutoAimButton } from "./AutoAimButton.tsx";
import { pointerAction } from "./keepFocus.ts";

export interface ActionHandlers {
  readonly onDash: () => void;
  readonly onBuff: (slot: 0 | 1) => void;
}

function Cooldown({ cooldown }: { cooldown: Readonly<CooldownVm> }) {
  if (cooldown.seconds <= 0) return null;
  return (
    <span class="cooldown" style={{ "--ratio": cooldown.ratio }}>
      {cooldown.seconds}
    </span>
  );
}

function SkillIndicator({ slot }: { slot: Readonly<SkillSlotVm> }) {
  if (slot.skillId === null) {
    return <li class="hud-skill empty">—</li>;
  }
  return (
    <li
      class={`hud-skill element-${slot.elementId}`}
      title={slot.name}
      aria-label={slot.name}
    >
      <span>{slot.glyph}</span>
      <small class="skill-level">{slot.level}</small>
      {slot.variant && <small class="skill-variant">{slot.variant}</small>}
      <Cooldown cooldown={slot} />
    </li>
  );
}

function BuffButton({
  slot,
  keyName,
  onPress,
}: {
  slot: Readonly<BuffSlotVm>;
  keyName: string | null;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      class={`hud-buff element-${slot.elementId}`}
      disabled={slot.skillId === null}
      aria-label={slot.name || "Buff trống"}
      {...pointerAction(onPress)}
    >
      {slot.activeSeconds > 0 && (
        <span class="buff-arc" style={{ "--active": slot.activeRatio }} />
      )}
      <span>{slot.glyph || "—"}</span>
      {keyName && <kbd>{keyName}</kbd>}
      <Cooldown cooldown={slot} />
    </button>
  );
}

export function ActionBar({
  hud,
  touch,
  onDash,
  onBuff,
  onToggleAutoAim,
}: ActionHandlers & {
  hud: Readonly<HudVm>;
  touch: boolean;
  onToggleAutoAim: () => void;
}) {
  const [first, second] = hud.buffs;
  return (
    <div class={`hud-actions ${touch ? "touch" : "desktop"}`}>
      <ul class="hud-skills">
        {hud.skills.map((slot, index) => (
          <SkillIndicator key={index} slot={slot} />
        ))}
      </ul>
      <div class="hud-cluster">
        {first && (
          <BuffButton
            slot={first}
            keyName={touch ? null : "Q"}
            onPress={() => onBuff(0)}
          />
        )}
        {second && (
          <BuffButton
            slot={second}
            keyName={touch ? null : "E"}
            onPress={() => onBuff(1)}
          />
        )}
        <button type="button" class="hud-dash" {...pointerAction(onDash)}>
          <span>Lướt</span>
          {!touch && <kbd>Space</kbd>}
          <Cooldown cooldown={hud.dash} />
        </button>
        {touch && (
          <AutoAimButton autoAim={hud.autoAim} onToggle={onToggleAutoAim} />
        )}
      </div>
    </div>
  );
}
