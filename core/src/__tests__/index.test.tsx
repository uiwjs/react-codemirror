/* eslint-disable jest/no-conditional-expect */
import React, { useEffect, useRef } from 'react';
import renderer from 'react-test-renderer';
import { render, fireEvent, screen } from '@testing-library/react';
// import userEvent from '@testing-library/user-event';
// import '@testing-library/jest-dom';
import { EditorSelection, EditorState, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import CodeMirror, { ReactCodeMirrorRef } from '..';
import { useCodeMirror } from '../useCodeMirror';

const layoutRect = {
  x: 0,
  y: 0,
  top: 0,
  left: 0,
  bottom: 16,
  right: 100,
  width: 100,
  height: 16,
  toJSON: () => ({}),
};

function createClientRects() {
  const rects = [layoutRect] as unknown as DOMRectList;
  (rects as unknown as { item: (index: number) => typeof layoutRect | null }).item = (index: number) =>
    index === 0 ? layoutRect : null;
  return rects;
}

function installLayoutMocks() {
  const getClientRects = () => createClientRects();
  const getBoundingClientRect = () => layoutRect;

  Object.defineProperty(global.Range.prototype, 'getClientRects', {
    configurable: true,
    writable: true,
    value: getClientRects,
  });
  Object.defineProperty(global.Range.prototype, 'getBoundingClientRect', {
    configurable: true,
    writable: true,
    value: getBoundingClientRect,
  });
  Object.defineProperty(global.Element.prototype, 'getClientRects', {
    configurable: true,
    writable: true,
    value: getClientRects,
  });
  Object.defineProperty(global.Element.prototype, 'getBoundingClientRect', {
    configurable: true,
    writable: true,
    value: getBoundingClientRect,
  });
  Object.defineProperty(global.Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: () => undefined,
  });
}

// Setup JSDOM mocks for CodeMirror.
// Use plain functions instead of jest.fn(): tsbb enables resetMocks, which would
// otherwise clear mock implementations and make getClientRects() return undefined.
beforeAll(() => {
  installLayoutMocks();

  class MockIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  class MockResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  class MockMutationObserver {
    observe() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  global.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
  global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
  global.MutationObserver = MockMutationObserver as unknown as typeof MutationObserver;
  window.IntersectionObserver = global.IntersectionObserver;
  window.ResizeObserver = global.ResizeObserver;
  window.MutationObserver = global.MutationObserver;

  Object.defineProperty(global.HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 100 });
  Object.defineProperty(global.HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 500 });
  Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 100 });
  Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 500 });
});

beforeEach(() => {
  installLayoutMocks();
});

it('CodeMirror', async () => {
  const component = renderer.create(<CodeMirror />);
  let tree = component.toJSON();
  if (tree && !Array.isArray(tree)) {
    expect(tree.type).toEqual('div');
    expect(tree.props.className).toEqual('cm-theme-light');
  }
});

it('CodeMirror onChange', async () => {
  const handleChange = jest.fn((value) => {
    expect(value).toEqual('# title');
    return Array.isArray(value) ? value.join() : value;
  });
  render(<CodeMirror autoFocus value="console.log('Hello world!')" onChange={handleChange} />);
  const input = await screen.findByRole<HTMLInputElement>('textbox'); // findByRole('textbox');
  fireEvent.change(input, { target: { textContent: '# title' } });
  const elm = screen.queryByText('# title');
  expect(elm?.innerHTML).toEqual('# title');
});

it('CodeMirror onUpdate', async () => {
  render(
    <CodeMirror
      value="console.log('Hello world!')"
      autoFocus
      onUpdate={(viewUpdate) => {
        expect(viewUpdate.state.doc.length).toEqual(27);
      }}
    />,
  );
});

it('CodeMirror ref', async () => {
  function Demo() {
    const ref = useRef<ReactCodeMirrorRef>(null);
    useEffect(() => {
      expect(Object.keys(ref.current!)).toEqual(['editor', 'state', 'view']);
    }, [ref]);

    return <CodeMirror ref={ref} value="console.log('Hello world!')" />;
  }
  render(<Demo />);
});

it('CodeMirror theme', async () => {
  const component = renderer.create(<CodeMirror theme="dark" />);
  let tree = component.toJSON();
  if (tree && !Array.isArray(tree)) {
    expect(tree.type).toEqual('div');
    expect(tree.props.className).toEqual('cm-theme-dark');
  }
});

