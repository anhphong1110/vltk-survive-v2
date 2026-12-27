import { useRef, useState } from "preact/hooks";
import {
  BAG_FILTER_GROUPS,
  filterBag,
  NO_BAG_FILTER,
  type BagEntryVm,
  type BagFilter,
} from "../../view-models/inventory/inventoryVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { GearButton } from "../components/GearButton.tsx";
import type { RingActions } from "./RingView.tsx";

export function BagSection({
  bag,
  actions,
}: {
  bag: readonly BagEntryVm[];
  actions: RingActions;
}) {
  const [filter, setFilter] = useState<BagFilter>(NO_BAG_FILTER);
  const bar = useRef<HTMLDivElement>(null);
  const shown = filterBag(bag, filter);
  const clear = () => {
    setFilter(NO_BAG_FILTER);
    bar.current?.querySelector("select")?.focus();
  };
  return (
    <section aria-label="Hành trang">
      <h2>Hành trang ({bag.length})</h2>
      {bag.length === 0 ? (
        <p class="hint">Chưa có trang bị chưa mặc.</p>
      ) : (
        <>
          <div class="bag-filters" ref={bar}>
            {BAG_FILTER_GROUPS.map((group) => (
              <label key={group.key}>
                <span>{group.label}</span>
                <select
                  value={filter[group.key] ?? ""}
                  onChange={(event) =>
                    setFilter({
                      ...filter,
                      [group.key]: event.currentTarget.value || null,
                    })
                  }
                >
                  <option value="">Tất cả</option>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {shown.length === 0 ? (
            <div class="bag-empty">
              <p class="hint">Không có món khớp bộ lọc.</p>
              <button type="button" onClick={clear}>
                Xóa lọc
              </button>
            </div>
          ) : (
            <div
              class="bag-grid"
              onKeyDown={(event) => moveArrowFocus(event, ".gear-button")}
            >
              {shown.map(({ item }) => (
                <GearButton
                  key={item.instanceId}
                  item={item}
                  caption={item.slotLabel}
                  selected={actions.pinnedId === item.instanceId}
                  onOpen={(element) => actions.onOpen(item.instanceId, element)}
                  onPeek={(on, next) =>
                    actions.onPeek(on ? item.instanceId : null, next)
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
