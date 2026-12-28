import type { ImageRef } from 'expo-image-manipulator';

/** JPEG no tiene transparencia: sin fondo, un PNG transparente queda sobre negro. */
export function whiteBackground(image: ImageRef): void {
  const { canvas } = image as unknown as { canvas: HTMLCanvasElement };
  const context = canvas.getContext('2d');
  if (!context) return;
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
}