it('CodeMirror className', async () => {
  const component = renderer.create(<CodeMirror className="test" />);
  let tree = component.toJSON();
  if (tree && !Array.isArray(tree)) {
    expect(tree.type).toEqual('div');
    expect(tree.props.className).toEqual('cm-theme-light test');
  }
});

it('CodeMirror placeholder', async () => {
  render(<CodeMirror placeholder="Hello World" className="test" />);
  const elm = screen.queryByText('Hello World');
  expect(elm!.style['pointerEvents']).toEqual('none');
  expect(elm!.className).toEqual('cm-placeholder');
});

it('CodeMirror editable', async () => {
  render(<CodeMirror editable={false} className="test" />);
  const text = screen.getByRole('textbox');
  expect(text.className).toEqual('cm-content');
  expect(text.tagName).toEqual('DIV');
});

it("CodeMirror doesn't echo changes", async () => {
  const handleChange = jest.fn();
  const { rerender } = render(<CodeMirror value="value a" onChange={handleChange} />);
  rerender(<CodeMirror value="value b" onChange={handleChange} />);
  expect(handleChange).not.toHaveBeenCalled();
});

it('CodeMirror theme none and custom theme', async () => {
  const noneTree = renderer.create(<CodeMirror theme="none" />).toJSON();
  if (noneTree && !Array.isArray(noneTree)) {
    expect(noneTree.props.className).toEqual('cm-theme-none');
  }

  const customTheme = EditorView.theme({ '&': { color: 'red' } });
  const customTree = renderer.create(<CodeMirror theme={customTheme} />).toJSON();
  if (customTree && !Array.isArray(customTree)) {
    expect(customTree.props.className).toEqual('cm-theme');
  }
});

it('CodeMirror rejects a non-string value', () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => renderer.create(<CodeMirror value={1 as unknown as string} />)).toThrow(
    'value must be typeof string but got number',
  );
  spy.mockRestore();
});

it('CodeMirror statistics, create, dimensions, and setup options', async () => {
  const onStatistics = jest.fn();
  const onCreateEditor = jest.fn();
  const ref = React.createRef<ReactCodeMirrorRef>();

  render(
    <CodeMirror
      ref={ref}
      value={'hello\nworld'}
      height="200px"
      minHeight="100px"
      maxHeight="300px"
      width="400px"
      minWidth="200px"
      maxWidth="500px"
      readOnly
      indentWithTab={false}
      basicSetup={{ lineNumbers: false }}
      onStatistics={onStatistics}
      onCreateEditor={onCreateEditor}
    />,
  );

  expect(onCreateEditor).toHaveBeenCalled();
  expect(onStatistics).toHaveBeenCalled();
  expect(onStatistics.mock.calls[0][0].lineCount).toBe(2);

  ref.current?.view?.dispatch({
    changes: { from: 0, insert: '!' },
  });
  expect(onStatistics.mock.calls.length).toBeGreaterThan(1);
});

it('CodeMirror calls the latest onStatistics', () => {
  const extensions: Extension[] = [];
  const first = jest.fn();
  const second = jest.fn();
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="hello" extensions={extensions} onStatistics={first} />);
  rerender(<CodeMirror ref={ref} value="hello" extensions={extensions} onStatistics={second} />);
  first.mockClear();
  second.mockClear();

  ref.current?.view?.dispatch({ changes: { from: 5, insert: '!' } });

  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});

it('CodeMirror initialState and unmount cleanup', async () => {
  const json = EditorState.create({ doc: 'from json' }).toJSON();
  const onChange = jest.fn();
  const { unmount } = render(<CodeMirror value="typed" onChange={onChange} initialState={{ json }} />);
  unmount();
});

it('CodeMirror typing delays external value updates', async () => {
  jest.useFakeTimers();
  const onChange = jest.fn();
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="abc" onChange={onChange} />);

  ref.current?.view?.dispatch({
    changes: { from: 3, insert: 'd' },
  });
  expect(onChange).toHaveBeenCalledWith('abcd', expect.anything());

  rerender(<CodeMirror ref={ref} value="remote" onChange={onChange} />);
  expect(ref.current?.view?.state.doc.toString()).toBe('abcd');

  ref.current?.view?.dispatch({
    changes: { from: 4, insert: 'e' },
  });
  expect(onChange).toHaveBeenCalledWith('abcde', expect.anything());

  jest.advanceTimersByTime(250);
  expect(ref.current?.view?.state.doc.toString()).toBe('remote');
  jest.useRealTimers();
});

