import type {
  BuffSlotVm,
  CooldownVm,
  HudVm,
  SkillSlotVm,
} from "../../view-models/hud/hudVm.ts";
import { LegendarySeal } from "../components/gearIcons.tsx";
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
      class={`hud-skill element-${slot.elementId}${slot.seal ? " legendary" : ""}`}
      title={slotLabel(slot)}
      aria-label={slotLabel(slot)}
    >
      <span>{slot.glyph}</span>
      <small class="skill-level">{slot.level}</small>
      {slot.variant && <small class="skill-variant">{slot.variant}</small>}
      <Cooldown cooldown={slot} />
      {slot.seal && <LegendarySeal />}
    </li>
  );
}

function slotLabel({ name, seal }: Readonly<SkillSlotVm>): string {
  return seal ? `${name}, bị đổi bởi ${seal}` : name;
}

function BuffButton({
  slot,
  keyName,
  padName,
  onPress,
}: {
  slot: Readonly<BuffSlotVm>;
  keyName: string | null;
  padName: string;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      class={`hud-buff element-${slot.elementId}${slot.seal ? " legendary" : ""}`}
      disabled={slot.skillId === null}
      aria-label={slotLabel(slot) || "Buff trống"}
      {...pointerAction(onPress)}
    >
      {slot.activeSeconds > 0 && (
        <span class="buff-arc" style={{ "--active": slot.activeRatio }} />
      )}
      <span>{slot.glyph || "—"}</span>
      {keyName && <kbd>{keyName}</kbd>}
      <kbd class="pad-key" aria-hidden="true">
        {padName}
      </kbd>
      <Cooldown cooldown={slot} />
      {slot.seal && <LegendarySeal />}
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
            padName="X/LB"
            onPress={() => onBuff(0)}
          />
        )}
        {second && (
          <BuffButton
            slot={second}
            keyName={touch ? null : "E"}
            padName="Y/LT"
            onPress={() => onBuff(1)}
          />
        )}
        <button type="button" class="hud-dash" {...pointerAction(onDash)}>
          <span>Lướt</span>
          {!touch && <kbd>Space</kbd>}
          <kbd class="pad-key" aria-hidden="true">
            A/RB
          </kbd>
          <Cooldown cooldown={hud.dash} />
        </button>
        {touch && (
          <AutoAimButton autoAim={hud.autoAim} onToggle={onToggleAutoAim} />
        )}
      </div>
    </div>
  );
}
