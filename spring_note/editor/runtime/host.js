// SpringNote document, selection, composition and command lifecycle.
(async () => {
  const bridge = () => window.flutter_inappwebview?.callHandler;
  const native = !!bridge() || new URLSearchParams(location.search).has('native');
  if (native && !bridge()) await new Promise(resolve => window.addEventListener('flutterInAppWebViewPlatformReady', resolve, { once: true }));
  const request = async message => {
    if (!bridge()) return null;
    const result = await window.flutter_inappwebview.callHandler('springNote', message);
    if (result?.error) throw new Error(result.error);
    return result;
  };
  let current = await request({ type: 'ready' }) || {
    id: 'preview', revision: 0, text: '# SpringNote\n\n在这里记录想法。',
    anchor: 0, head: 0, readOnly: false, dark: false,
  };
  const require = window.springNoteModules, File = window.File;
  delete window.springNoteModules;
  File.loadFile = async () => {};
  File.setTheme = () => {};
  File.isWin = true;
  require('5a');
  require('4c').init();
  const editor = window.editor, key = require('26');
  // Translate only the displayed resource URL. The Markdown keeps its original
  // relative image path and uses SpringNote's document-scoped image server.
  editor.imgEdit.getRealSrc = source => {
    if (!source || /^(https?:|data:|blob:)/i.test(source)) return source;
    if (source.startsWith('//')) return 'https:' + source;
    return new URL(encodeURIComponent(source), current.mediaBase || new URL('media/', location.href)).href;
  };
  let composing = false, applying = false, pending = null, pendingOpen = null, sequence = 0, timer;
  let navigation = 0;
  let publication = Promise.resolve(), commitWaiters = [];
  let lastModel = '', lastSelection = '', nativeSelection = [];
  const isComposing = () => composing || !!editor.isIME;
  function options(snapshot) {
    if (isComposing()) return;
    File.isLocked = !!snapshot.readOnly;
    editor.writingArea.contentEditable = snapshot.readOnly ? 'false' : 'true';
    editor.writingArea.spellcheck = false;
    if (editor.sourceView.cm) editor.sourceView.cm.setOption('readOnly', !!snapshot.readOnly);
    document.documentElement.dataset.theme = snapshot.dark ? 'dark' : 'light';
    document.documentElement.lang = snapshot.english ? 'en' : 'zh-CN';
    for (const [name, value] of Object.entries(snapshot.colors || {})) {
      if (/^#[\da-f]{6}$/i.test(value)) document.documentElement.style.setProperty(`--sn-${name}`, value);
    }
    updateToolbar();
  }
  function load(text) {
    File.decideLineEnding(text);
    editor.nodeMap.reset(); editor.reset(text); editor.undo.reset();
    File.bundle.savedContent = text; lastModel = editor.getMarkdown();
    editor.writingArea.classList.remove('ty-before-first-render');
  }
  function markdown() {
    const model = editor.getMarkdown();
    return model === lastModel ? current.text : model;
  }
  function linePosition(text, offset) {
    const before = text.slice(0, offset).replace(/\r\n/g, '\n');
    const line = before.split('\n').length - 1, ch = before.length - before.lastIndexOf('\n') - 1;
    const lineText = text.split(/\r?\n/)[line] || '';
    return { line, ch, lineText, textBefore: lineText.slice(0, ch) };
  }
  function offsetOf(text, pos) {
    if (!pos) return Math.min(current.head, text.length);
    const lines = text.split(/\r?\n/), line = Math.max(0, Math.min(pos.line, lines.length - 1));
    let ch = pos.ch;
    if (pos.afterIndent) ch = (/^((\s+)|([-+*]\s)|(\[( |x)\])|>|(\d+[.)]\s))+/i.exec(lines[line]) || [''])[0].length;
    if (ch === undefined) ch = pos.before ? lines[line].indexOf(pos.before) + pos.before.length : pos.beforeRegExp ? (new RegExp(pos.beforeRegExp).exec(lines[line])?.[0].length || 0) : 0;
    if (ch < 0) ch = lines[line].length;
    const end = Math.max(0, Math.min(ch, lines[line].length)), breaks = [...text.matchAll(/\r?\n/g)];
    return Math.min(text.length, line ? (breaks[line - 1]?.index ?? text.length) + (breaks[line - 1]?.[0].length ?? 0) + end : end);
  }
  function selection(text = markdown()) {
    if (editor.sourceView.inSourceMode) {
      const selected = editor.sourceView.cm.listSelections()[0];
      return { anchor: offsetOf(text, selected.anchor), head: offsetOf(text, selected.head) };
    }
    // CodeMirror owns its own selection; a DOM range would refer to stale rich
    // text. The language field has no body cursor, so retain the last position.
    if (document.activeElement?.classList.contains('ty-cm-lang-input')) {
      return { anchor: Math.min(current.anchor, text.length), head: Math.min(current.head, text.length) };
    }
    if (document.activeElement?.closest('.CodeMirror')) {
      const cm = document.activeElement.closest('.CodeMirror').CodeMirror;
      const range = cm.listSelections()[0];
      return { anchor: offsetOf(text, mapPosition(range.anchor)), head: offsetOf(text, mapPosition(range.head)) };
    }
    const original = editor.selection.getRangy();
    if (!original) return { anchor: Math.min(current.anchor, text.length), head: Math.min(current.head, text.length) };
    const focused = editor.focusCid, backward = original.isBackward;
    const point = start => {
      const range = original.cloneRange(); range.collapse(start);
      editor.selection.rangy.getSelection().setSingleRange(range);
      editor.focusCid = editor.getMarkElem(range.startContainer).attr('cid');
      return offsetOf(text, mapPosition());
    };
    try {
      const start = point(true), end = original.collapsed ? start : point(false);
      return backward ? { anchor: end, head: start } : { anchor: start, head: end };
    } finally {
      editor.selection.rangy.getSelection().setSingleRange(original, backward);
      editor.focusCid = focused;
    }
  }
  function mapPosition(cursor) {
    // The original one-shot source-mode mapper mutates the cursor object that
    // CodeMirror returns. Clone it for repeated host snapshots, or its Markdown
    // line number would be written back into CodeMirror's live selection.
    const prototype = window.CodeMirror.Doc.prototype, getCursor = prototype.getCursor;
    prototype.getCursor = function (...args) { return { ...(cursor || getCursor.apply(this, args)) }; };
    try { return editor.sourceView.getMarkdownPosition(); }
    finally { prototype.getCursor = getCursor; }
  }
  function select(text, anchor, head) {
    if (editor.sourceView.inSourceMode) {
      editor.sourceView.cm.setSelection(linePosition(text, anchor), linePosition(text, head)); return;
    }
    editor.sourceView.gotoLine(linePosition(text, anchor));
    const first = window.getSelection(), node = first?.anchorNode, offset = first?.anchorOffset;
    if (head !== anchor && node) {
      editor.sourceView.gotoLine(linePosition(text, head));
      const last = window.getSelection();
      if (last?.focusNode) last.setBaseAndExtent(node, offset, last.focusNode, last.focusOffset);
    }
  }
  function flush() {
    if (applying || isComposing()) return publication;
    if (!editor.sourceView.inSourceMode) editor.store(null, true);
    const text = markdown(), selected = selection(text), changed = text !== current.text;
    const selectedKey = JSON.stringify(selected);
    if (!changed && selectedKey === lastSelection) return publication;
    lastSelection = selectedKey; lastModel = editor.getMarkdown();
    current = { ...current, text, ...selected };
    return publication = request({ type: changed ? 'change' : 'selection', id: current.id, revision: current.revision,
      sequence: ++sequence, text, ...selected }).catch(showError);
  }
  function commit() {
    clearTimeout(timer);
    if (isComposing()) return new Promise(resolve => commitWaiters.push(resolve));
    return flush();
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(flush, 20); };
  function receive(next) {
    if (next.id !== current.id || next.revision < Math.max(current.revision, pending?.revision ?? 0)) return;
    if (next.revision === current.revision) {
      current = { ...current, readOnly: next.readOnly, dark: next.dark, english: next.english, colors: next.colors };
      options(current); return;
    }
    if (isComposing()) {
      if (next.text === current.text) current = { ...current, revision: next.revision };
      else pending = next;
      return;
    }
    applying = true;
    try {
      if (next.text !== current.text) File.reloadContent(next.text, { skipChangeCount: true, delayRefresh: false });
      current = next; lastModel = editor.getMarkdown();
      select(next.text, next.anchor, next.head); options(next);
    } finally { applying = false; }
  }
  function replaceDocument(next) {
    clearTimeout(timer); pending = null;
    applying = true;
    try {
      const sourceMode = editor.sourceView.inSourceMode;
      if (sourceMode) File.toggleSourceMode();
      current = next; sequence = 0; lastSelection = ''; nativeSelection = [];
      if (editor.searchPanel.isOpen()) editor.searchPanel.closePanel(true);
      load(next.text);
      select(next.text, next.anchor, next.head);
      if (sourceMode) File.toggleSourceMode();
      editor.sourceView.cm?.clearHistory();
      options(next);
      document.querySelector('content').scrollTop = 0;
    } finally { applying = false; }
    return current.id;
  }
  function openDocument(next, generation) {
    if (generation <= navigation) return Promise.resolve(null);
    navigation = generation;
    if (pendingOpen) { pendingOpen.resolve(null); pendingOpen = null; }
    if (isComposing()) return new Promise((resolve, reject) => { pendingOpen = { next, resolve, reject }; });
    return Promise.resolve(replaceDocument(next));
  }
  const editableEvent = event => editor.writingArea.contains(event.target) || document.querySelector('#typora-source').contains(event.target);
  function closeHistoryGroup() {
    editor.undo.endSnap(true);
    const cm = editor.sourceView.inSourceMode ? editor.sourceView.cm : document.activeElement?.closest('.CodeMirror')?.CodeMirror;
    cm?.doc.changeGeneration(true);
  }
  const searchPanel = editor.searchPanel;
  const searchInput = document.querySelector('#search-panel-input');
  let reopenedSearch = null;
  searchInput.addEventListener('input', () => { reopenedSearch = null; });
  const updateSearchIndex = searchPanel.updateIndexUI;
  searchPanel.updateIndexUI = function () {
    updateSearchIndex.call(this);
    if (!this.isOpen() || reopenedSearch?.query !== searchInput.value) reopenedSearch = null;
    if (!reopenedSearch || reopenedSearch.query !== this.searchStatus.searchText) return;
    const { steps } = reopenedSearch;
    reopenedSearch = null;
    if (this.searchStatus.curSelection) {
      for (const backwards of steps) this.highlightNext(backwards);
    }
  };
  document.addEventListener('keydown', event => {
    if (event.altKey) return;
    const letter = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    const field = event.target instanceof Element ? event.target.closest('input, textarea') : null;
    if (modifier && (letter === 'z' || letter === 'y') && field && !field.closest('.CodeMirror')) {
      // Keep the browser's field history and stop the document shortcut handlers.
      event.stopPropagation();
      return;
    }
    if (modifier && (letter === 'f' || letter === 'h')) reopenedSearch = null;
    const findNavigation = (!modifier && letter === 'f3') || (modifier && letter === 'g');
    if (!findNavigation || event.isComposing || isComposing()) return;
    if (field && !field.closest('#md-searchpanel, .CodeMirror')) return;
    event.preventDefault();
    event.stopPropagation();
    if (searchPanel.isOpen()) {
      if (reopenedSearch?.query === searchInput.value) reopenedSearch.steps.push(event.shiftKey);
      else searchPanel.highlightNext(event.shiftKey);
      return;
    }
    const query = searchInput.value;
    searchPanel.showPanel(false, true);
    if (!query) return;
    if (searchInput.value !== query) {
      searchInput.value = query;
      searchInput.select();
      searchPanel.doSearch(query);
    }
    // Reopening restores the current match asynchronously. Replay steps once it exists.
    reopenedSearch = { query, steps: [event.shiftKey] };
  }, true);
  document.addEventListener('compositionstart', event => {
    if (editableEvent(event)) { closeHistoryGroup(); composing = true; clearTimeout(timer); }
  }, true);
  document.addEventListener('compositionend', event => {
    if (!editableEvent(event)) return;
    setTimeout(async () => {
      composing = false;
      closeHistoryGroup();
      if (commitWaiters.length) {
        // Let the original rich/CodeMirror composition handlers finish first.
        await new Promise(resolve => setTimeout(resolve, 20));
        await flush();
        const waiters = commitWaiters; commitWaiters = [];
        waiters.forEach(resolve => resolve());
      }
      if (pendingOpen) {
        const { next, resolve, reject } = pendingOpen; pendingOpen = null;
        try { resolve(replaceDocument(next)); } catch (error) { reject(error); }
      }
      if (pending) { const next = pending; pending = null; receive(next); }
      options(current);
      schedule();
    }, 0);
  }, true);
  document.addEventListener('input', event => { if (editableEvent(event)) schedule(); });
  document.addEventListener('beforeinput', event => {
    if (!event.isTrusted || event.inputType !== 'deleteByCut' ||
        editor.sourceView.inSourceMode || !editor.writingArea.contains(event.target) ||
        !event.target.isContentEditable || event.target.closest('.CodeMirror')) return;
    // The browser writes the cut clipboard data before sending deleteByCut.
    // Use the rich editor's selection deletion to keep its model and undo in sync.
    event.preventDefault();
    event.stopPropagation();
    if (current.readOnly || isComposing()) return;
    const range = editor.selection.getRangy();
    if (!range || range.collapsed) return;
    closeHistoryGroup();
    editor.UserOp.backspaceHandler(editor, null, 'delSelection');
    schedule();
  }, true);
  document.addEventListener('paste', event => {
    window.springNoteClipboardText = event.clipboardData?.getData('text/plain') || '';
    const images = [...(event.clipboardData?.files || [])].filter(file => file.type.startsWith('image/'));
    if (!images.length || !editableEvent(event)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!native || current.readOnly || isComposing()) return;
    const documentId = current.id;
    void (async () => {
      for (const file of images) {
        if (file.size > 32 * 1024 * 1024) throw new Error('图片不能超过 32 MB');
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file);
        });
        if (current.id !== documentId) return;
        const path = await request({ type: 'image', id: documentId, name: file.name || 'paste.png', data });
        if (typeof path !== 'string' || current.readOnly || current.id !== documentId) return;
        if (editor.sourceView.inSourceMode) editor.sourceView.cm.replaceSelection(`![](${path})`);
        else editor.imgEdit.insertImageFromURL(path);
      }
      schedule();
    })().catch(showError);
  }, true);
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection(), next = [sel?.anchorNode, sel?.anchorOffset, sel?.focusNode, sel?.focusOffset];
    if (next.every((value, i) => value === nativeSelection[i])) return;
    nativeSelection = next;
    if (!applying && !isComposing() && (editor.writingArea.contains(document.activeElement) || editor.sourceView.inSourceMode)) schedule();
  });
  const changeCount = File.updateChangeCount;
  File.updateChangeCount = function (...args) { const result = changeCount.apply(this, args); if (!applying) schedule(); return result; };
  const formattingKeys = new Map([
    ['ctrl+b', ['inline', 'strong']], ['ctrl+i', ['inline', 'em']], ['ctrl+u', ['inline', 'underline']],
    ['ctrl+shift+`', ['inline', 'code']], ['ctrl+shift+x', ['inline', 'del']], ['ctrl+k', ['inline', 'link']],
    ['ctrl+shift+k', ['code']], ['ctrl+shift+q', ['quote']],
    ['ctrl+shift+l', ['list', 'ul']], ['ctrl+shift+7', ['list', 'ol']], ['ctrl+shift+m', ['list', 'tasklist']],
    ...Array.from({ length: 7 }, (_, level) => [`ctrl+${level}`, ['heading', level]]),
  ]);

  function sourceInlineFormat(original, from, to, leftLimit, rightLimit, value, edit) {
    const selected = original.slice(from, to);
    const before = original.slice(leftLimit, from), after = original.slice(to, rightLimit);
    let [open, close] = editor.stylize.CONST.SyntaxMap[value];
    const outsideLeft = value === 'code' ? /(`+)( ?)$/.exec(before) : null;
    const outsideRight = value === 'code' ? /^( ?)(`+)/.exec(after) : null;
    const inside = value === 'code'
      ? outsideLeft && outsideRight && outsideLeft[1] === outsideRight[2] && outsideLeft[2] === outsideRight[1]
      : before.endsWith(open) && after.startsWith(close) && (value !== 'em' ||
        ((/\*+$/.exec(before)[0].length % 2) && (/^\*+/.exec(after)[0].length % 2)));
    if (value !== 'link' && inside) {
      edit(from - (outsideLeft?.[0] || open).length, from, '');
      edit(to, to + (outsideRight?.[0] || close).length, '');
      return;
    }

    if (value === 'code') {
      const wrapped = /^(`+)([\s\S]*?)\1$/.exec(selected);
      if (wrapped && wrapped[2] && !wrapped[2].startsWith('`') && !wrapped[2].endsWith('`')) {
        const padding = wrapped[2].startsWith(' ') && wrapped[2].endsWith(' ') && !!wrapped[2].trim();
        const size = wrapped[1].length + Number(padding);
        edit(from, from + size, '');
        edit(to - size, to, '');
        return;
      }
      const marker = '`'.repeat((selected.match(/`+/g) || []).reduce((length, run) => Math.max(length, run.length + 1), 1));
      const padding = /^`|`$/.test(selected) || (selected.startsWith(' ') && selected.endsWith(' ') && !!selected.trim());
      open = marker + (padding ? ' ' : '');
      close = (padding ? ' ' : '') + marker;
    } else if (value !== 'link' && selected.length >= open.length + close.length &&
               selected.startsWith(open) && selected.endsWith(close) &&
               (value !== 'em' || ((/^\*+/.exec(selected)[0].length % 2) && (/\*+$/.exec(selected)[0].length % 2)))) {
      edit(from, from + open.length, '');
      edit(to - close.length, to, '');
      return;
    }
    edit(from, from, open);
    edit(to, to, close, true);
  }

  function sourceFormat(action, value) {
    const cm = editor.sourceView.cm, doc = cm.getDoc(), selections = doc.listSelections();
    const original = doc.getValue('\n'), edits = [], linkDestinations = new Map();
    const index = (line, ch = 0) => doc.indexFromPos({ line, ch });
    const edit = (from, to, text, keepBefore = false) => {
      if (text !== original.slice(from, to)) edits.push({ from, to, text, keepBefore });
    };

    if (action === 'inline') {
      selections.forEach((range, i) => {
        const from = doc.indexFromPos(range.from()), to = doc.indexFromPos(range.to());
        const previous = selections[i - 1], next = selections[i + 1];
        const first = range.from().line, last = range.to().line;
        const leftLimit = Math.max(index(first), previous ? doc.indexFromPos(previous.to()) : 0);
        const rightLimit = Math.min(index(last, doc.getLine(last).length), next ? doc.indexFromPos(next.from()) : original.length);
        if (value === 'link') {
          const lineStart = index(first);
          if (first === last) {
            const links = /(?<![!\\])\[(?:\\.|[^\]\\])*\]\([ \t]*(<[^>]*>|(?:\\.|[^()\s\\]|\((?:\\.|[^()\\])*\))*)(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*\)/dg;
            for (const link of doc.getLine(first).matchAll(links)) {
              if (from < lineStart + link.index || to > lineStart + link.index + link[0].length) continue;
              const [start, end] = link.indices[1];
              linkDestinations.set(i, { from: lineStart + start, to: lineStart + end, offset: 0 });
              return;
            }
          } else if (/\n[ \t]*\n/.test(original.slice(from, to))) {
            return;
          }
          sourceInlineFormat(original, from, to, leftLimit, rightLimit, value, edit);
          if (from !== to) linkDestinations.set(i, { from: to, to, offset: 2 });
        } else if (first === last) {
          sourceInlineFormat(original, from, to, leftLimit, rightLimit, value, edit);
        } else {
          for (let line = first; line <= last; line++) {
            const text = doc.getLine(line);
            const prefix = /^(?:[ \t]*>[ \t]?)*[ \t]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)?(?:#{1,6}[ \t]+)?/.exec(text)[0].length;
            const start = Math.max(from, index(line, prefix)), end = Math.min(to, index(line, text.trimEnd().length));
            if (start < end) sourceInlineFormat(original, start, end, Math.max(leftLimit, index(line, prefix)), Math.min(rightLimit, index(line, text.length)), value, edit);
          }
        }
      });
    } else {
      const blocks = [];
      for (const range of selections) {
        const from = range.from(), to = range.to();
        const last = to.line > from.line && to.ch === 0 ? to.line - 1 : to.line;
        const previous = blocks.at(-1);
        if (previous && from.line <= previous.last) previous.last = Math.max(previous.last, last);
        else blocks.push({ first: from.line, last });
      }
      if (action === 'code') {
        const fenceBlocks = [];
        let opening;
        for (let line = doc.firstLine(); line <= doc.lastLine(); line++) {
          const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(doc.getLine(line));
          if (!match) continue;
          const [, marker, rest] = match;
          if (!opening) {
            if (marker[0] !== '`' || !rest.includes('`')) opening = { line, marker };
          } else if (marker[0] === opening.marker[0] && marker.length >= opening.marker.length && !rest.trim()) {
            fenceBlocks.push({ first: opening.line, last: line });
            opening = null;
          }
        }
        const removed = new Set();
        for (const { first, last } of blocks) {
          const fence = fenceBlocks.find(block => block.first <= first && last <= block.last);
          if (fence) {
            if (removed.has(fence)) continue;
            removed.add(fence);
            if (fence.last === fence.first + 1) {
              edit(index(fence.first), index(fence.last, doc.getLine(fence.last).length), '');
              continue;
            }
            edit(index(fence.first), index(fence.first + 1), '');
            edit(index(fence.last - 1, doc.getLine(fence.last - 1).length), index(fence.last, doc.getLine(fence.last).length), '');
          } else {
            const from = index(first), to = index(last, doc.getLine(last).length);
            const backticks = original.slice(from, to).match(/`+/g) || [];
            const marker = '`'.repeat(backticks.reduce((length, run) => Math.max(length, run.length + 1), 3));
            edit(from, from, `${marker}\n`);
            edit(to, to, `\n${marker}`, true);
          }
        }
      } else {
        const pattern = action === 'quote' ? /^>[ \t]?/ : action === 'heading' ? /^#{1,6}(?:[ \t]+|$)/ : /^(?:[-+*]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\](?:[ \t]+|$))?/;
        const listType = prefix => /\[[ xX]\]/.test(prefix) ? 'tasklist' : /^\d/.test(prefix) ? 'ol' : 'ul';
        for (const { first, last } of blocks) {
          const lines = [];
          for (let line = first; line <= last; line++) {
            const text = doc.getLine(line);
            const base = (action === 'quote' ? /^[ \t]*/ : /^(?:[ \t]*>[ \t]?)*[ \t]*/).exec(text)[0].length;
            const content = text.slice(base);
            const prefix = pattern.exec(content)?.[0] || '';
            lines.push({ line, base, content, prefix });
          }
          const toggleOff = action !== 'heading' && lines.some(({ prefix }) => prefix) && lines.every(({ content, prefix }) => !content ||
            (prefix && (action === 'quote' || listType(prefix) === value)));
          const numbers = new Map();
          for (const { line, base, content, prefix } of lines) {
            if (!content && first !== last && action !== 'quote') continue;
            let replacement = '';
            if (action === 'heading') replacement = value ? `${'#'.repeat(value)} ` : '';
            else if (action === 'quote' && !toggleOff) replacement = prefix || (content || first === last ? '> ' : '>');
            else if (action === 'list' && !toggleOff) {
              const number = (numbers.get(base) || 0) + 1;
              numbers.set(base, number);
              if (value === 'ol') replacement = `${number}. `;
              else if (value === 'tasklist') replacement = prefix && listType(prefix) === value ? prefix : '- [ ] ';
              else replacement = '- ';
            }
            edit(index(line, base), index(line, base + prefix.length), replacement);
            if (action === 'heading' && !value && prefix) {
              const body = content.slice(prefix.length);
              const closing = /(?:^[ \t]*|[ \t]+)#+[ \t]*$/.exec(body);
              if (closing) edit(index(line, base + prefix.length + closing.index), index(line, base + content.length), '');
            }
          }
        }
      }
    }

    if (!edits.length && !linkDestinations.size) return;
    edits.sort((a, b) => a.from - b.from || a.to - b.to || Number(a.keepBefore) - Number(b.keepBefore));
    // Anchor and head stay inside added syntax, including for backward selections.
    const remap = position => {
      let offset = 0;
      for (const { from, to, text, keepBefore } of edits) {
        if (position < from || (position === from && keepBefore)) break;
        if (position < to) return from + offset + text.length;
        offset += text.length - (to - from);
      }
      return position + offset;
    };
    const mapped = selections.map(({ anchor, head }, i) => {
      const destination = linkDestinations.get(i);
      if (destination) {
        return { anchor: remap(destination.from) + destination.offset, head: remap(destination.to) + destination.offset };
      }
      return { anchor: remap(doc.indexFromPos(anchor)), head: remap(doc.indexFromPos(head)) };
    });
    const primary = selections.findIndex(({ head }) => CodeMirror.cmpPos(head, doc.getCursor('head')) === 0);
    cm.operation(() => {
      if (edits.length) doc.changeGeneration(true);
      if (action === 'code') {
        // CodeMirror gives each multiline insertion its own undo entry.
        const start = edits[0].from, replacement = [];
        let end = start;
        for (const { from, to, text } of edits) {
          replacement.push(original.slice(end, from), text);
          end = to;
        }
        doc.replaceRange(replacement.join(''), doc.posFromIndex(start), doc.posFromIndex(end), 'format');
      } else {
        for (const { from, to, text } of edits.reverse()) doc.replaceRange(text, doc.posFromIndex(from), doc.posFromIndex(to), 'format');
      }
      doc.setSelections(mapped.map(({ anchor, head }) => ({ anchor: doc.posFromIndex(anchor), head: doc.posFromIndex(head) })), primary);
      if (edits.length) doc.changeGeneration(true);
    });
  }

  function richLink() {
    function selectedLink() {
      const range = editor.selection.getRangy();
      if (!range) return null;
      const link = editor.getJQueryElem(range.startContainer).closest('[md-inline="link"], [md-inline="reflink"], [md-inline="autolink"]')[0];
      return link?.contains(range.endContainer) ? link : null;
    }
    function selectDestination(link) {
      const destination = link.querySelector('.md-url');
      if (!destination) return;
      link.classList.add('md-expand');
      const range = editor.selection.rangy.createRange();
      const opening = destination.previousElementSibling;
      const openingText = opening?.textContent || '';
      // The browser can put the first URL text next to the opening delimiter until the editor renders it.
      if (!destination.textContent && openingText.startsWith('](') && openingText.length > 2) {
        range.moveToBookmark({ containerNode: opening, start: 2, end: openingText.length });
      } else {
        range.selectNodeContents(destination);
      }
      if (!range.collapsed) editor.selection.deRange(range);
      editor.selection.setRange(range, true);
    }

    const link = selectedLink();
    if (link) {
      selectDestination(link);
      return;
    }
    const documentId = current.id;
    editor.stylize.toggleStyle('link');
    // The link URL element is available after the editor finishes rendering.
    setTimeout(() => {
      if (current.id !== documentId || current.readOnly || isComposing() || !editor.writingArea.contains(document.activeElement)) return;
      const inserted = selectedLink();
      if (inserted?.querySelector('a')?.textContent) selectDestination(inserted);
    }, 0);
  }

  function command(action, value) {
    if (isComposing() || (current.readOnly && action !== 'source' && action !== 'find')) return;
    if (action === 'undo' || action === 'redo') ClientCommand[action]();
    if (editor.sourceView.inSourceMode && ['inline', 'heading', 'code', 'quote', 'list'].includes(action)) {
      sourceFormat(action, value);
    } else {
      if (action === 'inline') {
        if (value === 'link') richLink();
        else editor.stylize.toggleStyle(value);
      }
      if (action === 'heading') editor.stylize.changeBlock(value ? `header${value}` : 'paragraph');
      if (action === 'code') editor.stylize.toggleFences();
      if (action === 'quote') editor.stylize.toggleIndent('blockquote');
      if (action === 'list') editor.stylize.toggleIndent(value);
    }
    if (action === 'source') File.toggleSourceMode();
    if (action === 'find') editor.searchPanel.showPanel();
    updateToolbar();
    schedule();
  }
  for (const [shortcut, action, value] of [
    ['ctrl+z', 'undo'], ['ctrl+y', 'redo'], ['ctrl+shift+z', 'redo'],
    ['ctrl+/', 'source'], ['ctrl+f', 'find'],
  ]) {
    // Some browser-host commands are already registered by the original editor.
    // Replace that binding so one keypress runs exactly one command.
    key.unbind(shortcut, 'all');
    key(shortcut, () => { command(action, value); return false; });
  }
  for (const shortcut of formattingKeys.keys()) key.unbind(shortcut, 'all');
  document.addEventListener('keydown', event => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.isComposing || !(event.target instanceof Element) || !editableEvent(event)) return;
    if (event.target.closest('input, textarea') && !event.target.closest('.CodeMirror')) return;
    // Use the physical digit and backquote codes when Shift changes event.key.
    const name = /^Digit[0-9]$/.test(event.code) ? event.code.at(-1) : event.code === 'Backquote' ? '`' : event.key.toLowerCase();
    const format = formattingKeys.get(`ctrl+${event.shiftKey ? 'shift+' : ''}${name}`);
    if (!format) return;
    event.preventDefault();
    event.stopPropagation();
    command(...format);
  }, true);
  key('ctrl+s', () => { flush(); return false; });
  const toolbar = document.createElement('nav'); toolbar.id = 'editor-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  const controls = [
    ['撤销', 'Undo', 'Ctrl+Z', 'undo', null, 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12', '0 0 24 26'],
    ['重做', 'Redo', 'Ctrl+Y', 'redo', null, 'm15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12', '0 0 24 26'],
    ['加粗', 'Bold', 'Ctrl+B', 'inline', 'strong', 'M7 12h6a4 4 0 0 0 0-8H7v16h7a4 4 0 0 0 0-8H7'],
    ['斜体', 'Italic', 'Ctrl+I', 'inline', 'em', 'M10 4h9M5 20h9M15 4 9 20'],
    ['二级标题', 'Heading 2', 'Ctrl+2', 'heading', 2, 'M4 5v14M14 5v14M4 12h10m4-1a2 2 0 0 1 4 0c0 2-4 3-4 5h4'],
    ['引用', 'Quote', 'Ctrl+Shift+Q', 'quote', null, 'M4 5h6v7H4V5Zm10 0h6v7h-6V5ZM10 12c0 4-2 6-6 7m16-7c0 4-2 6-6 7'],
    ['代码块', 'Code block', 'Ctrl+Shift+K', 'code', null, 'M9 8 5 12l4 4m6-8 4 4-4 4M3 3h18v18H3V3Z'],
    ['源码模式', 'Source mode', 'Ctrl+/', 'source', null, 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16'],
  ];
  for (const [label, english, shortcut, action, value, path, viewBox] of controls) {
    const button = document.createElement('button'); button.type = 'button';
    button.dataset.action = action;
    button.setAttribute('aria-keyshortcuts', shortcut.replace('Ctrl', 'Control'));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', viewBox || '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const shape = document.createElementNS(svg.namespaceURI, 'path'); shape.setAttribute('d', path); svg.append(shape);
    button.append(svg);
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', () => command(action, value)); toolbar.append(button);
  }
  function updateToolbar() {
    if (!toolbar) return;
    toolbar.setAttribute('aria-label', current.english ? 'Formatting' : '编辑工具栏');
    [...toolbar.querySelectorAll('button')].forEach((button, i) => {
      const [label, english, shortcut, action] = controls[i];
      const text = current.english ? english : label;
      button.setAttribute('aria-label', text); button.title = `${text} (${shortcut})`;
      button.disabled = !!current.readOnly && action !== 'source';
      if (action === 'source') button.setAttribute('aria-pressed', String(!!editor.sourceView.inSourceMode));
    });
  }
  document.body.append(toolbar);
  function showError(error) {
    console.error(error);
    let alert = document.querySelector('#editor-error');
    if (!alert) { alert = document.createElement('div'); alert.id = 'editor-error'; alert.setAttribute('role','alert'); document.body.append(alert); }
    alert.textContent = error.message || String(error);
  }
  load(current.text); options(current); select(current.text, current.anchor, current.head);
  window.springNoteEditor = { receive, openDocument, command, flush, commit, snapshot: () => ({ id: current.id, text: markdown(), selection: selection(), composing: isComposing() }) };
  window.JSBridge.showInBrowser = url => request({ type: 'link', url });
  window.addEventListener('pagehide', () => { clearTimeout(timer); if (!isComposing()) flush(); });
  window.addEventListener('blur', () => { if (!isComposing()) flush(); });
  await request({ type: 'mounted', id: current.id });
})().catch(error => { window.bootError = error.stack; console.error(error); });
