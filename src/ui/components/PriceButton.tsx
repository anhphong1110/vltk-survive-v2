import { useId } from "preact/hooks";

export interface PriceButtonProps {
  readonly label: string;
  readonly price?: number | null;
  readonly blocked: string | null;
  readonly primary?: boolean;
  readonly secondary?: boolean;
  readonly onClick: (button: HTMLButtonElement) => void;
}

export function PriceButton({
  label,
  price = null,
  blocked,
  primary = false,
  secondary = false,
  onClick,
}: PriceButtonProps) {
  const reasonId = useId();
  return (
    <div class="price-action">
      <button
        type="button"
        class="price-button"
        data-primary={primary ? true : undefined}
        data-secondary={secondary ? true : undefined}
        aria-disabled={blocked !== null}
        aria-describedby={blocked === null ? undefined : reasonId}
        onKeyDown={(event) => {
          if (event.repeat && /^(Enter|Space)$/.test(event.code)) {
            event.preventDefault();
          }
        }}
        onClick={(event) => {
          if (blocked === null) onClick(event.currentTarget);
        }}
      >
        <span>{label}</span>
        {price !== null && price > 0 && (
          <span class="price-tag">{price} vàng</span>
        )}
      </button>
      {blocked !== null && (
        <span class="price-reason" id={reasonId}>
          {blocked}
        </span>
      )}
    </div>
  );
}
