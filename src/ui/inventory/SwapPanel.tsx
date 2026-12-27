import type { SwapVm } from "../../view-models/inventory/inventoryVm.ts";
import { ConfirmAction } from "../components/ConfirmAction.tsx";
import { StatChangeList } from "./StatChangeList.tsx";

export function SwapPanel({
  swap,
  action,
  blocked,
  onConfirm,
}: {
  swap: SwapVm;
  action: string;
  blocked: string | null;
  onConfirm: () => void;
}) {
  const risky = swap.warnings.length > 0;
  return (
    <section class="swap-panel" aria-label={`${action} — xem trước`}>
      <p class="swap-kept">{swap.kept}</p>
      <StatChangeList changes={swap.changes} />
      {risky && (
        <ul class="swap-warnings" role="alert">
          {swap.warnings.map((warning) => (
            <li key={warning}>⚠ {warning}</li>
          ))}
        </ul>
      )}
      {blocked && <p class="tip-muted">{blocked}</p>}
      <ConfirmAction
        label={action}
        confirmLabel={`Xác nhận ${action.toLocaleLowerCase("vi")}`}
        blocked={blocked}
        risky={risky}
        onConfirm={onConfirm}
      />
    </section>
  );
}
