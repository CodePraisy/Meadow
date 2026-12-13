// Markdown + LaTeX rendering ($...$, $$...$$, \(...\), \[...\]) for prompts and notes.
'use strict';
(function () {
  marked.setOptions({ gfm: true, breaks: false });

  function renderMath(tex, display) {
    try {
      return katex.renderToString(tex, { displayMode: display, throwOnError: false, output: 'html' });
    } catch (e) {
      return `<code>${tex}</code>`;
    }
  }

  function renderMarkdown(md, baseUrl) {
    md = String(md || '');
    const code = [];
    const math = [];
    // protect fenced and inline code from math processing
    md = md.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2(?=\n|$)/g, m => { code.push(m); return `\u0000C${code.length - 1}\u0000`; });
    md = md.replace(/`+[^`\n]+?`+/g, m => { code.push(m); return `\u0000C${code.length - 1}\u0000`; });
    const stash = (tex, display) => { math.push({ tex, display }); return `MATHPH${math.length - 1}X`; };
    md = md.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => stash(t, true));
    md = md.replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => stash(t, true));
    md = md.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => stash(t, false));
    md = md.replace(/(^|[^\\$\w])\$(?=\S)([^$\n]+?)(?<=\S)\$(?![\w$])/g, (_, pre, t) => pre + stash(t, false));
    md = md.replace(/\u0000C(\d+)\u0000/g, (_, i) => code[+i]);
    let html = marked.parse(md);
    html = html.replace(/MATHPH(\d+)X/g, (_, i) => renderMath(math[+i].tex, math[+i].display));

    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const root = tpl.content;
    root.querySelectorAll('script').forEach(s => s.remove());
    if (baseUrl) {
      root.querySelectorAll('img[src], source[src], iframe[src], audio[src]').forEach(el => {
        const src = el.getAttribute('src');
        if (src && !/^([a-z]+:|\/\/|#)/i.test(src)) el.setAttribute('src', new URL(src, baseUrl).href);
      });
      root.querySelectorAll('a[href]').forEach(el => {
        const href = el.getAttribute('href');
        if (href && !/^([a-z]+:|\/\/|#)/i.test(href)) el.setAttribute('data-local', new URL(href, baseUrl).href);
      });
    }
    root.querySelectorAll('h1, h2, h3, h4').forEach(hd => {
      if (!hd.id) hd.id = hd.textContent.trim().toLowerCase().replace(/[^\w\- ]+/g, '').replace(/ /g, '-');
    });
    root.querySelectorAll('pre > code').forEach(c => {
      const m = /language-([\w+#-]+)/.exec(c.className || '');
      c.parentElement.dataset.lang = m ? m[1] : '';
    });
    if (window.mountAudio) window.mountAudio(root); // audio files become players
    if (window.mountGraphs) window.mountGraphs(root); // ```graph blocks become interactive graphs
    const wrap = document.createElement('div');
    wrap.className = 'markdown';
    wrap.appendChild(root);
    return wrap;
  }

  window.renderMarkdown = renderMarkdown;
})();
