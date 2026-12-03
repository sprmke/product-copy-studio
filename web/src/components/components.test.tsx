import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Check } from '@web/lib/api';
import { CheckList } from './CheckList';
import { CopyButton } from './CopyButton';
import { LimitMeter } from './LimitMeter';
import { ToastProvider } from './Toast';

const check = (
  rule: Check['rule'],
  status: Check['status'],
  extra: Partial<Check> = {},
): Check => ({
  rule,
  label: `Rule ${rule}`,
  severity: 'error',
  status,
  message: `${rule} message`,
  ...extra,
});

describe('CheckList', () => {
  it('shows failures with their evidence and folds passing checks away', () => {
    const { container } = render(
      <CheckList
        checks={[
          check('seo_title_length', 'pass'),
          check('no_pricing', 'fail', { evidence: ['50% off'] }),
          check('sentence_length', 'pass'),
          check('no_meta_text', 'skipped'),
        ]}
      />,
    );
    const rows = [...container.querySelectorAll('li')];
    // Failure first, then skipped, then the passes (inside the closed disclosure).
    expect(rows.map((li) => li.dataset.rule)).toEqual([
      'no_pricing',
      'no_meta_text',
      'seo_title_length',
      'sentence_length',
    ]);
    expect(screen.getByText('50% off')).toBeVisible();
    expect(screen.getByText('2 checks passed')).toBeInTheDocument();
    expect(container.querySelector('details')).not.toHaveAttribute('open');
  });

  it('labels a failed warning so it does not read as a rejection', () => {
    render(<CheckList checks={[check('no_hype', 'fail', { severity: 'warning' })]} />);
    expect(screen.getByText('Warning only')).toBeInTheDocument();
    expect(screen.queryByText(/checks? passed/)).not.toBeInTheDocument();
  });

  it('names a failed check in words, not colour alone', () => {
    render(<CheckList checks={[check('claims_grounded', 'fail')]} />);
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });
});

describe('LimitMeter', () => {
  it('prints a plain length line instead of progress chrome', () => {
    const { container } = render(
      <LimitMeter label="SEO title length" value={52} max={60} unit="characters" />,
    );
    expect(container).toHaveTextContent('52 characters');
    expect(container).toHaveTextContent('limit 60');
    expect(container.querySelector('meter')).toHaveClass('sr-only');
  });
});

describe('CopyButton', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('copies the text and announces it in the notifications toast', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(
      <ToastProvider>
        <CopyButton text="Oak Salad Servers, 30 cm" label="Copy title" />
      </ToastProvider>,
    );

    const button = screen.getByRole('button', { name: 'Copy title' });
    await user.click(button);

    expect(writeText).toHaveBeenCalledWith('Oak Salad Servers, 30 cm');
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).toHaveTextContent('Copied');
    expect(button).not.toContainElement(region);
    expect(button).toBeEnabled();
  });

  it('says so when the clipboard is refused', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render(
      <ToastProvider>
        <CopyButton text="x" label="Copy description" />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Copy description' }));
    expect(screen.getByRole('region', { name: 'Notifications' })).toHaveTextContent('Copy failed');
  });

  it('keeps its name when it is only an icon', () => {
    render(
      <ToastProvider>
        <CopyButton text="x" label="Copy description" iconOnly />
      </ToastProvider>,
    );
    const button = screen.getByRole('button', { name: 'Copy description' });
    expect(button).toHaveAttribute('title', 'Copy description');
    expect(button).toHaveClass('btn-icon-sm');
    expect(button).not.toHaveTextContent('Copy description');
  });
});
