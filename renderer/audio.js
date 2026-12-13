'use strict';
/* Audio clips in questions and passages.
   In Markdown: ![Excerpt 1](excerpt1.mp3)  or  ![Excerpt 1](excerpt1.mp3 "plays: 2")
   or HTML: <audio src="excerpt1.mp3" data-plays="2" title="Excerpt 1"></audio>
   Add "speed" to the title (e.g. "speed" or "plays: 2, speed"; HTML: data-speed) for 0.5× / 1× / 1.5× / 2× buttons.
   "plays" limits how many times it can be played (like a listening exam); without it the clip can be
   played, paused and scrubbed freely. */
(function () {
  const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba)(\?.*)?$/i;
  const used = new Map(); // src -> plays used, for this session (so moving between questions doesn't reset it)
  const live = new Set();

  const fmt = s => {
    if (!Number.isFinite(s)) return '0:00';
    s = Math.max(0, Math.floor(s));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const playsOf = t => {
    const m = /(\d+)\s*plays?\b|plays?\s*[:=]?\s*(\d+)/i.exec(t || '');
    return m ? Math.max(1, +(m[1] || m[2])) : 0;
  };
  const speedOf = t => /\bspeeds?\b/i.test(t || '');
  const nameOf = src => decodeURIComponent((src.split(/[?#]/)[0].split('/').pop() || 'Audio').replace(/\.[^.]+$/, ''));

  function player(src, label, plays, speed) {
    const a = new Audio();
    a.preload = 'metadata';
    a.src = src;
    const limited = plays > 0;
    const playBtn = h('button', { type: 'button', class: 'ap-play', 'aria-label': 'Play' }, icon('play', 18));
    const restart = h('button', { type: 'button', class: 'ap-btn', title: 'Play from the start', 'aria-label': 'Play from the start' }, icon('reload', 15));
    const seek = h('input', { type: 'range', class: 'ap-seek', min: '0', max: '1000', value: '0', step: '1', 'aria-label': 'Position' });
    const time = h('span', { class: 'ap-time' }, '0:00 / 0:00');
    const dots = limited ? h('span', { class: 'ap-plays', title: '' }) : null;
    // playback speed: off unless the clip asks for it (the pitch stays the same)
    let rate = null;
    if (speed) {
      rate = h('div', { class: 'ap-rate', role: 'group', 'aria-label': 'Playback speed' });
      for (const r of [0.5, 1, 1.5, 2]) {
        const b = h('button', { type: 'button', class: r === 1 ? 'on' : '', title: `Play at ${r}× speed`, 'aria-label': `${r}× speed` }, `${r}×`);
        b.onclick = () => { a.playbackRate = r; a.defaultPlaybackRate = r; rate.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
        rate.append(b);
      }
    }
    const wrap = h('div', { class: 'audio-player' + (limited ? ' limited' : '') },
      playBtn,
      h('div', { class: 'ap-body' },
        h('div', { class: 'ap-top' }, h('span', { class: 'ap-label' }, label), dots || '', time),
        seek, rate || ''),
      restart);
    if (limited) { seek.disabled = true; seek.title = 'This clip plays straight through'; }

    const left = () => plays - (used.get(src) || 0);
    const moveBar = () => {
      const d = a.duration, p = Number.isFinite(d) && d > 0 ? a.currentTime / d : 0;
      if (!seek.matches(':active')) seek.value = String(Math.round(p * 1000));
      seek.style.setProperty('--p', (p * 100).toFixed(2) + '%');
      time.textContent = `${fmt(a.currentTime)} / ${fmt(d)}`;
    };
    const draw = () => {
      const d = a.duration;
      const p = Number.isFinite(d) && d > 0 ? a.currentTime / d : 0;
      if (!seek.matches(':active')) seek.value = String(Math.round(p * 1000));
      seek.style.setProperty('--p', (p * 100).toFixed(2) + '%');
      time.textContent = `${fmt(a.currentTime)} / ${fmt(d)}`;
      const on = !a.paused;
      playBtn.replaceChildren(icon(on ? 'pause' : 'play', 18));
      playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
      wrap.classList.toggle('playing', on);
      if (dots) {
        const n = left();
        dots.replaceChildren(...Array.from({ length: plays }, (_, k) => h('i', { class: k < n ? 'on' : '' })));
        dots.title = n > 0 ? `${n} of ${plays} plays left` : 'No plays left';
        dots.setAttribute('aria-label', dots.title);
        const out = n <= 0 && (a.paused || a.ended);
        playBtn.disabled = out;
        restart.disabled = n <= 0;
        wrap.classList.toggle('spent', out);
      }
    };
    // a "play" is counted each time the clip starts from the beginning
    const start = fromTop => {
      for (const o of live) if (o !== a) o.pause();
      if (fromTop || a.ended) a.currentTime = 0;
      if (limited && a.currentTime < 0.05) {
        if (left() <= 0) { draw(); return; }
        used.set(src, (used.get(src) || 0) + 1);
      }
      a.play().catch(() => wrap.classList.add('broken'));
    };
    playBtn.onclick = () => { if (a.paused) start(false); else a.pause(); };
    restart.onclick = () => { a.pause(); start(true); };
    seek.addEventListener('input', () => {
      if (limited || !Number.isFinite(a.duration)) return;
      a.currentTime = (+seek.value / 1000) * a.duration;
      draw();
    });
    wrap.addEventListener('keydown', e => {
      if (limited || !Number.isFinite(a.duration) || e.target === seek) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        a.currentTime = Math.min(a.duration, Math.max(0, a.currentTime + (e.key === 'ArrowLeft' ? -5 : 5)));
        draw();
      }
    });
    for (const ev of ['loadedmetadata', 'play', 'pause', 'ended', 'seeked', 'durationchange']) a.addEventListener(ev, draw);
    // move the bar every frame while playing (timeupdate alone only fires a few times a second)
    let raf = 0;
    const tick = () => { raf = 0; if (a.paused || !wrap.isConnected) return; moveBar(); raf = requestAnimationFrame(tick); };
    a.addEventListener('playing', () => { if (!raf) raf = requestAnimationFrame(tick); });
    a.addEventListener('timeupdate', () => {
      if (!wrap.isConnected) { a.pause(); live.delete(a); return; } // the question was left: stop playing
      draw();
    });
    a.addEventListener('error', () => { wrap.classList.add('broken'); time.textContent = "Can't play this file"; playBtn.disabled = restart.disabled = true; });
    live.add(a);
    draw();
    return wrap;
  }

  // Turn audio links/tags in rendered Markdown into players.
  function mountAudio(root) {
    root.querySelectorAll('img[src]').forEach(img => {
      const src = img.getAttribute('src');
      if (!AUDIO_EXT.test(src)) return;
      const alt = img.getAttribute('alt') || '';
      img.replaceWith(player(src, alt || nameOf(src), playsOf(img.getAttribute('title')), speedOf(img.getAttribute('title'))));
    });
    root.querySelectorAll('audio').forEach(el => {
      const src = el.getAttribute('src') || (el.querySelector('source[src]') || {}).getAttribute?.('src');
      if (!src) return;
      el.replaceWith(player(src, el.getAttribute('title') || el.getAttribute('aria-label') || nameOf(src),
        +el.getAttribute('data-plays') || playsOf(el.getAttribute('plays') || ''), el.hasAttribute('data-speed')));
    });
  }

  // stop everything (e.g. when a question is left)
  window.stopAllAudio = () => { for (const o of live) o.pause(); };
  window.mountAudio = mountAudio;
})();
