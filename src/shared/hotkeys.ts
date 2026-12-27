export type HotkeyId =
  | 'toggle'
  | 'captureRegion'
  | 'captureScreen'
  | 'opacityUp'
  | 'opacityDown'
  | 'theme'
  | 'pin'
  | 'hide';

/** The shortcut each action really has on this PC, or null when none was free. */
export type ActiveHotkeys = Record<HotkeyId, string | null>;

export interface HotkeySpec {
  id: HotkeyId;
  action: string;
  /** The first entry is the documented shortcut, the rest are tried in order. */
  candidates: readonly string[];
}

export const HOTKEY_SPECS: readonly HotkeySpec[] = [
  {
    id: 'toggle',
    action: 'Open or collapse',
    candidates: ['Alt+Space', 'Ctrl+Alt+Space', 'Alt+Shift+Space'],
  },
  { id: 'captureRegion', action: 'Ask about an area', candidates: ['Alt+Shift+S', 'Ctrl+Alt+S'] },
  { id: 'captureScreen', action: 'Ask about the screen', candidates: ['Ctrl+Alt+Q', 'Alt+Shift+Q'] },
  { id: 'opacityUp', action: 'More opaque', candidates: ['Ctrl+Alt+Up', 'Alt+Shift+Up'] },
  { id: 'opacityDown', action: 'Less opaque', candidates: ['Ctrl+Alt+Down', 'Alt+Shift+Down'] },
  { id: 'theme', action: 'Text color', candidates: ['Ctrl+Alt+T', 'Alt+Shift+T'] },
  { id: 'pin', action: 'Pin open', candidates: ['Ctrl+Alt+P', 'Alt+Shift+P'] },
  { id: 'hide', action: 'Hide the dot', candidates: ['Ctrl+Alt+H', 'Alt+Shift+H'] },
];

const MAX_DESCRIBED_CHANGES = 4;

function typesCharacter(accelerator: string, altGrKeys: readonly string[]): boolean {
  const match = /^Ctrl\+Alt\+([A-Z])$/.exec(accelerator);
  return match !== null && altGrKeys.includes(match[1]);
}

/**
 * Registers the first free shortcut for every action.
 *
 * Windows reports AltGr as Ctrl+Alt, so on a German keyboard Ctrl+Alt+Q would fire whenever
 * someone types "@". `altGrKeys` lists the letters AltGr types on this keyboard; those
 * combinations are never registered.
 */
export function claimHotkeys(
  tryRegister: (accelerator: string, id: HotkeyId) => boolean,
  altGrKeys: readonly string[] = []
): ActiveHotkeys {
  const active = {} as ActiveHotkeys;
  for (const spec of HOTKEY_SPECS) {
    active[spec.id] =
      spec.candidates.find(
        (accelerator) =>
          !typesCharacter(accelerator, altGrKeys) && tryRegister(accelerator, spec.id)
      ) ?? null;
  }
  return active;
}

/** One line per shortcut that differs from the documented one. Empty when none does. */
export function describeHotkeyChanges(active: ActiveHotkeys): string {
  const lines = HOTKEY_SPECS.filter((spec) => active[spec.id] !== spec.candidates[0]).map(
    (spec) => `${spec.action}: ${active[spec.id] ?? 'no free shortcut'}`
  );
  const shown = lines.slice(0, MAX_DESCRIBED_CHANGES);
  if (lines.length > shown.length) {
    shown.push(`and ${lines.length - shown.length} more`);
  }
  return shown.join('\n');
}
