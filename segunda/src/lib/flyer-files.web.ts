// En web la imagen se guarda entera como data URI.
export const keepFlyer = async (uri: string): Promise<string> => uri;
export const flyerUri = (saved: string): string => saved;
export const pruneFlyers = (_used: (string | null)[]): void => undefined;
