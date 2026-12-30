import { EditorState, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { hyperLink, hyperLinkExtension, hyperLinkStyle } from '..';

beforeAll(() => {
  Object.defineProperty(global.Range.prototype, 'getClientRects', {
    writable: true,
    value: jest.fn(() => ({
      length: 1,
      item: () => ({ bottom: 16, height: 16, left: 0, right: 100, top: 0, width: 100 }),
      [Symbol.iterator]: function* () {
        yield { bottom: 16, height: 16, left: 0, right: 100, top: 0, width: 100 };
      },
    })),
  });

  Object.defineProperty(global.Range.prototype, 'getBoundingClientRect', {
    writable: true,
    value: jest.fn(() => ({ bottom: 16, height: 16, left: 0, right: 100, top: 0, width: 100 })),
  });

  class MockIntersectionObserver {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
    takeRecords = jest.fn(() => []);
  }
  class MockResizeObserver {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  }
  global.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
  global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
  window.IntersectionObserver = global.IntersectionObserver;
  window.ResizeObserver = global.ResizeObserver;

  Object.defineProperty(global.HTMLElement.prototype, 'clientHeight', { get: () => 100 });
  Object.defineProperty(global.HTMLElement.prototype, 'clientWidth', { get: () => 500 });
  Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', { get: () => 100 });
  Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', { get: () => 500 });
});

const mounted: Array<{ view: EditorView; parent: HTMLElement }> = [];

function createView(doc: string, extensions: Extension[] = [hyperLink]) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    state: EditorState.create({ doc, extensions }),
    parent,
  });
  mounted.push({ view, parent });
  return { view, parent };
}

afterEach(() => {
  while (mounted.length) {
    const current = mounted.pop();
    current?.view.destroy();
    current?.parent.remove();
  }
});

function getLinkIcons(parent: HTMLElement) {
  return Array.from(parent.querySelectorAll<HTMLAnchorElement>('a.cm-hyper-link-icon'));
}

function getUnderlines(parent: HTMLElement) {
  return Array.from(parent.querySelectorAll('.cm-hyper-link-underline'));
}

