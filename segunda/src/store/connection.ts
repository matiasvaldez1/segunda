/** Si el aparato se quedó sin internet de verdad. */
export type Connection = {
  isCut(): boolean;
  subscribe(listener: () => void): () => void;
};

/** En el teléfono todavía no se detecta. */
export const deviceConnection: Connection | undefined = undefined;
