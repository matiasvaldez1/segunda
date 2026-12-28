/** Solo hace falta en web: en el teléfono los flyers y portadas viajan con la app. */
export const useImageRetry = (): { attempt: number; onFailed: () => void } => ({ attempt: 0, onFailed: () => undefined });
