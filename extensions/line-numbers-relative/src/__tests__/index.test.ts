import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { lineNumbersRelative } from '..';

const getLineNumbers = (view: EditorView) =>
  Array.from(view.dom.querySelectorAll<HTMLElement>('.cm-lineNumbers .cm-gutterElement'))
    .filter((elm) => elm.style.visibility !== 'hidden')
    .map((elm) => elm.textContent);

it('counts the line numbers from the line of the cursor when it moves', () => {
  const view = new EditorView({
    state: EditorState.create({ doc: 'one\ntwo\nthree\nfour', extensions: [lineNumbersRelative] }),
    parent: document.body,
  });
  expect(getLineNumbers(view)).toEqual(['0', '1', '2', '3']);

  view.dispatch({ selection: { anchor: view.state.doc.line(3).from } });
  expect(getLineNumbers(view)).toEqual(['2', '1', '0', '1']);

  view.dispatch({ changes: { from: 0, insert: 'zero\n' } });
  expect(getLineNumbers(view)).toEqual(['3', '2', '1', '0', '1']);
  view.destroy();
});
