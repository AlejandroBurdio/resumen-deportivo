// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(cleanup);

describe('App', () => {
  it('muestra la portada y el aviso de no afiliación', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Estos dos repiten tu año');
    expect(screen.getByRole('contentinfo').textContent).toContain(
      'Proyecto independiente, no afiliado a Garmin',
    );
  });
});
