import type { ScreenViewProps } from "../screens/TitleScreen.tsx";
import { moveChoiceFocus } from "./arrowNav.ts";
import { NodeIcon } from "./nodeIcons.tsx";
import { Screen } from "./Screen.tsx";
import { useOpenGuard } from "./useOpenGuard.ts";
import { Vitals } from "./Vitals.tsx";
import "../styles/journey.css";

export function RestModal({ vm, dispatch }: ScreenViewProps) {
  const guarded = useOpenGuard();
  const rest = vm.rest;
  if (!rest) return null;
  const primary = rest.options.find((option) => option.blocked === null);
  return (
    <Screen label="Nghỉ dưỡng" variant="rest" noBack>
      <h1>
        <NodeIcon id="rest" /> Nghỉ dưỡng
      </h1>
      <Vitals vitals={rest} />
      <ul
        class="choice-list"
        onKeyDown={(event) =>
          moveChoiceFocus(event, ".choice-button")
        }
      >
        {rest.options.map((option) => (
          <li key={option.choice} class="choice-card">
            <h2>{option.label}</h2>
            <div id={`rest-${option.choice}`}>
              <p class="trade gain">
                <strong>Được:</strong> <span>↑ {option.gain}</span>
              </p>
              <p>{option.preview}</p>
              {option.blocked && (
                <p class="choice-blocked">{option.blocked}</p>
              )}
            </div>
            <button
              type="button"
              class="choice-button"
              data-primary={option === primary ? true : undefined}
              aria-disabled={option.blocked !== null}
              aria-describedby={`rest-${option.choice}`}
              onClick={() => {
                if (option.blocked === null) {
                  guarded(() =>
                    dispatch({ type: "takeRest", choice: option.choice }),
                  );
                }
              }}
            >
              {option.label}
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
