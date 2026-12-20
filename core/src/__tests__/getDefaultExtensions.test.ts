import { EditorView } from '@codemirror/view';
import { getDefaultExtensions } from '../getDefaultExtensions';

describe('getDefaultExtensions', () => {
  it('returns the default light setup', () => {
    const extensions = getDefaultExtensions();
    expect(extensions.length).toBeGreaterThan(0);
  });

  it('supports theme none, custom theme, and dark theme', () => {
    expect(getDefaultExtensions({ theme: 'none' }).length).toBeGreaterThan(0);
    expect(getDefaultExtensions({ theme: 'dark' }).length).toBeGreaterThan(0);

    const customTheme = EditorView.theme({ '&': { color: 'red' } });
    const extensions = getDefaultExtensions({ theme: customTheme });
    expect(extensions).toContain(customTheme);
  });

  it('supports basicSetup object, disabled setup, and indentWithTab false', () => {
    expect(getDefaultExtensions({ basicSetup: { lineNumbers: false } }).length).toBeGreaterThan(0);
    expect(getDefaultExtensions({ basicSetup: false, indentWithTab: false }).length).toBeGreaterThan(0);
  });

  it('adds placeholder, readOnly, and non-editable extensions', () => {
    const extensions = getDefaultExtensions({
      placeholder: 'Type here',
      readOnly: true,
      editable: false,
    });
    expect(extensions.length).toBeGreaterThan(3);
  });
});
