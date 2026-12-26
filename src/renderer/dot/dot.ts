export {};

interface DotAPI {
  getInitialOpacity: () => Promise<number>;
  getInitialTheme: () => Promise<'dark' | 'light'>;
  onHoverEnter: () => void;
  onHoverLeave: () => void;
  onClick: () => void;
  onContextMenu: () => void;
  onOpacityChange: (callback: (opacity: number) => void) => void;
  onThemeChange: (callback: (theme: 'dark' | 'light') => void) => void;
}

declare global {
  interface Window {
    dotAPI: DotAPI;
  }
}

const dotHit = document.getElementById('dot-hit') as HTMLDivElement;
const dotEl = document.getElementById('dot') as HTMLDivElement;

let hoverTimer: number | null = null;

function applyOpacity(value: number): void {
  const clamped = Math.min(1, Math.max(0.01, value));
  dotEl.style.opacity = String(clamped);
}

function applyTheme(theme: 'dark' | 'light'): void {
  document.body.classList.toggle('theme-light', theme === 'light');
}

dotHit.addEventListener('mouseenter', () => {
  if (hoverTimer !== null) {
    window.clearTimeout(hoverTimer);
  }
  hoverTimer = window.setTimeout(() => {
    hoverTimer = null;
    window.dotAPI.onHoverEnter();
  }, 80);
});

dotHit.addEventListener('mouseleave', () => {
  if (hoverTimer !== null) {
    window.clearTimeout(hoverTimer);
    hoverTimer = null;
  }
  window.dotAPI.onHoverLeave();
});

dotHit.addEventListener('click', (event) => {
  event.preventDefault();
  if (hoverTimer !== null) {
    window.clearTimeout(hoverTimer);
    hoverTimer = null;
  }
  window.dotAPI.onClick();
});

dotHit.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.dotAPI.onContextMenu();
});

window.dotAPI.onOpacityChange(applyOpacity);
window.dotAPI.onThemeChange(applyTheme);
window.dotAPI
  .getInitialOpacity()
  .then(applyOpacity)
  .catch(() => {
    applyOpacity(0.25);
  });
window.dotAPI
  .getInitialTheme()
  .then(applyTheme)
  .catch(() => {
    applyTheme('dark');
  });
