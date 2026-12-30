import { EditorView } from '@codemirror/view';
import { basicLight } from '..';

it('hides the gutter border of basicLight', () => {
  const view = new EditorView({ extensions: [basicLight], parent: document.body });
  expect(document.head.textContent).toContain('border-right-color: transparent;');
  view.destroy();
});
