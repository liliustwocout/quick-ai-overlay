import { DEFAULT_SYSTEM_PROMPT } from './types';

/** What the chat shows as the question. The rest of the prompt is only for the model. */
export const SCREENSHOT_QUESTION = 'Solve or explain this.';

const SCREENSHOT_RULES =
  'If the screenshot shows an error, a question or a problem, solve it. Otherwise sum up what matters.';

function languageName(locale: string): string {
  try {
    const { language, script } = new Intl.Locale(locale).maximize();
    // Region only matters for the language name where it changes the script.
    const tag = language === 'zh' ? `${language}-${script}` : language;
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(tag) ?? 'English';
  } catch {
    return 'English';
  }
}

/**
 * The question sent with a screenshot when the user typed none. The built-in system prompt
 * says nothing about screenshots, so it follows the Windows language; a customized one wins.
 */
export function buildScreenshotPrompt(systemPrompt: string, locale: string): string {
  const custom = systemPrompt.trim();
  const reply =
    custom === '' || custom === DEFAULT_SYSTEM_PROMPT
      ? `Reply in ${languageName(locale)}.`
      : 'Reply in the language your system instructions ask for, or the one they are written in.';
  return `${SCREENSHOT_QUESTION} ${SCREENSHOT_RULES} ${reply}`;
}
