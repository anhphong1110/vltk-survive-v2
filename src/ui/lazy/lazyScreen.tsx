import { Component, type ComponentType } from "preact";
import { LoadErrorScreen, LoadingScreen } from "./LazyFallbacks.tsx";
import { lazyModule } from "./lazyModule.ts";

export function lazyScreen<P extends object>(
  importer: () => Promise<ComponentType<P>>,
) {
  const module = lazyModule(importer);

  class LazyScreen extends Component<P, { failed: boolean }> {
    static readonly preload = (): Promise<unknown> => module.load();
    override state = { failed: false };
    private retried = false;

    override componentDidMount(): void {
      if (!module.current()) this.request();
    }

    override componentDidCatch(): void {
      this.setState({ failed: true });
    }

    override render() {
      if (this.state.failed) {
        return <LoadErrorScreen onRetry={this.retry} />;
      }
      const Loaded = module.current();
      return Loaded ? <Loaded {...(this.props as P)} /> : <LoadingScreen />;
    }

    private request(): void {
      module.load().then(
        () => this.setState({ failed: false }),
        () => this.setState({ failed: true }),
      );
    }

    // Browsers may cache a failed import, so a second retry reloads the page.
    private readonly retry = (): void => {
      if (this.retried) return location.reload();
      this.retried = true;
      this.setState({ failed: false });
      this.request();
    };
  }

  return LazyScreen;
}
