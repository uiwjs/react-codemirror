import { currentCompletions, startCompletion } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { mentions } from '..';

const users = [{ label: '@Walter White' }, { label: '@皮皮鲁' }, { label: '@鲁西西' }, { label: '@성덕선' }];

async function getLabels(doc: string) {
  const view = new EditorView({
    state: EditorState.create({ doc, selection: { anchor: doc.length }, extensions: [mentions(users)] }),
    parent: document.body,
  });
  startCompletion(view);
  await new Promise((resolve) => setTimeout(resolve, 200));
  const labels = currentCompletions(view.state).map(({ label }) => label);
  view.destroy();
  return labels;
}

it('suggests all users after @', async () => {
  expect(await getLabels('hello @')).toHaveLength(users.length);
});

it.each([
  ['hello @Wal', '@Walter White'],
  ['hello @皮', '@皮皮鲁'],
  ['hello @성덕', '@성덕선'],
])('suggests the matching user for %s', async (doc, label) => {
  expect(await getLabels(doc)).toEqual([label]);
});

it('suggests nothing without @', async () => {
  expect(await getLabels('hello @Walter ')).toEqual([]);
});
