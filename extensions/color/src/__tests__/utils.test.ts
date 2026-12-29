import { hexToRgb, RGBToHSL, rgbToHex, toFullHex } from '../utils';

describe('toFullHex', () => {
  it('expands a 3-digit hex color', () => {
    expect(toFullHex('#abc')).toEqual(['#aabbcc', '']);
  });

  it('expands a 4-digit hex color and keeps the alpha channel', () => {
    expect(toFullHex('#abcd')).toEqual(['#aabbcc', 'dd']);
  });

  it('splits an 8-digit hex color into color and alpha', () => {
    expect(toFullHex('#aabbccdd')).toEqual(['#aabbcc', 'dd']);
  });

  it('returns a 6-digit hex color unchanged', () => {
    expect(toFullHex('#aabbcc')).toEqual(['#aabbcc', '']);
  });
});

describe('rgbToHex', () => {
  it('pads each channel to two hex digits', () => {
    expect(rgbToHex(1, 2, 3)).toBe('#010203');
    expect(rgbToHex(255, 0, 128)).toBe('#ff0080');
  });
});

describe('hexToRgb', () => {
  it('parses hex colors with or without a leading hash', () => {
    expect(hexToRgb('#ff0080')).toEqual({ r: 255, g: 0, b: 128 });
    expect(hexToRgb('00ff10')).toEqual({ r: 0, g: 255, b: 16 });
  });

  it('returns null for an invalid hex color', () => {
    expect(hexToRgb('#xyz')).toBeNull();
    expect(hexToRgb('red')).toBeNull();
  });
});

describe('RGBToHSL', () => {
  it('returns a gray hue for achromatic colors', () => {
    expect(RGBToHSL(128, 128, 128)).toEqual({ h: 0, s: 0, l: 50 });
  });

  it('converts a red-dominant color when green is at least blue', () => {
    expect(RGBToHSL(255, 10, 0)).toEqual({ h: 2, s: 100, l: 50 });
  });

  it('converts a red-dominant color when green is less than blue', () => {
    expect(RGBToHSL(255, 0, 10)).toEqual({ h: 357, s: 100, l: 50 });
  });

  it('converts a green-dominant color', () => {
    expect(RGBToHSL(0, 255, 0)).toEqual({ h: 120, s: 100, l: 50 });
  });

  it('converts a blue-dominant color', () => {
    expect(RGBToHSL(0, 0, 255)).toEqual({ h: 240, s: 100, l: 50 });
  });

  it('uses the light-color saturation formula when lightness is above 50%', () => {
    expect(RGBToHSL(255, 200, 200)).toEqual({ h: 0, s: 100, l: 89 });
  });
});
