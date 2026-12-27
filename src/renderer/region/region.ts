export {};

interface RegionAPI {
  select: (startX: number, startY: number, endX: number, endY: number) => void;
  cancel: () => void;
}

declare global {
  interface Window {
    regionAPI: RegionAPI;
  }
}

const box = document.getElementById('box') as HTMLDivElement;

let start: { x: number; y: number } | null = null;

function drawBox(x: number, y: number): void {
  if (!start) {
    return;
  }
  box.style.left = `${Math.min(start.x, x)}px`;
  box.style.top = `${Math.min(start.y, y)}px`;
  box.style.width = `${Math.abs(x - start.x)}px`;
  box.style.height = `${Math.abs(y - start.y)}px`;
}

window.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) {
    window.regionAPI.cancel();
    return;
  }
  start = { x: event.clientX, y: event.clientY };
  document.documentElement.setPointerCapture(event.pointerId);
  drawBox(event.clientX, event.clientY);
  document.body.classList.add('selecting');
});

window.addEventListener('pointermove', (event) => drawBox(event.clientX, event.clientY));

window.addEventListener('pointerup', (event) => {
  if (start) {
    window.regionAPI.select(start.x, start.y, event.clientX, event.clientY);
  }
});

window.addEventListener('pointercancel', () => window.regionAPI.cancel());
window.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    window.regionAPI.cancel();
  }
});
