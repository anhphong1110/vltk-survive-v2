import { useRef } from "preact/hooks";
import type { TemperVm } from "../../view-models/shop/shopForgeVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { ElementMark } from "../components/icons.tsx";
import { PriceButton } from "../components/PriceButton.tsx";
import type { ForgeTabProps } from "./forgeProps.ts";
import { ItemBench } from "./ItemBench.tsx";
import { RingPreview } from "./RingPreview.tsx";

function SwapElement({
  forge,
  dispatch,
  temper,
}: ForgeTabProps & { temper: TemperVm }) {
  const { item, preview, element } = forge;
  const opener = useRef<HTMLElement | null>(null);
  const select = (next: TemperVm["elements"][number]["id"] | null) =>
    dispatch({
      type: "selectForge",
      patch: { element: next, instanceId: item?.instanceId ?? null },
    });
  return (
    <section aria-label="Đổi hành">
      <h3>Đổi hành</h3>
      <p class="tip-muted">{temper.swaps}</p>
      <div
        class="element-picker"
        role="group"
        aria-label="Chọn hành đích"
        onKeyDown={(event) => moveArrowFocus(event, "button")}
      >
        {temper.elements.map((option) => (
          <button
            key={option.id}
            type="button"
            class={`element-${option.id}`}
            aria-pressed={element === option.id}
            onClick={(event) => {
              opener.current = event.currentTarget;
              select(option.id);
            }}
          >
            <ElementMark element={option.id} /> {option.name}
          </button>
        ))}
      </div>
      {preview && item && element ? (
        <RingPreview
          preview={preview}
          opener={opener}
          onCancel={() => select(null)}
          onConfirm={() =>
            dispatch({
              type: "changeElement",
              instanceId: item.instanceId,
              element,
            })
          }
        />
      ) : (
        <p class="hint">Chọn hành đích để xem trước vòng Ngũ Hành và giá.</p>
      )}
    </section>
  );
}

export function TemperTab({ forge, dispatch }: ForgeTabProps) {
  const { temper, item } = forge;
  return (
    <ItemBench forge={forge} dispatch={dispatch}>
      {temper && item && (
        <>
          <SwapElement forge={forge} dispatch={dispatch} temper={temper} />
          <section aria-label="Tái luyện">
            <h3>Tái luyện</h3>
            <p class="tip-muted">{temper.reforges}</p>
            <p>Dòng tái luyện: {temper.reforgedStat ?? "chưa có"}</p>
            <PriceButton
              label="Tái luyện"
              price={temper.reforge.price}
              blocked={temper.reforge.blocked}
              onClick={() =>
                dispatch({
                  type: "reforgeGear",
                  instanceId: item.instanceId,
                })
              }
            />
          </section>
        </>
      )}
    </ItemBench>
  );
}
