import type { VitalsVm } from "../../view-models/journey/vitalsVm.ts";

export function Vitals({ vitals }: { vitals: VitalsVm }) {
  return (
    <p class="vitals" role="status">
      <span>
        HP {vitals.hp}/{vitals.maxHp}
      </span>
      <span class="vitals-gold">Vàng {vitals.gold}g</span>
    </p>
  );
}
