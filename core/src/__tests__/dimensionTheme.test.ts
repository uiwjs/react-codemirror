import { getDimensionTheme } from '../theme/dimensionTheme';

describe('getDimensionTheme', () => {
  it('returns null when no dimensions are provided', () => {
    expect(getDimensionTheme(null, null, null, null, null, null)).toBeNull();
  });

  it('creates and caches a theme for the same dimensions', () => {
    const first = getDimensionTheme('200px', '100px', '300px', '400px', '200px', '500px');
    const second = getDimensionTheme('200px', '100px', '300px', '400px', '200px', '500px');
    const third = getDimensionTheme('220px', null, null, null, null, null);

    expect(first).toBeTruthy();
    expect(second).toBe(first);
    expect(third).toBeTruthy();
    expect(third).not.toBe(first);
  });
});
