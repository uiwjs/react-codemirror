import { EditorState, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { zebraStripes, type ZebraStripesOptions } from '..';

function getStripes(extension: Extension, className: string) {
  const view = new EditorView({
    state: EditorState.create({ doc: '1\n2\n3\n4\n5\n6\n7', extensions: [extension] }),
    parent: document.body,
  });
  const lines = Array.from(view.dom.querySelectorAll(`.cm-line.${className}`)).map((line) => line.textContent);
  view.destroy();
  return lines;
}

it('uses the className of its own options', () => {
  const first = zebraStripes({ className: 'first' });
  const second = zebraStripes({ className: 'second' });

  expect(getStripes(first, 'first')).toEqual(['2', '4', '6']);
  expect(getStripes(second, 'second')).toEqual(['2', '4', '6']);
});

it('gives the same stripes when the options are used again', () => {
  const options: ZebraStripesOptions = { lineNumber: [1, [3, 6]] };

  expect(getStripes(zebraStripes(options), 'cm-zebra-stripe')).toEqual(['1', '3', '4', '5', '6']);
  expect(getStripes(zebraStripes(options), 'cm-zebra-stripe')).toEqual(['1', '3', '4', '5', '6']);
  expect(options).toEqual({ lineNumber: [1, [3, 6]] });
});
