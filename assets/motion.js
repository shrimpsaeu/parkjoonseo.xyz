/* 박준서 포트폴리오 — motion controller */
(() => {
  const root = document.documentElement;
  const KEY = 'pjs-motion';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let pref = null;
  try { pref = localStorage.getItem(KEY); } catch (e) {}
  const motionOff = () => reduce.matches || pref === 'off';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const css = (name) => getComputedStyle(root).getPropertyValue(name).trim();

  /* ---------- motion preference ---------- */
  const toggles = $$('[data-motion-toggle]');
  const applyMotion = () => {
    const off = motionOff();
    root.classList.toggle('motion-off', off);
    toggles.forEach((b) => {
      b.setAttribute('aria-pressed', String(off));
      const label = reduce.matches ? '기기 설정으로 모션이 줄어 있어요' : off ? '모션 켜기' : '모션 끄기';
      b.setAttribute('aria-label', label);
      b.title = label;
      b.disabled = reduce.matches;
    });
  };
  toggles.forEach((b) => b.addEventListener('click', () => {
    pref = motionOff() ? 'on' : 'off';
    try { localStorage.setItem(KEY, pref); } catch (e) {}
    applyMotion();
    document.dispatchEvent(new CustomEvent('motionchange'));
  }));
  reduce.addEventListener?.('change', () => { applyMotion(); document.dispatchEvent(new CustomEvent('motionchange')); });
  applyMotion();

  /* ---------- split text into chars ---------- */
  $$('[data-split]').forEach((el) => {
    const label = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', label);
    let ci = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'w';
            w.setAttribute('aria-hidden', 'true');
            [...part].forEach((chr) => {
              const s = document.createElement('span');
              s.className = 'ch';
              s.style.setProperty('--ci', ci++);
              s.textContent = chr;
              w.append(s);
            });
            frag.append(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR' && child.tagName !== 'SVG') {
          walk(child);
        }
      });
    };
    walk(el);
  });

  /* ---------- stagger indexes ---------- */
  $$('[data-stagger]').forEach((group) => {
    $$('[data-reveal]', group).forEach((el, i) => el.style.setProperty('--i', i % 6));
  });
  $$('.bin').forEach((bin) => $$('.tool', bin).forEach((t, i) => t.style.setProperty('--i', i)));
  $$('.corp-table tbody tr').forEach((t, i) => t.style.setProperty('--i', i));
  $$('.flow li').forEach((t, i) => t.style.setProperty('--i', i));
  $$('.matrix-grid .m').forEach((t, i) => t.style.setProperty('--i', i));

  /* ---------- reveal on scroll ---------- */
  const revealTargets = $$('[data-reveal],[data-split],.bin,.tl li,[data-count],.table-wrap,.flow,.matrix');
  const reveal = (el) => {
    el.classList.add('is-in');
    if (el.hasAttribute('data-count')) countUp(el);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach(reveal);
  }

  /* ---------- count up ---------- */
  function countUp(el) {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target)) return;
    if (motionOff()) { el.textContent = target; return; }
    const start = performance.now();
    const dur = 1500;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    requestAnimationFrame(tick);
  }

  /* ---------- ready: page wipe reveal ---------- */
  const markReady = () => requestAnimationFrame(() => root.classList.add('ready'));
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 900))]).then(markReady);

  /* ---------- page leave transition ---------- */
  const wipe = $('.wipe');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || !wipe || motionOff()) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download')) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (!/\.html$|\/$/.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    e.preventDefault();
    wipe.classList.add('from-bottom');
    void wipe.offsetWidth;
    root.classList.add('leaving');
    setTimeout(() => { location.href = url.href; }, 640);
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { root.classList.remove('leaving'); wipe?.classList.remove('from-bottom'); root.classList.add('ready'); }
  });

  /* ---------- header + progress + back-top ---------- */
  const header = $('.site-header');
  const progress = $('.progress');
  const backTop = $('.back-top');
  const timeline = $('.tl');
  let lastY = scrollY;
  let ticking = false;
  const onScroll = () => {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress?.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
    if (header && !header.contains(document.activeElement)) {
      header.classList.toggle('is-hidden', y > lastY && y > 260);
    }
    backTop?.classList.toggle('is-on', y > 900);
    if (timeline) {
      const r = timeline.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.72 - r.top) / r.height));
      timeline.style.setProperty('--tl', p.toFixed(3));
    }
    lastY = y;
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- hero stage ---------- */
  const stage = $('[data-stage]');
  if (stage) {
    const DATA = [
      { t: 'plan', ko: '게임 기획', en: 'GAME DESIGN', d: '규칙과 흐름을 설계합니다', c: '--plan', o: ['0%', '100%'] },
      { t: 'fix', ko: 'SW 유지보수', en: 'MAINTENANCE', d: '확인하고, 고치고, 다시 배포합니다', c: '--fix', o: ['100%', '0%'] },
      { t: 'ai', ko: 'AI', en: 'ARTIFICIAL INTELLIGENCE', d: 'AI는 도구로, 검증은 직접 합니다', c: '--ai', o: ['100%', '100%'] },
      { t: 'build', ko: '개발', en: 'DEVELOPMENT', d: '게임부터 장치·서버·앱까지 만듭니다', c: '--build', o: ['0%', '0%'] },
    ];
    const DUR = 4300;
    const scenes = $$('.scene', stage);
    const screen = $('.stage-screen', stage);
    const sWipe = $('.stage-wipe', stage);
    const pips = $$('.pip', stage);
    const nameEl = $('[data-scene-name]', stage);
    const enEl = $('[data-scene-en]', stage);
    const descEl = $('[data-scene-desc]', stage);
    const noEl = $('[data-scene-no]', stage);
    const slot = $('.slot');
    let idx = 0, timer = 0, token = 0, visible = true;
    stage.style.setProperty('--dur', DUR + 'ms');

    const setSlot = (d, animate) => {
      if (!slot) return;
      const old = $('.slot-word:not(.out)', slot);
      if (old && old.dataset.t === d.t) return;
      const n = document.createElement('span');
      n.className = 'slot-word';
      n.dataset.t = d.t;
      n.textContent = d.ko;
      if (!animate || !old) { slot.replaceChildren(n); slot.style.width = ''; return; }
      slot.append(n);
      old.classList.add('out');
      n.classList.add('in');
      slot.style.width = Math.max(old.offsetWidth, n.offsetWidth) + 3 + 'px';
      setTimeout(() => { old.remove(); slot.style.width = n.offsetWidth + 3 + 'px'; }, 380);
      setTimeout(() => { n.classList.remove('in'); }, 650);
    };

    const restartPip = () => {
      pips.forEach((p, k) => { p.classList.remove('is-on'); p.setAttribute('aria-current', k === idx ? 'true' : 'false'); });
      void stage.offsetWidth;
      pips[idx]?.classList.add('is-on');
    };

    const schedule = () => {
      clearTimeout(timer);
      const paused = motionOff() || !visible || document.hidden;
      stage.classList.toggle('is-paused', paused);
      restartPip();
      if (paused) return;
      timer = setTimeout(() => show((idx + 1) % DATA.length, true), DUR);
    };

    const show = (i, animate) => {
      const my = ++token;
      idx = i;
      const d = DATA[i];
      stage.dataset.scene = d.t;
      scenes.forEach((s) => s.classList.remove('is-on'));
      const color = css(d.c);
      if (animate && !motionOff()) {
        sWipe.style.setProperty('--next', color);
        sWipe.style.setProperty('--ox', d.o[0]);
        sWipe.style.setProperty('--oy', d.o[1]);
        sWipe.classList.remove('go');
        void sWipe.offsetWidth;
        sWipe.classList.add('go');
        setTimeout(() => { if (my === token) scenes[i].classList.add('is-on'); }, 260);
        setTimeout(() => { if (my !== token) return; screen.style.setProperty('--scene', color); sWipe.classList.remove('go'); }, 640);
      } else {
        sWipe.classList.remove('go');
        screen.style.setProperty('--scene', color);
        scenes[i].classList.add('is-on');
      }
      if (nameEl) nameEl.textContent = d.ko;
      if (enEl) enEl.textContent = d.en;
      if (descEl) descEl.textContent = d.d;
      if (noEl) noEl.textContent = String(i + 1).padStart(2, '0');
      setSlot(d, animate && !motionOff());
      schedule();
    };

    pips.forEach((p, k) => p.addEventListener('click', () => { if (k !== idx) show(k, true); else schedule(); }));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => { visible = en[0].isIntersecting; schedule(); }, { threshold: 0.2 }).observe(stage);
    }
    document.addEventListener('visibilitychange', schedule);
    document.addEventListener('motionchange', () => { scenes.forEach((s) => s.classList.remove('is-on')); void stage.offsetWidth; scenes[idx].classList.add('is-on'); schedule(); });
    // start after the intro reveal
    scenes[0].classList.remove('is-on');
    const begin = () => show(0, false);
    if (motionOff()) begin(); else setTimeout(begin, 950);
  }

  /* ---------- terminal typing ---------- */
  $$('[data-term]').forEach((term) => {
    const lines = $$('span', term);
    const full = lines.map((l) => l.textContent);
    const err = $('.t-err', term);
    let run = 0, inView = false;
    const showAll = () => { lines.forEach((l, k) => { l.textContent = full[k]; }); err?.classList.add('struck'); };
    const wait = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej()), ms));
    const play = async () => {
      const id = ++run;
      if (motionOff() || !inView) { showAll(); return; }
      try {
        while (id === run) {
          lines.forEach((l) => { l.textContent = ''; });
          err?.classList.remove('struck');
          for (let k = 0; k < lines.length; k++) {
            const l = lines[k], text = full[k];
            const typed = /^(\$|>>>)/.test(text);
            const caret = document.createElement('i');
            caret.className = 'caret';
            if (typed) {
              for (let c = 1; c <= text.length; c++) { l.textContent = text.slice(0, c); l.append(caret); await wait(c < 4 ? 60 : 32, id); }
              await wait(380, id);
              l.textContent = text;
            } else {
              await wait(220, id);
              l.textContent = text;
              if (l.classList.contains('t-ok')) err?.classList.add('struck');
              await wait(420, id);
            }
          }
          await wait(3200, id);
        }
      } catch (e) { /* cancelled */ }
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => { inView = en[0].isIntersecting; if (inView) play(); else { run++; showAll(); } }, { threshold: 0.3 }).observe(term);
    } else showAll();
    document.addEventListener('motionchange', () => { run++; if (motionOff()) showAll(); else if (inView) play(); });
    showAll();
  });

  /* ---------- hero parallax ---------- */
  const hero = $('.hero');
  const decor = $('.decor');
  if (hero && decor && matchMedia('(pointer:fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const loop = () => {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      decor.style.setProperty('--mx', cx.toFixed(3));
      decor.style.setProperty('--my', cy.toFixed(3));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(loop) : 0;
    };
    hero.addEventListener('pointermove', (e) => {
      if (motionOff()) return;
      const r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(loop);
    });
  }

  /* ---------- work filter (FLIP) ---------- */
  const grid = $('.work-grid');
  if (grid) {
    const cells = $$('.cell', grid);
    const chips = $$('.filters .chip');
    const status = $('.filter-status');
    const names = { all: '전체', plan: '게임 기획', fix: 'SW 유지보수', ai: 'AI', build: '개발' };
    const match = (c, f) => f === 'all' || c.dataset.tracks.split(' ').includes(f);
    chips.forEach((chip) => {
      const f = chip.dataset.filter;
      const n = cells.filter((c) => match(c, f)).length;
      const badge = $('.n', chip);
      if (badge) badge.textContent = n;
    });
    let current = 'all';
    const applyFilter = (f) => {
      if (f === current) return;
      current = f;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === f)));
      const first = new Map();
      cells.forEach((c) => { if (!c.hidden) first.set(c, c.getBoundingClientRect()); });
      const leaving = cells.filter((c) => !c.hidden && !match(c, f));
      const run = () => {
        cells.forEach((c) => { c.hidden = !match(c, f); c.classList.add('is-in'); });
        const count = cells.filter((c) => !c.hidden).length;
        if (status) status.textContent = `${names[f]} 작업 ${count}개를 보여 주고 있어요`;
        if (motionOff()) return;
        cells.forEach((c, k) => {
          if (c.hidden) return;
          const a = first.get(c);
          const b = c.getBoundingClientRect();
          if (!a) {
            c.animate([{ opacity: 0, transform: 'scale(.7) rotate(-4deg)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: k * 40, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' });
          } else {
            const dx = a.left - b.left, dy = a.top - b.top;
            if (dx || dy) c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)' });
          }
        });
      };
      if (motionOff() || !leaving.length) { run(); return; }
      Promise.all(leaving.map((c) => c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.82) rotate(3deg)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished))
        .then(() => { run(); leaving.forEach((c) => c.getAnimations().forEach((an) => an.cancel())); });
    };
    chips.forEach((chip) => chip.addEventListener('click', () => applyFilter(chip.dataset.filter)));
    $$('[data-goto-filter]').forEach((btn) => btn.addEventListener('click', () => {
      applyFilter(btn.dataset.gotoFilter);
      $('#work')?.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'start' });
    }));
  }

  /* ---------- archive strip buttons ---------- */
  const strip = $('.archive-strip');
  $$('[data-strip]').forEach((b) => b.addEventListener('click', () => {
    if (!strip) return;
    const dir = b.dataset.strip === 'next' ? 1 : -1;
    strip.scrollBy({ left: dir * Math.min(strip.clientWidth * 0.8, 620), behavior: motionOff() ? 'auto' : 'smooth' });
  }));

  /* ---------- copy email ---------- */
  const toast = $('.toast');
  let toastTimer = 0;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2200);
  };
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); showToast('이메일 주소를 복사했어요'); }
    catch (e) { showToast(b.dataset.copy); }
  }));

  /* ---------- custom cursor ---------- */
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    document.body.append(cur);
    let x = -100, y = -100, cx = -100, cy = -100, raf = 0;
    const loop = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      cur.style.translate = `${cx}px ${cy}px`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || motionOff()) { cur.classList.remove('is-on'); return; }
      x = e.clientX; y = e.clientY;
      cur.classList.add('is-on');
      const t = e.target.closest('a,button,summary,[data-cursor]');
      const view = e.target.closest('[data-cursor="view"]');
      cur.classList.toggle('is-view', !!view);
      cur.classList.toggle('is-link', !!t && !view);
      cur.textContent = view ? 'VIEW' : '';
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    addEventListener('pointerdown', () => cur.classList.add('is-down'));
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    document.addEventListener('motionchange', () => { if (motionOff()) cur.classList.remove('is-on'); });
  }

  /* ---------- lightbox (work page) ---------- */
  const lb = $('.lightbox');
  if (lb && typeof lb.showModal === 'function') {
    const img = $('img', lb);
    const cap = $('[data-lb-cap]', lb);
    const count = $('[data-lb-count]', lb);
    let list = [], pos = 0;
    const render = () => {
      const a = list[pos];
      const fig = a.closest('figure');
      const thumb = $('img', a);
      img.src = a.getAttribute('href');
      img.alt = thumb ? thumb.alt : '';
      cap.textContent = fig?.querySelector('figcaption')?.textContent || img.alt;
      count.textContent = `${pos + 1} / ${list.length}`;
      if (!motionOff()) img.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
    };
    $$('a.media').forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      list = $$('a.media', a.closest('.gallery'));
      pos = list.indexOf(a);
      render();
      lb.showModal();
    }));
    $('[data-lb="prev"]', lb).addEventListener('click', () => { pos = (pos - 1 + list.length) % list.length; render(); });
    $('[data-lb="next"]', lb).addEventListener('click', () => { pos = (pos + 1) % list.length; render(); });
    $('[data-lb="close"]', lb).addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { pos = (pos - 1 + list.length) % list.length; render(); }
      if (e.key === 'ArrowRight') { pos = (pos + 1) % list.length; render(); }
    });
  }
})();