describe('@uiw/codemirror-extensions-hyper-link', () => {
  describe('exports', () => {
    it('exports hyperLink, hyperLinkExtension, and hyperLinkStyle', () => {
      expect(hyperLink).toBeDefined();
      expect(typeof hyperLinkExtension).toBe('function');
      expect(hyperLinkStyle).toBeDefined();
    });

    it('creates a view plugin from hyperLinkExtension', () => {
      expect(hyperLinkExtension()).toBeDefined();
    });
  });

  describe('default URL detection', () => {
    it('renders a link icon after an https URL', () => {
      const url = 'https://uiwjs.github.io/react-codemirror';
      const { parent } = createView(url);
      const icons = getLinkIcons(parent);

      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('href')).toBe(url);
      expect(icons[0].target).toBe('_blank');
      expect(icons[0].rel).toBe('nofollow');
      expect(icons[0].querySelector('svg')).not.toBeNull();
    });

    it.each([
      ['http://example.com', 'http://example.com'],
      ['ftp://example.com/file', 'ftp://example.com/file'],
      ['HTTPS://EXAMPLE.COM', 'HTTPS://EXAMPLE.COM'],
      ['https://www.npmjs.com/package/@uiw/react-codemirror', 'https://www.npmjs.com/package/@uiw/react-codemirror'],
      ['https://example.com/path?query=1#hash', 'https://example.com/path?query=1#hash'],
      ['https://en.wikipedia.org/wiki/Foo_(bar)', 'https://en.wikipedia.org/wiki/Foo_(bar)'],
    ])('detects %s', (doc, expectedHref) => {
      const { parent } = createView(doc);
      const icons = getLinkIcons(parent);

      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('href')).toBe(expectedHref);
    });

    it('detects multiple URLs in the same document', () => {
      const doc = 'https://www.npmjs.com and https://github.com/uiwjs/react-codemirror';
      const { parent } = createView(doc);

      expect(getLinkIcons(parent).map((icon) => icon.getAttribute('href'))).toEqual([
        'https://www.npmjs.com',
        'https://github.com/uiwjs/react-codemirror',
      ]);
    });

    it('strips trailing punctuation from a URL', () => {
      const { parent } = createView('see https://example.com.');
      const icons = getLinkIcons(parent);

      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('href')).toBe('https://example.com');
    });

    it('detects URLs inside markdown and quoted strings', () => {
      const doc = `[url](https://www.npmjs.com)\nconst str = "https://www.npmjs.com/package/@uiw/react-codemirror"`;
      const { parent } = createView(doc);

      expect(getLinkIcons(parent).map((icon) => icon.getAttribute('href'))).toEqual([
        'https://www.npmjs.com',
        'https://www.npmjs.com/package/@uiw/react-codemirror',
      ]);
    });

    it.each([
      [`["https://a.com","https://b.com/c/"]`, ['https://a.com', 'https://b.com/c/']],
      [`['https://a.com','https://b.com']`, ['https://a.com', 'https://b.com']],
      ['`https://a.com`,`https://b.com`', ['https://a.com', 'https://b.com']],
      [`fetch("https://a.com").then(fn)`, ['https://a.com']],
      [`<a href="https://a.com">a</a><a href="https://b.com">b</a>`, ['https://a.com', 'https://b.com']],
      ['<https://a.com><br>', ['https://a.com']],
      [`["https://a.com/b_(c)","https://a.com/d"]`, ['https://a.com/b_(c)', 'https://a.com/d']],
      ["https://a.com/Rubik's_Cube", ["https://a.com/Rubik's_Cube"]],
    ])('ends a URL before quotes and tags: %s', (doc, expected) => {
      const { parent } = createView(doc);
      expect(getLinkIcons(parent).map((icon) => icon.getAttribute('href'))).toEqual(expected);
    });

    it.each(['plain text without a link', 'www.example.com', 'http://', 'https://.', 'https://a'])(
      'does not decorate %s',
      (doc) => {
        const { parent } = createView(doc);
        expect(getLinkIcons(parent)).toHaveLength(0);
      },
    );

    it('does not add underline marks on the default path', () => {
      const { parent } = createView('https://example.com');
      expect(getUnderlines(parent)).toHaveLength(0);
    });
  });

  describe('document updates', () => {
    it('adds a link icon after a URL is inserted', () => {
      const { view, parent } = createView('hello');
      expect(getLinkIcons(parent)).toHaveLength(0);

      view.dispatch({
        changes: { from: 5, insert: ' https://example.com' },
      });

      const icons = getLinkIcons(parent);
      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('href')).toBe('https://example.com');
    });

    it('removes a link icon after a URL is deleted', () => {
      const { view, parent } = createView('https://example.com');
      expect(getLinkIcons(parent)).toHaveLength(1);

      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: 'no link here' },
      });

      expect(getLinkIcons(parent)).toHaveLength(0);
    });
  });

  describe('custom regexp matching', () => {
    it('underlines custom matches and appends a link icon', () => {
      const { parent } = createView('Hyper Link', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
          match: { Hyper: 'https://google.com' },
        }),
        hyperLinkStyle,
      ]);

      const icons = getLinkIcons(parent);
      expect(getUnderlines(parent)).toHaveLength(1);
      expect(getUnderlines(parent)[0].textContent).toBe('Hyper');
      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('href')).toBe('https://google.com');
    });

    it('uses handle to rewrite the matched URL', () => {
      const handle = jest.fn((value: string, _input: string, from: number, to: number) => {
        expect(from).toBe(0);
        expect(to).toBe(5);
        return value === 'Hyper' ? 'https://google.com' : value;
      });
      const { parent } = createView('Hyper Link', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
          handle,
        }),
        hyperLinkStyle,
      ]);

      expect(handle).toHaveBeenCalled();
      expect(handle.mock.calls[0][0]).toBe('Hyper');
      expect(getLinkIcons(parent)[0].getAttribute('href')).toBe('https://google.com');
    });

    it('lets match override the handle result', () => {
      const { parent } = createView('Hyper Link', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
          handle: () => 'https://example.com',
          match: { Hyper: 'https://google.com' },
        }),
        hyperLinkStyle,
      ]);

      expect(getLinkIcons(parent)[0].getAttribute('href')).toBe('https://google.com');
    });

    it('keeps the matched text as the URL when handle is omitted', () => {
      const { parent } = createView('Hyper Link', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
        }),
        hyperLinkStyle,
      ]);

      expect(getLinkIcons(parent)[0].getAttribute('href')).toBe('Hyper');
    });

    it('does not rebuild decorations when only the selection changes', () => {
      const { view, parent } = createView('Hyper Link', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
          match: { Hyper: 'https://google.com' },
        }),
        hyperLinkStyle,
      ]);

      view.dispatch({ selection: { anchor: 1 } });
      expect(getLinkIcons(parent)).toHaveLength(1);
    });

    it('updates custom decorations when the document changes', () => {
      const { view, parent } = createView('Hyper', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
          match: { Hyper: 'https://google.com' },
        }),
        hyperLinkStyle,
      ]);

      expect(getLinkIcons(parent)).toHaveLength(1);

      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: 'Hyper Hyper' },
      });

      expect(getLinkIcons(parent)).toHaveLength(2);
      expect(getUnderlines(parent)).toHaveLength(2);
    });
  });

  describe('anchor option', () => {
    it('lets anchor customize the default link icon', () => {
      const anchor = jest.fn((dom: HTMLAnchorElement) => {
        dom.dataset.custom = 'yes';
        return dom;
      });
      const { parent } = createView('https://example.com', [hyperLinkExtension({ anchor }), hyperLinkStyle]);
      const icons = getLinkIcons(parent);

      expect(anchor).toHaveBeenCalled();
      expect(icons[0].dataset.custom).toBe('yes');
    });

    it('uses the element returned by anchor', () => {
      const { parent } = createView('Hyper', [
        hyperLinkExtension({
          regexp: /Hyper/gi,
          match: { Hyper: 'https://google.com' },
          anchor: (dom) => {
            const custom = document.createElement('a');
            custom.className = 'cm-hyper-link-icon custom-anchor';
            custom.href = `${dom.href}?from=anchor`;
            custom.textContent = 'open';
            return custom;
          },
        }),
        hyperLinkStyle,
      ]);

      const custom = parent.querySelector<HTMLAnchorElement>('a.custom-anchor');
      expect(custom).not.toBeNull();
      expect(custom?.textContent).toBe('open');
      expect(custom?.getAttribute('href')).toContain('from=anchor');
    });

    it('falls back to the default anchor when the callback returns nothing', () => {
      const { parent } = createView('https://example.com', [
        hyperLinkExtension({
          anchor: () => undefined as unknown as HTMLAnchorElement,
        }),
        hyperLinkStyle,
      ]);

      const icons = getLinkIcons(parent);
      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('href')).toBe('https://example.com');
    });
  });

  describe('hyperLinkStyle', () => {
    it('renders link icons when combined with hyperLinkExtension', () => {
      const { parent } = createView('https://example.com', [hyperLinkExtension(), hyperLinkStyle]);
      expect(getLinkIcons(parent)).toHaveLength(1);
    });
  });
});
