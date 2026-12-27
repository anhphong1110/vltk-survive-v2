import type { ComponentChildren } from "preact";
import type { AppAction } from "../../view-models/app/appModel.ts";

export function CampHeader({
  title,
  subtitle,
  gold,
  dispatch,
  children,
}: {
  title: string;
  subtitle: string;
  gold: number;
  dispatch: (action: AppAction) => void;
  children?: ComponentChildren;
}) {
  return (
    <header class="camp-head">
      <h1>
        {title}
        <small>{subtitle}</small>
      </h1>
      <p class="camp-gold" role="status">
        {gold} vàng
      </p>
      <div class="camp-tools">
        <button type="button" onClick={() => dispatch({ type: "pause" })}>
          Menu
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: "openInventory" })}
        >
          Túi đồ
        </button>
        {children}
      </div>
    </header>
  );
}
