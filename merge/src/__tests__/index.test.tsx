import React from 'react';
import { render } from '@testing-library/react';
import { EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import CodeMirrorMerge from '..';

const Original = CodeMirrorMerge.Original;
const Modified = CodeMirrorMerge.Modified;

interface ExampleProps {
  original?: string;
  modified?: string;
  multiple?: boolean;
}

function Example({ original = 'const a = 1;', modified = 'const b = 2;', multiple = false }: ExampleProps) {
  const extensions = [EditorState.allowMultipleSelections.of(multiple)];
  return (
    <CodeMirrorMerge>
      <Original value={original} extensions={extensions} />
      <Modified value={modified} extensions={extensions} />
    </CodeMirrorMerge>
  );
}

const getEditors = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('.cm-editor')).map((dom) => EditorView.findFromDOM(dom)!);

const getRanges = (editor: EditorView) => editor.state.selection.ranges.map(({ anchor, head }) => [anchor, head]);

describe('CodeMirrorMerge selection after a re-render', () => {
  it.each([
    ['forward', 2, 8],
    ['backward', 8, 2],
    ['from the start', 0, 12],
  ])('keeps a selected range (%s)', (_, anchor, head) => {
    const { container, rerender } = render(<Example />);
    getEditors(container).forEach((editor) => editor.dispatch({ selection: { anchor, head } }));

    rerender(<Example />);
    rerender(<Example />);

    const [original, modified] = getEditors(container);
    expect(getRanges(original)).toEqual([[anchor, head]]);
    expect(getRanges(modified)).toEqual([[anchor, head]]);
  });

  it('keeps multiple selected ranges', () => {
    const { container, rerender } = render(<Example multiple />);
    const selection = EditorSelection.create([EditorSelection.range(0, 5), EditorSelection.range(6, 7)], 1);
    getEditors(container)[1].dispatch({ selection });

    rerender(<Example multiple />);

    const modified = getEditors(container)[1];
    expect(getRanges(modified)).toEqual([
      [0, 5],
      [6, 7],
    ]);
    expect(modified.state.selection.mainIndex).toBe(1);
  });

  it('keeps the cursor and the focus', () => {
    const { container, rerender } = render(<Example />);
    getEditors(container)[1].dispatch({ selection: { anchor: 4 } });

    rerender(<Example />);

    const modified = getEditors(container)[1];
    expect(getRanges(modified)).toEqual([[4, 4]]);
    expect(modified.contentDOM.ownerDocument.activeElement).toBe(modified.contentDOM);
  });

  it('does not take the focus when nothing was selected', () => {
    const { container, rerender } = render(<Example />);
    rerender(<Example />);
    expect(document.activeElement).toBe(document.body);
    expect(getEditors(container).map(getRanges)).toEqual([[[0, 0]], [[0, 0]]]);
  });

  it('does not select the new text when the value changes', () => {
    const { container, rerender } = render(<Example />);
    getEditors(container)[1].dispatch({ selection: { anchor: 2, head: 8 } });

    rerender(<Example modified="let c;" />);

    const modified = getEditors(container)[1];
    expect(modified.state.doc.toString()).toBe('let c;');
    expect(modified.state.selection.main.empty).toBe(true);
  });

  it('does not throw when the value is cleared', () => {
    const { container, rerender } = render(<Example />);
    getEditors(container)[1].dispatch({ selection: { anchor: 2, head: 8 } });

    rerender(<Example modified="" />);

    const modified = getEditors(container)[1];
    expect(modified.state.doc.toString()).toBe('');
    expect(getRanges(modified)).toEqual([[0, 0]]);
  });
});
