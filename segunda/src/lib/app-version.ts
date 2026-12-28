/** En el teléfono la versión llega con la app. */
export const useVersionWatch = (): void => undefined;
export const updateIfOld = async (_flush: () => Promise<boolean>): Promise<boolean> => false;
export type UpdateResult = 'reloading' | 'current' | 'offline' | 'stuck' | 'unsafe';
export const updateNow = async (_flush: () => Promise<boolean>, _force: boolean): Promise<UpdateResult> => 'current';
export const basePath = (): string => '';
