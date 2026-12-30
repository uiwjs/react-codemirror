import { css } from '@codemirror/lang-css';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { color, colorTheme, colorView } from '..';

const views: EditorView[] = [];

function createView(value: string, extensions = [css(), color], extra: { doc?: string; editable?: boolean } = {}) {
  const view = new EditorView({
    state: EditorState.create({
      doc: extra.doc ?? `a { color: ${value}; }`,
      extensions: [...extensions, ...(extra.editable === false ? [EditorView.editable.of(false)] : [])],
    }),
    parent: document.body,
  });
  views.push(view);
  return view;
}

const getPickers = (view: EditorView) => Array.from(view.dom.querySelectorAll<HTMLInputElement>('input[type=color]'));

function changePicker(picker: HTMLInputElement, value: string) {
  picker.value = value;
  picker.dispatchEvent(new Event('change', { bubbles: true }));
}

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

  changePicker(picker, '#ff0000');
  expect(view.state.doc.toString()).toBe(`a { color: ${expected}; }`);
});

it.each(['rgb(0 107 128, .5)', 'rgb(0 107 128 / )', 'rgba(255, 255, 255, )', 'rgba(255 255 255 0.5)'])(
  'shows no color picker for %s',
  (value) => {
    expect(getPickers(createView(value))).toHaveLength(0);
  },
);

it.each([
  ['#abc', '#aabbcc'],
  ['#167', '#116677'],
  ['#ff4646', '#ff4646'],
  ['#ff464680', '#ff4646'],
])('shows a color picker for hex color %s', (value, expected) => {
  const view = createView(value);
  const [picker] = getPickers(view);
  expect(picker?.value).toBe(expected);

  changePicker(picker, '#ff0000');
  expect(view.state.doc.toString()).toBe('a { color: #ff0000; }');
});

it.each(['red', 'purple', 'rebeccapurple'])('shows a color picker for the named color %s', (value) => {
  const view = createView(value);
  const [picker] = getPickers(view);
  expect(picker).toBeDefined();
  expect(picker.value).toMatch(/^#[0-9a-f]{6}$/i);

  changePicker(picker, '#00ff00');
  expect(view.state.doc.toString()).toBe('a { color: #00ff00; }');
});

it('does not decorate a CSS value name that is not a named color', () => {
  const view = createView('red', [css(), color], { doc: 'a { display: block; color: red; }' });
  expect(getPickers(view)).toHaveLength(1);
});

it.each([
  ['hsl(240, 100%, 50%)', '#0000ff', 'hsl(0deg 100% 50%)'],
  ['hsl(240 100% 50%)', '#0000ff', 'hsl(0deg 100% 50%)'],
  ['hsla(240, 100%, 50%, 0.1)', '#0000ff', 'hsl(0deg 100% 50% / 0.1)'],
  ['hsl(240 100% 50% / 0.1)', '#0000ff', 'hsl(0deg 100% 50% / 0.1)'],
  ['HSL(240Deg, 100%, 50%)', '#0000ff', 'hsl(0deg 100% 50%)'],
])('shows a color picker for %s and rewrites it as hsl after a change', (value, pickerValue, expected) => {
  const view = createView(value);
  const [picker] = getPickers(view);
  expect(picker?.value).toBe(pickerValue);

  changePicker(picker, '#ff0000');
  expect(view.state.doc.toString()).toBe(`a { color: ${expected}; }`);
});

it('shows no color picker for an incomplete hsl() value', () => {
  expect(getPickers(createView('hsl(240, 100%)'))).toHaveLength(0);
});

function markEditable(view: EditorView) {
  view.contentDOM.contentEditable = 'true';
  view.contentDOM.ariaReadOnly = 'false';
}

it('keeps the picker enabled after an editable update', () => {
  const view = createView('#abc');
  markEditable(view);
  view.dispatch({ selection: { anchor: 0 } });
  expect(getPickers(view)[0].disabled).toBe(false);
});

it('disables the picker when showPicker is false', () => {
  const view = createView('#abc', [css(), colorView(false), colorTheme]);
  markEditable(view);
  view.dispatch({ selection: { anchor: 0 } });
  expect(getPickers(view)[0].disabled).toBe(true);
});

it('disables the picker when the editor is not editable', () => {
  const view = createView('#abc', [css(), color], { editable: false });
  view.dispatch({ selection: { anchor: 0 } });
  expect(getPickers(view)[0].disabled).toBe(true);
});

it('disables the picker when the editor is read-only', () => {
  const view = createView('#abc', [css(), color, EditorState.readOnly.of(true)]);
  view.dispatch({ selection: { anchor: 0 } });
  expect(getPickers(view)[0].disabled).toBe(true);
});

it.each([
  ['showPicker is false', [css(), colorView(false)]],
  ['the editor is read-only', [css(), color, EditorState.readOnly.of(true)]],
  ['the editor is not editable', [css(), color, EditorView.editable.of(false)]],
])('disables the first and the added pickers when %s', (_, extensions) => {
  const view = createView('#abc', extensions);
  expect(getPickers(view).map((picker) => picker.disabled)).toEqual([true]);

  view.dispatch({ changes: { from: view.state.doc.length, insert: '\nb { color: red; }' } });
  expect(getPickers(view).map((picker) => picker.disabled)).toEqual([true, true]);
});

it('updates the picker in the same update that changes readOnly', () => {
  const readOnly = new Compartment();
  const view = createView('#abc', [css(), color, readOnly.of([])]);
  expect(getPickers(view)[0].disabled).toBe(false);

  view.dispatch({ effects: readOnly.reconfigure(EditorState.readOnly.of(true)) });
  expect(getPickers(view)[0].disabled).toBe(true);
  view.dispatch({ effects: readOnly.reconfigure([]) });
  expect(getPickers(view)[0].disabled).toBe(false);
});

it('rebuilds decorations after the document or viewport changes', () => {
  const view = createView('#abc');
  expect(getPickers(view)).toHaveLength(1);

  view.dispatch({
    changes: { from: view.state.doc.length, insert: '\nb { color: red; }' },
  });
  expect(getPickers(view)).toHaveLength(2);

  view.dispatch({
    effects: EditorView.scrollIntoView(view.state.doc.length),
  });
  expect(getPickers(view).length).toBeGreaterThan(0);
});

it('reuses a color widget when the same color stays in place', () => {
  const view = createView('#abc');
  const picker = getPickers(view)[0];
  view.dispatch({
    changes: { from: view.state.doc.length, insert: ' ' },
  });
  expect(getPickers(view)[0]).toBe(picker);
});

it('replaces a color widget when the color position or alpha changes', () => {
  const view = createView('#ff464680');
  view.dispatch({
    changes: { from: 0, insert: ' ' },
  });
  expect(getPickers(view)[0].dataset.colorraw).toBe('#ff464680');

  view.dispatch({
    changes: {
      from: view.state.doc.toString().indexOf('#ff464680'),
      to: view.state.doc.toString().indexOf('#ff464680') + '#ff464680'.length,
      insert: '#ff464681',
    },
  });
  expect(getPickers(view)[0].dataset.colorraw).toBe('#ff464681');
});

it('ignores change events that do not come from a color picker', () => {
  const view = createView('#abc');
  const input = document.createElement('input');
  view.contentDOM.appendChild(input);
  input.dispatchEvent(new Event('change', { bubbles: true }));
  expect(view.state.doc.toString()).toBe('a { color: #abc; }');
});
