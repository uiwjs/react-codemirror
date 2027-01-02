import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { EditorSelection, EditorState, EditorStateConfig, StateEffect } from '@codemirror/state';
import { ExternalChange, getDefaultExtensions } from '@uiw/react-codemirror';
import { MergeView, MergeConfig, DirectMergeConfig } from '@codemirror/merge';
import { useStore } from './store';
import { CodeMirrorMergeProps } from './';
import { OriginalProps } from './Original';
import { ModifiedProps } from './Modified';
import { EditorView, ViewUpdate } from '@codemirror/view';
export interface InternalRef {
  container?: HTMLDivElement | null;
  view?: MergeView;
  original?: EditorStateConfig;
  modified?: EditorStateConfig;
  config?: DirectMergeConfig;
}

/** The selection to carry over when an editor is rebuilt. A selected range is only kept if the document is the same. */
const getSelection = (before: EditorState, { doc, selection }: EditorState) =>
  doc.eq(before.doc) ? before.selection : EditorSelection.single(selection.ranges[0].from);

const restoreSelection = (editor: EditorView, { ranges, mainIndex }: EditorSelection) => {
  if (ranges.every((range) => range.empty && range.from === 0)) return;
  const clamp = (pos: number) => Math.min(pos, editor.state.doc.length);
  editor.focus();
  editor.dispatch({
    selection: EditorSelection.create(
      ranges.map((range) => EditorSelection.range(clamp(range.anchor), clamp(range.head))),
      mainIndex,
    ),
  });
};

