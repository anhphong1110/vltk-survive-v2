export interface LazyModule<T> {
  readonly current: () => T | null;
  readonly load: () => Promise<T>;
}

export function lazyModule<T>(importer: () => Promise<T>): LazyModule<T> {
  let loaded: T | null = null;
  let pending: Promise<T> | null = null;
  return {
    current: () => loaded,
    load: () =>
      (pending ??= importer().then(
        (value) => (loaded = value),
        (error: unknown) => {
          pending = null;
          throw error;
        },
      )),
  };
}
