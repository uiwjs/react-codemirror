import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import CodeMirrorMerge, { CodeMirrorMergeRef } from '..';
import { useStore } from '../store';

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

describe('CodeMirrorMerge rendering and updates', () => {
  it('exposes the merge view through a ref', () => {
    const ref = React.createRef<CodeMirrorMergeRef>();
    const { container } = render(
      <CodeMirrorMerge ref={ref} className="custom-merge" theme="dark">
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    expect(container.firstChild).toHaveProperty('className', 'cm-merge-theme custom-merge');
    expect(ref.current?.container).toBe(container.firstChild);
    expect(ref.current?.view?.dom).toBe(container.querySelector('.cm-mergeView'));
    expect(ref.current?.view?.a.state.doc.toString()).toBe('const a = 1;');
    expect(ref.current?.view?.b.state.doc.toString()).toBe('const b = 2;');
    expect(ref.current?.original?.doc).toBe('const a = 1;');
    expect(ref.current?.modified?.doc).toBe('const b = 2;');
    expect(ref.current?.config?.parent).toBe(container.firstChild);
  });

  it.each([true, false])('exposes the mounted scrollers after an update (destroyRerender: %s)', (destroyRerender) => {
    let scrollers: HTMLElement[] = [];
    const ref = (editor: CodeMirrorMergeRef | null) => {
      if (editor?.view) scrollers = [editor.view.a.scrollDOM, editor.view.b.scrollDOM];
    };
    const example = (value: string) => (
      <CodeMirrorMerge ref={ref} destroyRerender={destroyRerender}>
        <Original value="left" />
        <Modified value={value} />
      </CodeMirrorMerge>
    );

    const { container, rerender } = render(example('right'));
    rerender(example('changed'));

    const [original, modified] = getEditors(container);
    expect(scrollers[0]).toBe(original.scrollDOM);
    expect(scrollers[1]).toBe(modified.scrollDOM);
  });

  it('creates the merge view without custom extensions', () => {
    const { container } = render(
      <CodeMirrorMerge>
        <Original value="left" />
        <Modified value="right" />
      </CodeMirrorMerge>,
    );

    const [original, modified] = getEditors(container);
    expect(original.state.doc.toString()).toBe('left');
    expect(modified.state.doc.toString()).toBe('right');
  });

  it('updates the original document when the value changes', () => {
    const { container, rerender } = render(<Example />);
    rerender(<Example original="let next;" />);

    const [original] = getEditors(container);
    expect(original.state.doc.toString()).toBe('let next;');
  });

  it('updates documents without destroying the merge view', () => {
    const { container, rerender } = render(
      <CodeMirrorMerge destroyRerender={false}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    rerender(
      <CodeMirrorMerge destroyRerender={false}>
        <Original value="let next;" />
        <Modified value="let other;" />
      </CodeMirrorMerge>,
    );

    const [original, modified] = getEditors(container);
    expect(original.state.doc.toString()).toBe('let next;');
    expect(modified.state.doc.toString()).toBe('let other;');
  });

  it('clears the documents without destroying the merge view', () => {
    const { container, rerender } = render(
      <CodeMirrorMerge destroyRerender={false}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    rerender(
      <CodeMirrorMerge destroyRerender={false}>
        <Original value="" />
        <Modified value="" />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container).map((editor) => editor.state.doc.toString())).toEqual(['', '']);
  });

  it('calls onChange when either document changes', () => {
    const onOriginalChange = jest.fn();
    const onModifiedChange = jest.fn();
    const { container } = render(
      <CodeMirrorMerge destroyRerender={false}>
        <Original value="const a = 1;" onChange={onOriginalChange} />
        <Modified value="const b = 2;" onChange={onModifiedChange} />
      </CodeMirrorMerge>,
    );

    const [original, modified] = getEditors(container);
    original.dispatch({ changes: { from: 0, insert: 'x' } });
    modified.dispatch({ changes: { from: 0, insert: 'y' } });
    original.dispatch({ selection: { anchor: 1 } });

    expect(onOriginalChange).toHaveBeenCalledWith('xconst a = 1;', expect.anything());
    expect(onModifiedChange).toHaveBeenCalledWith('yconst b = 2;', expect.anything());
    expect(onOriginalChange).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])('calls the latest onChange after a re-render (destroyRerender: %s)', (destroyRerender) => {
    const first = jest.fn();
    const onOriginalChange = jest.fn();
    const onModifiedChange = jest.fn();
    const { container, rerender } = render(
      <CodeMirrorMerge destroyRerender={destroyRerender}>
        <Original value="const a = 1;" onChange={first} />
        <Modified value="const b = 2;" onChange={first} />
      </CodeMirrorMerge>,
    );
    rerender(
      <CodeMirrorMerge destroyRerender={destroyRerender}>
        <Original value="const a = 1;" onChange={onOriginalChange} />
        <Modified value="const b = 2;" onChange={onModifiedChange} />
      </CodeMirrorMerge>,
    );

    const [original, modified] = getEditors(container);
    original.dispatch({ changes: { from: 0, insert: 'x' } });
    modified.dispatch({ changes: { from: 0, insert: 'y' } });

    expect(first).not.toHaveBeenCalled();
    expect(onOriginalChange.mock.calls.map(([value]) => value)).toEqual(['xconst a = 1;']);
    expect(onModifiedChange.mock.calls.map(([value]) => value)).toEqual(['yconst b = 2;']);
  });

  it.each([true, false])('does not echo a new value to onChange (destroyRerender: %s)', (destroyRerender) => {
    const onChange = jest.fn();
    const { container, rerender } = render(
      <CodeMirrorMerge destroyRerender={destroyRerender}>
        <Original value="const a = 1;" onChange={onChange} />
        <Modified value="const b = 2;" onChange={onChange} />
      </CodeMirrorMerge>,
    );
    rerender(
      <CodeMirrorMerge destroyRerender={destroyRerender}>
        <Original value="let next;" onChange={onChange} />
        <Modified value="let other;" onChange={onChange} />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container).map((editor) => editor.state.doc.toString())).toEqual(['let next;', 'let other;']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores document updates when onChange is omitted', () => {
    const { container } = render(
      <CodeMirrorMerge destroyRerender={false}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    const [original, modified] = getEditors(container);
    expect(() => {
      original.dispatch({ changes: { from: 0, insert: 'x' } });
      modified.dispatch({ changes: { from: 0, insert: 'y' } });
    }).not.toThrow();
    expect(original.state.doc.toString()).toBe('xconst a = 1;');
    expect(modified.state.doc.toString()).toBe('yconst b = 2;');
  });

  it('reconfigures merge options after the view is created', () => {
    const renderRevertControl = () => document.createElement('button');
    const { container, rerender } = render(
      <CodeMirrorMerge
        orientation="a-b"
        revertControls="a-to-b"
        highlightChanges
        gutter
        collapseUnchanged={{ margin: 3, minSize: 4 }}
        renderRevertControl={renderRevertControl}
      >
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    rerender(
      <CodeMirrorMerge
        orientation="b-a"
        revertControls="b-to-a"
        highlightChanges={false}
        gutter={false}
        collapseUnchanged={{ margin: 1, minSize: 2 }}
        renderRevertControl={() => document.createElement('span')}
      >
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container)).toHaveLength(2);
  });

  it('destroys the merge view on unmount', () => {
    const { container, unmount } = render(<Example />);
    expect(getEditors(container)).toHaveLength(2);
    unmount();
    expect(container.querySelectorAll('.cm-editor')).toHaveLength(0);
  });

  it('does not create a merge view until both editors are present', () => {
    const { container, rerender } = render(
      <CodeMirrorMerge>
        <Original value="const a = 1;" />
      </CodeMirrorMerge>,
    );

    expect(container.querySelectorAll('.cm-editor')).toHaveLength(0);

    rerender(
      <CodeMirrorMerge>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container)).toHaveLength(2);
  });

  it('falls back to empty extensions when the store omits them', () => {
    function StoreSeed({ original, modified }: { original: string; modified: string }) {
      const { dispatch } = useStore();
      React.useEffect(() => {
        dispatch!({
          original: { doc: original },
          originalExtension: { option: {} },
          modified: { doc: modified },
          modifiedExtension: { option: {} },
        });
      }, [dispatch, original, modified]);
      return null;
    }

    const { container, rerender } = render(
      <CodeMirrorMerge>
        <StoreSeed original="left" modified="right" />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container).map((editor) => editor.state.doc.toString())).toEqual(['left', 'right']);

    rerender(
      <CodeMirrorMerge>
        <StoreSeed original="next-left" modified="next-right" />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container).map((editor) => editor.state.doc.toString())).toEqual(['next-left', 'next-right']);
  });

  it('reconfigures only the merge options that changed', () => {
    const collapseUnchanged = { margin: 3, minSize: 4 };
    const shared = {
      revertControls: 'a-to-b' as const,
      highlightChanges: true,
      gutter: true,
      collapseUnchanged,
    };
    const { container, rerender } = render(
      <CodeMirrorMerge orientation="a-b" {...shared}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    rerender(
      <CodeMirrorMerge orientation="b-a" {...shared}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    rerender(
      <CodeMirrorMerge orientation="b-a" {...shared} gutter={false}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    rerender(
      <CodeMirrorMerge orientation="a-b" {...shared} gutter={false}>
        <Original value="const a = 1;" />
        <Modified value="const b = 2;" />
      </CodeMirrorMerge>,
    );

    expect(getEditors(container)).toHaveLength(2);
  });
});

it('updates the revert buttons when renderRevertControl changes', async () => {
  const getControl = (text: string) => () => {
    const button = document.createElement('button');
    button.textContent = text;
    return button;
  };
  const getElement = (renderRevertControl: () => HTMLElement) => (
    <CodeMirrorMerge destroyRerender={false} revertControls="a-to-b" renderRevertControl={renderRevertControl}>
      <Original value="const a = 1;" />
      <Modified value="const b = 2;" />
    </CodeMirrorMerge>
  );
  const { container, rerender } = render(getElement(getControl('old')));
  const [editor] = getEditors(container);
  await waitFor(() => expect(container.querySelector('.cm-merge-revert')?.textContent).toBe('old'));

  rerender(getElement(getControl('new')));
  await waitFor(() => expect(container.querySelector('.cm-merge-revert')?.textContent).toBe('new'));
  expect(getEditors(container)[0]).toBe(editor);
});
