import type {
  GemBenchVm,
  SocketRequest,
  SocketVm,
} from "../../view-models/shopForgeVm.ts";
import { PriceButton } from "../components/PriceButton.tsx";
import type { ForgeTabProps } from "./forgeProps.ts";
import { ItemBench } from "./ItemBench.tsx";
import { RingPreview } from "./RingPreview.tsx";

interface SocketRowProps {
  readonly socket: SocketVm;
  readonly options: GemBenchVm["options"];
  readonly selected: SocketRequest | null;
  readonly onSelect: (request: SocketRequest) => void;
}

function GemOptions({
  socket,
  options,
  selected,
  onSelect,
}: SocketRowProps) {
  if (options.length === 0) {
    return <span class="tip-muted">Chưa có ngọc trong túi</span>;
  }
  return (
    <div class="gem-options">
      {options.map((option) => (
        <button
          key={option.gemId}
          type="button"
          aria-pressed={
            selected?.kind === "socket" &&
            selected.socketIndex === socket.index &&
            selected.gemId === option.gemId
          }
          onClick={() =>
            onSelect({
              kind: "socket",
              socketIndex: socket.index,
              gemId: option.gemId,
            })
          }
        >
          Khảm {option.name} ×{option.count}
          <small>{option.effect}</small>
        </button>
      ))}
    </div>
  );
}

function SocketRow(props: SocketRowProps) {
  const { socket, onSelect } = props;
  const { gem, locked, remove } = socket;
  return (
    <li class="socket">
      <strong>Lỗ {socket.index + 1}</strong>
      {locked !== null && <span class="tip-muted">🔒 {locked}</span>}
      {locked === null && gem && (
        <>
          <span>
            ◆ {gem.name} · {gem.effect}
          </span>
          {remove && (
            <PriceButton
              label="Gỡ"
              price={remove.price}
              blocked={remove.blocked}
              onClick={() =>
                onSelect({ kind: "remove", socketIndex: socket.index })
              }
            />
          )}
        </>
      )}
      {locked === null && !gem && (
        <>
          <span>◇ Lỗ trống</span>
          <GemOptions {...props} />
        </>
      )}
    </li>
  );
}

export function GemTab({ forge, dispatch }: ForgeTabProps) {
  const { bench, item, preview, socket } = forge;
  const select = (request: SocketRequest | null) =>
    dispatch({ type: "selectForge", patch: { socket: request } });
  const confirm = () => {
    if (!item || !socket) return;
    const { instanceId } = item;
    const { socketIndex } = socket;
    dispatch(
      socket.kind === "socket"
        ? { type: "socketGem", instanceId, socketIndex, gemId: socket.gemId }
        : { type: "removeGem", instanceId, socketIndex },
    );
  };
  return (
    <ItemBench forge={forge} dispatch={dispatch}>
      {bench && (
        <ul class="socket-list">
          {bench.sockets.map((entry) => (
            <SocketRow
              key={entry.index}
              socket={entry}
              options={bench.options}
              selected={socket}
              onSelect={select}
            />
          ))}
        </ul>
      )}
      {preview && (
        <RingPreview
          preview={preview}
          onCancel={() => select(null)}
          onConfirm={confirm}
        />
      )}
    </ItemBench>
  );
}
