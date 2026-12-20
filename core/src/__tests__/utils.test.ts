import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { getStatistics } from '../utils';

describe('getStatistics', () => {
  it('collects document and selection statistics', () => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const view = new EditorView({
      state: EditorState.create({
        doc: 'hello\nworld',
        selection: { anchor: 0, head: 5 },
      }),
      parent,
    });

    let statistics = getStatistics({ state: view.state } as never);
    view.dispatch({
      selection: { anchor: 0, head: 5 },
    });
    statistics = getStatistics({ state: view.state } as never);

    expect(statistics.length).toBe(11);
    expect(statistics.lineCount).toBe(2);
    expect(statistics.line.text).toBe('hello');
    expect(statistics.selectionCode).toBe('hello');
    expect(statistics.selections).toEqual(['hello']);
    expect(statistics.selectedText).toBe(true);
    expect(statistics.readOnly).toBe(false);
    expect(statistics.tabSize).toBeGreaterThan(0);
    expect(statistics.selectionAsSingle.from).toBe(0);

    view.destroy();
    parent.remove();
  });

  it('reports empty selection as unselected text', () => {
    const state = EditorState.create({ doc: 'abc', selection: { anchor: 1 } });
    const statistics = getStatistics({ state } as never);

    expect(statistics.selectedText).toBe(false);
    expect(statistics.selectionCode).toBe('');
    expect(statistics.ranges).toHaveLength(1);
  });
});
