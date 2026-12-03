/**
 * Prompt registry contract. Every prompt has a stable id and
 * a date-based version that is written to each result, so a change in quality or cost can be
 * traced to the prompt edit that caused it.
 *
 * Bump `version` whenever the wording, schema or grounding of a prompt changes.
 */
export type PromptRef = {
  /** Stable id, e.g. `generate_copy`. */
  id: string;
  /** `YYYY-MM-DD.n`, e.g. `2026-12-02.1`. */
  version: string;
};

export function definePrompt<T extends PromptRef>(prompt: T): Readonly<T> {
  if (!/^[a-z0-9_]+$/.test(prompt.id)) throw new Error(`Invalid prompt id: ${prompt.id}`);
  if (!/^\d{4}-\d{2}-\d{2}\.\d+$/.test(prompt.version)) {
    throw new Error(`Invalid prompt version for ${prompt.id}: ${prompt.version}`);
  }
  return Object.freeze(prompt);
}

export const promptLabel = (ref: PromptRef): string => `${ref.id}@${ref.version}`;
