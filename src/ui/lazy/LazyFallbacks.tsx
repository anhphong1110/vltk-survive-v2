import { Screen } from "../components/Screen.tsx";

export function LoadingScreen() {
  return (
    <div class="screen-loading" role="status">
      <span class="spinner" aria-hidden="true" />
      Đang tải…
    </div>
  );
}

export function LoadErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <Screen label="Lỗi tải màn hình" variant="load-error">
      <h1>Không tải được màn hình</h1>
      <p>Hãy kiểm tra kết nối mạng rồi thử lại.</p>
      <button type="button" class="primary" data-primary onClick={onRetry}>
        Thử tải lại
      </button>
    </Screen>
  );
}
