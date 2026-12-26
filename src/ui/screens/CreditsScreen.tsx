import { Screen } from "../components/Screen.tsx";
import { CREDIT_SECTIONS } from "./credits.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";

export function CreditsScreen({ dispatch }: ScreenViewProps) {
  return (
    <Screen label="Ghi công" variant="credits" initialFocus="panel">
      <h1>Ghi công</h1>
      <p class="hint">
        Âm thanh và hình ảnh đều do dự án tự tạo. Không dùng Suno hay
        ElevenLabs.
      </p>
      {CREDIT_SECTIONS.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          <ul class="build-list">
            {section.entries.map((entry) => (
              <li key={entry.title}>
                <span>{entry.title}</span>
                <small class="build-detail">{entry.note}</small>
                <small class="build-detail">
                  {entry.author} · {entry.license}
                </small>
                <small class="build-detail">{entry.source}</small>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div class="actions">
        <button
          type="button"
          data-primary
          onClick={() => dispatch({ type: "back" })}
        >
          Quay lại
        </button>
      </div>
    </Screen>
  );
}