/** A change that comes from the `value` prop. `onChange` is not called for it, like in `@uiw/react-codemirror`. */
const isExternalChange = (vu: ViewUpdate) => vu.transactions.some((tr) => tr.annotation(ExternalChange));

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const Internal = React.forwardRef<InternalRef, CodeMirrorMergeProps>((props, ref) => {
  const {
    className,
    children,
    orientation,
    revertControls,
    highlightChanges,
    gutter,
    collapseUnchanged,
    destroyRerender = true,
    renderRevertControl,
    diffConfig,
    root,
    ...elmProps
  } = props;
  const { modified, modifiedExtension, original, originalExtension, theme, dispatch, ...otherStore } = useStore();
  const editor = useRef<HTMLDivElement>(null);
  const view = useRef<MergeView>();
  const opts = {
    orientation,
    revertControls,
    highlightChanges,
    gutter,
    collapseUnchanged,
    renderRevertControl,
    diffConfig,
    root,
  };

  // The listeners outlive this render, so they have to look up the latest `onChange`
  const onChange = useRef<{ original?: OriginalProps['onChange']; modified?: ModifiedProps['onChange'] }>({});
  onChange.current = { original: originalExtension?.onChange, modified: modifiedExtension?.onChange };

  const originalUpdateListener = EditorView.updateListener.of((vu: ViewUpdate) => {
    if (vu.docChanged && typeof onChange.current.original === 'function' && !isExternalChange(vu)) {
      const doc = vu.state.doc;
      const val = doc.toString();
      onChange.current.original(val, vu);
    }
  });

  const modifiedUpdateListener = EditorView.updateListener.of((vu: ViewUpdate) => {
    if (vu.docChanged && typeof onChange.current.modified === 'function' && !isExternalChange(vu)) {
      const doc = vu.state.doc;
      const val = doc.toString();
      onChange.current.modified(val, vu);
    }
  });

  useEffect(() => {
    if (!view.current && editor.current && originalExtension && modifiedExtension) {
      view.current = new MergeView({
        a: {
          ...original,
          extensions: [
            ...(originalExtension?.extension || []),
            ...getDefaultExtensions({ ...originalExtension?.option, theme }),
            originalUpdateListener,
          ],
        },
        b: {
          ...modified,
          extensions: [
            ...(modifiedExtension?.extension || []),
            ...getDefaultExtensions({ ...modifiedExtension?.option, theme }),
            modifiedUpdateListener,
          ],
        },
        parent: editor.current,
        ...opts,
      });
      dispatch!({ view: view.current });
    }
  }, [view, editor, originalExtension, modifiedExtension]);

  // Finish replacing the view before useImperativeHandle exposes its DOM to the parent.
  useIsomorphicLayoutEffect(() => {
    const originalState = view.current?.a.state;
    const modifiedState = view.current?.b.state;
    if (original && original.doc !== undefined && view.current) {
      const originalDoc = view.current?.a.state.doc.toString();
      if (originalDoc !== original.doc) {
        view.current?.a.dispatch({
          changes: { from: 0, to: originalDoc.length, insert: original.doc || '' },
          annotations: [ExternalChange.of(true)],
          // effects: StateEffect.reconfigure.of([
          //   ...(originalExtension?.extension || []),
          //   ...getDefaultExtensions({ ...originalExtension?.option, theme }),
          // ])
        });
      }
    }
    if (modified && modified.doc !== undefined && view.current) {
      const modifiedDoc = view.current?.b.state.doc.toString();
      if (modifiedDoc !== modified.doc) {
        view.current?.b.dispatch({
          changes: { from: 0, to: modifiedDoc.length, insert: modified.doc || '' },
          annotations: [ExternalChange.of(true)],
          // effects: StateEffect.reconfigure.of([
          //   ...(modifiedExtension?.extension || []),
          //   ...getDefaultExtensions({ ...modifiedExtension?.option, theme }),
          // ])
        });
      }
    }
    if (destroyRerender && view.current) {
      const originalSelection = getSelection(originalState!, view.current.a.state);
      const modifiedSelection = getSelection(modifiedState!, view.current.b.state);
      view.current.destroy();
      view.current = new MergeView({
        a: {
          ...original,
          extensions: [
            ...(originalExtension?.extension || []),
            ...getDefaultExtensions({ ...originalExtension?.option, theme }),
            originalUpdateListener,
          ],
        },
        b: {
          ...modified,
          extensions: [
            ...(modifiedExtension?.extension || []),
            ...getDefaultExtensions({ ...modifiedExtension?.option, theme }),
            modifiedUpdateListener,
          ],
        },
        parent: editor.current!,
        ...opts,
      });
      restoreSelection(view.current.a, originalSelection);
      restoreSelection(view.current.b, modifiedSelection);
    }
  }, [view, theme, editor.current, original, modified, originalExtension, modifiedExtension, destroyRerender]);

  useImperativeHandle(
    ref,
    () => ({
      container: editor.current,
      view: view.current,
      modified,
      original,
      config: {
        a: original!,
        b: modified!,
        parent: editor.current!,
        ...opts,
      },
    }),
    [editor, view, modified, original, opts],
  );

  useEffect(() => () => view.current && view.current.destroy(), []);

  useEffect(() => {
    if (view.current) {
      const opts: MergeConfig = {};
      if (otherStore.orientation !== orientation) {
        opts.orientation = orientation;
      }
      if (otherStore.revertControls !== revertControls) {
        opts.revertControls = revertControls;
      }
      if (otherStore.highlightChanges !== highlightChanges) {
        opts.highlightChanges = highlightChanges;
      }
      if (otherStore.gutter !== gutter) {
        opts.gutter = gutter;
      }
      if (otherStore.collapseUnchanged !== collapseUnchanged) {
        opts.collapseUnchanged = collapseUnchanged;
      }
      if (otherStore.renderRevertControl !== renderRevertControl) {
        opts.renderRevertControl = renderRevertControl;
      }
      if (Object.keys(opts).length && dispatch && view.current) {
        view.current.reconfigure({ ...opts });
        dispatch({ ...opts });
      }
    }
  }, [dispatch, view, orientation, revertControls, highlightChanges, gutter, collapseUnchanged, renderRevertControl]);

  const defaultClassNames = 'cm-merge-theme';
  return (
    <div ref={editor} className={`${defaultClassNames}${className ? ` ${className}` : ''}`} {...elmProps}>
      {children}
    </div>
  );
});

Internal.displayName = 'CodeMirrorMerge.Internal';
