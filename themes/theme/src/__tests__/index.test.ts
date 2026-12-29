import { EditorView } from '@codemirror/view';
import { createTheme, type Settings } from '..';

it.each<[keyof Settings, string, string]>([
  ['background', '#ffffff', 'background-color: #ffffff'],
  ['backgroundImage', 'url(a.png)', 'background-image: url(a.png)'],
  ['foreground', '#75baff', 'color: #75baff'],
  ['fontSize', '18px', 'font-size: 18px'],
])('applies %s when it is the only setting', (name, value, css) => {
  const view = new EditorView({
    extensions: [createTheme({ theme: 'light', settings: { [name]: value }, styles: [] })],
    parent: document.body,
  });
  expect(document.head.textContent).toContain(`{${css};}`);
  view.destroy();
});
