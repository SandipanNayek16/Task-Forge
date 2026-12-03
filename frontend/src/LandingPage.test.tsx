import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from './LandingPage';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function mountLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe('TaskForge public experience', () => {
  it('explains the product and labels its illustrative workspace', () => {
    mountLanding();
    expect(
      screen.getByRole('heading', { name: /turn complexity.*clarity/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/illustrative sample workspace · not customer data/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /access decisions are enforced by the application’s existing policy layer/i,
      ),
    ).toBeInTheDocument();
  });

  it('provides functional registration and sign-in routes', () => {
    mountLanding();
    expect(
      screen
        .getAllByRole('link', { name: /sign in/i })
        .every((link) => link.getAttribute('href') === '/login'),
    ).toBe(true);
    expect(screen.getByRole('link', { name: /start your workspace/i })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(
      screen
        .getAllByRole('link', { name: /get started/i })
        .every((link) => link.getAttribute('href') === '/register'),
    ).toBe(true);
  });

  it('toggles the mobile navigation accessibly', async () => {
    const user = userEvent.setup();
    mountLanding();
    const toggle = screen.getByRole('button', { name: /open menu/i });
    await user.click(toggle);
    expect(screen.getByRole('button', { name: /close menu/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('navigation').querySelector('.landing-links')).toHaveClass(
      'open',
    );
  });

  it('persists the chosen public theme', async () => {
    const user = userEvent.setup();
    mountLanding();
    expect(document.querySelector('main.landing')).toHaveClass('landing-dark');

    await user.click(screen.getByRole('button', { name: /switch to light mode/i }));
    expect(localStorage.getItem('taskforge-theme')).toBe('light');
    expect(document.querySelector('main.landing')).not.toHaveClass('landing-dark');

    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    expect(localStorage.getItem('taskforge-theme')).toBe('dark');
    expect(document.querySelector('main.landing')).toHaveClass('landing-dark');
  });
});
