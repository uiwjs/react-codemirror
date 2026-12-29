import { GutterMarker, lineNumberMarkers, lineNumbers } from '@codemirror/view';
import { EditorState, Extension, RangeSet } from '@codemirror/state';

const getCursorLine = (state: EditorState) => state.doc.lineAt(state.selection.asSingle().ranges[0].to);

// The gutter is only drawn again when its markers change, so an empty marker follows the cursor
const cursorLineMarker = new (class extends GutterMarker {})();
const cursorLine = lineNumberMarkers.compute(['selection'], (state) =>
  RangeSet.of(cursorLineMarker.range(getCursorLine(state).from)),
);

function formatNumber() {
  return lineNumbers({
    formatNumber: (lineNo, state) => {
      if (lineNo > state.doc.lines) {
        return '0';
      }
      const cursorLine = getCursorLine(state).number;
      if (lineNo === cursorLine) {
        return '0';
      } else {
        return Math.abs(cursorLine - lineNo).toString();
      }
    },
  });
}

export const lineNumbersRelative: Extension = [formatNumber(), cursorLine];