it('CodeMirror keeps the typed text when an older value was rendered late', () => {
  jest.useFakeTimers();
  const onChange = jest.fn();
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="abc" onChange={onChange} />);

  ref.current?.view?.dispatch({ changes: { from: 3, insert: 'd' } });
  ref.current?.view?.dispatch({ changes: { from: 4, insert: 'e' } });
  rerender(<CodeMirror ref={ref} value="abcd" onChange={onChange} />);
  rerender(<CodeMirror ref={ref} value="abcde" onChange={onChange} />);

  jest.advanceTimersByTime(250);
  expect(ref.current?.view?.state.doc.toString()).toBe('abcde');
  jest.useRealTimers();
});

it('CodeMirror cancels the typing latch on unmount', () => {
  jest.useFakeTimers();
  const onChange = jest.fn();
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { unmount } = render(<CodeMirror ref={ref} value="abc" onChange={onChange} />);

  ref.current?.view?.dispatch({
    changes: { from: 3, insert: 'd' },
  });
  unmount();
  jest.advanceTimersByTime(250);
  jest.useRealTimers();
});

it('useCodeMirror accepts an external container and undefined value', () => {
  function Demo() {
    const host = React.useRef<HTMLDivElement | null>(null);
    const [, setReady] = React.useState(false);
    React.useEffect(() => {
      setReady(true);
    }, []);
    useCodeMirror({
      container: host.current,
      value: undefined,
    });
    return <div ref={host} />;
  }

  render(<Demo />);
});

it('CodeMirror preserves selection in unmodified prefix when value updates', () => {
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="hello world" />);

  ref.current?.view?.dispatch({
    selection: EditorSelection.range(0, 5),
  });
  rerender(<CodeMirror ref={ref} value="hello world!" />);

  const main = ref.current!.view!.state.selection.main;
  expect(main.anchor).toBe(0);
  expect(main.head).toBe(5);
  expect(ref.current!.view!.state.doc.toString()).toBe('hello world!');
});

it('CodeMirror preserves selection in unmodified suffix when value updates', () => {
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="hello world" />);

  ref.current?.view?.dispatch({
    selection: EditorSelection.range(6, 11),
  });
  rerender(<CodeMirror ref={ref} value="HELLO world" />);

  const main = ref.current!.view!.state.selection.main;
  expect(main.anchor).toBe(6);
  expect(main.head).toBe(11);
  expect(ref.current!.view!.state.doc.toString()).toBe('HELLO world');
});

it('CodeMirror shifts cursor and backward selection when text is prepended', () => {
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="hello world" />);

  ref.current?.view?.dispatch({
    selection: EditorSelection.range(11, 6),
  });
  rerender(<CodeMirror ref={ref} value="XX hello world" />);

  const main = ref.current!.view!.state.selection.main;
  expect(main.anchor).toBe(14);
  expect(main.head).toBe(9);
});

it('CodeMirror preserves multiple selections across external update', () => {
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="alpha beta gamma" />);

  ref.current?.view?.dispatch({
    selection: EditorSelection.create([EditorSelection.range(0, 5), EditorSelection.range(11, 16)], 1),
  });
  rerender(<CodeMirror ref={ref} value="alpha BETA gamma" />);

  const selection = ref.current!.view!.state.selection;
  expect(selection.mainIndex).toBe(1);
  expect(selection.ranges.map((r) => [r.anchor, r.head])).toEqual([
    [0, 5],
    [11, 16],
  ]);
});

it('CodeMirror handles full replacement and clearing value with active selection', () => {
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} value="hello world" />);

  ref.current?.view?.dispatch({
    selection: EditorSelection.range(6, 11),
  });
  rerender(<CodeMirror ref={ref} value="hi" />);
  expect(ref.current!.view!.state.doc.toString()).toBe('hi');
  expect(ref.current!.view!.state.selection.main.head).toBeLessThanOrEqual(2);

  rerender(<CodeMirror ref={ref} value="" />);
  expect(ref.current!.view!.state.doc.toString()).toBe('');
  expect(ref.current!.view!.state.selection.main.head).toBe(0);
});

it('CodeMirror initialState keeps its document without a value', () => {
  const json = EditorState.create({ doc: 'saved content', selection: { anchor: 5 } }).toJSON();
  const ref = React.createRef<ReactCodeMirrorRef>();
  const { rerender } = render(<CodeMirror ref={ref} initialState={{ json }} />);
  expect(ref.current!.view!.state.doc.toString()).toBe('saved content');
  expect(ref.current!.view!.state.selection.main.anchor).toBe(5);

  rerender(<CodeMirror ref={ref} initialState={{ json }} value="new" />);
  expect(ref.current!.view!.state.doc.toString()).toBe('new');
});
