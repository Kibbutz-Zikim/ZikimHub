import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ZikimProvider } from './ZikimProvider';
import { Avatar, initialsOf } from './Avatar';

describe('Avatar', () => {
  it('takes up to two initials, in any script', () => {
    expect(initialsOf('Dana Levi')).toBe('DL');
    expect(initialsOf('יעל')).toBe('י');
    expect(initialsOf('  ana maria souza ')).toBe('AM');
    expect(initialsOf('')).toBe('?');
  });

  it('shows the emoji instead of initials, and the photo when there is one', () => {
    const { container, rerender } = render(
      <ZikimProvider env="test">
        <Avatar name="Dana Levi" emoji="🦊" />
      </ZikimProvider>,
    );
    expect(container.querySelector('.zikim-avatar')).toHaveTextContent('🦊');
    rerender(
      <ZikimProvider env="test">
        <Avatar name="Dana Levi" src="https://example.test/p.webp" />
      </ZikimProvider>,
    );
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.test/p.webp');
  });

  it('is hidden from screen readers unless it stands alone', () => {
    const { getByRole, container } = render(
      <ZikimProvider env="test">
        <Avatar name="Dana Levi" />
        <Avatar name="Yael" label />
      </ZikimProvider>,
    );
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent('DL');
    expect(getByRole('img', { name: 'Yael' })).toBeInTheDocument();
  });
});
