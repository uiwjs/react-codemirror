import { css } from '@codemirror/lang-css';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { color } from '..';

const views: EditorView[] = [];

function createView(value: string) {
  const view = new EditorView({
    state: EditorState.create({ doc: `a { color: ${value}; }`, extensions: [css(), color] }),
    parent: document.body,
  });
  views.push(view);
  return view;
}

const getPickers = (view: EditorView) => Array.from(view.dom.querySelectorAll<HTMLInputElement>('input[type=color]'));

afterEach(() => {
  views.splice(0).forEach((view) => view.destroy());
});

it.each([
  ['rgb(1, 2, 3)', 'rgb(255, 0, 0)'],
  ['RGB(1, 2, 3)', 'RGB(255, 0, 0)'],
  ['rgba(1, 2, 3, .5)', 'rgba(255, 0, 0, .5)'],
  ['rgba(1, 2, 3, 1)', 'rgba(255, 0, 0, 1)'],
  ['rgba(1, 2, 3, 0.25)', 'rgba(255, 0, 0, 0.25)'],
  ['rgba(1, 2, 3, 50%)', 'rgba(255, 0, 0, 50%)'],
  ['rgb(1 2 3)', 'rgb(255 0 0)'],
  ['rgb(1 2 3 / 60%)', 'rgb(255 0 0 / 60%)'],
  ['rgb(1 2 3 / 0.5)', 'rgb(255 0 0 / 0.5)'],
  ['rgb(1 2 3 / 0.25)', 'rgb(255 0 0 / 0.25)'],
  ['rgb(1 2 3 / 1)', 'rgb(255 0 0 / 1)'],
])('shows a color picker for %s and keeps the alpha value', (value, expected) => {
  const view = createView(value);
  const [picker] = getPickers(view);
  expect(picker?.value).toBe('#010203');

  picker.value = '#ff0000';
  picker.dispatchEvent(new Event('change', { bubbles: true }));
  expect(view.state.doc.toString()).toBe(`a { color: ${expected}; }`);
});

it.each(['rgb(0 107 128, .5)', 'rgb(0 107 128 / )', 'rgba(255, 255, 255, )', 'rgba(255 255 255 0.5)'])(
  'shows no color picker for %s',
  (value) => {
    expect(getPickers(createView(value))).toHaveLength(0);
  },
);
