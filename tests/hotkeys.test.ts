import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { claimHotkeys, describeHotkeyChanges, HOTKEY_SPECS } from '../src/shared/hotkeys';

describe('claimHotkeys', () => {
  it('uses the documented shortcuts when nothing else holds them', () => {
    const active = claimHotkeys(() => true);
    assert.equal(active.toggle, 'Alt+Space');
    assert.equal(active.captureRegion, 'Alt+Shift+S');
    assert.equal(active.captureScreen, 'Ctrl+Alt+Q');
    assert.equal(active.pin, 'Ctrl+Alt+P');
    assert.equal(active.theme, 'Ctrl+Alt+T');
    assert.equal(active.hide, 'Ctrl+Alt+H');
  });

  it('falls back when another app holds a shortcut, and leaves the others alone', () => {
    const active = claimHotkeys((accelerator) => accelerator !== 'Alt+Space');
    assert.equal(active.toggle, 'Ctrl+Alt+Space');
    assert.equal(active.pin, 'Ctrl+Alt+P');
  });

  it('never tries a Ctrl+Alt letter that AltGr types on this keyboard', () => {
    const tried: string[] = [];
    const active = claimHotkeys(
      (accelerator) => {
        tried.push(accelerator);
        return true;
      },
      ['E', 'Q']
    );
    assert.equal(active.captureScreen, 'Alt+Shift+Q');
    assert.ok(!tried.includes('Ctrl+Alt+Q'));
    assert.equal(active.pin, 'Ctrl+Alt+P');
  });

  it('reports null for every action when all shortcuts are taken', () => {
    const active = claimHotkeys(() => false);
    for (const spec of HOTKEY_SPECS) {
      assert.equal(active[spec.id], null);
    }
  });

  it('does not list one shortcut under two actions', () => {
    const all = HOTKEY_SPECS.flatMap((spec) => [...spec.candidates]);
    assert.equal(new Set(all).size, all.length);
  });
});

describe('describeHotkeyChanges', () => {
  it('stays empty while every shortcut is the documented one', () => {
    assert.equal(describeHotkeyChanges(claimHotkeys(() => true)), '');
  });

  it('names the action and its new shortcut', () => {
    const active = claimHotkeys((accelerator) => accelerator !== 'Alt+Space');
    assert.equal(describeHotkeyChanges(active), 'Open or collapse: Ctrl+Alt+Space');
  });

  it('fits in a Windows tray balloon even when everything changed', () => {
    const nothingFree = describeHotkeyChanges(claimHotkeys(() => false));
    const allMoved = describeHotkeyChanges(
      claimHotkeys((accelerator) =>
        HOTKEY_SPECS.every((spec) => spec.candidates[0] !== accelerator)
      )
    );
    for (const text of [nothingFree, allMoved]) {
      assert.ok(text.length > 0);
      assert.ok(text.length <= 255, `${text.length} characters`);
    }
  });
});
