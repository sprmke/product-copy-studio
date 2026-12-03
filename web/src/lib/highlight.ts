export type Mark = { text: string; labels: string[] };
export type Segment = { text: string; mark: null } | { text: string; mark: string[] };

/**
 * Splits `text` into plain and marked segments so the UI can underline the exact words a
 * check flagged. Matching ignores case. Overlapping or touching flags merge into one mark
 * that lists every rule that hit it, so "50% off" (a number rule and a pricing rule) is
 * one mark and is announced once, not split mid-phrase.
 */
export function segment(text: string, marks: Mark[]): Segment[] {
  const labelsAt: string[][] = Array.from({ length: text.length }, () => []);
  const lower = text.toLowerCase();

  for (const { text: needle, labels } of marks) {
    const target = needle.trim().toLowerCase();
    if (!target) continue;
    let from = 0;
    for (;;) {
      const index = lower.indexOf(target, from);
      if (index === -1) break;
      for (let i = index; i < index + target.length; i += 1) {
        for (const label of labels) if (!labelsAt[i]?.includes(label)) labelsAt[i]?.push(label);
      }
      from = index + target.length;
    }
  }

  const segments: Segment[] = [];
  let start = 0;
  for (let i = 1; i <= text.length; i += 1) {
    const wasMarked = (labelsAt[i - 1] ?? []).length > 0;
    const same = i < text.length && (labelsAt[i] ?? []).length > 0 === wasMarked;
    if (same) continue;
    const piece = text.slice(start, i);
    const labels = [...new Set(labelsAt.slice(start, i).flat())];
    segments.push(wasMarked ? { text: piece, mark: labels } : { text: piece, mark: null });
    start = i;
  }
  return segments;
}
