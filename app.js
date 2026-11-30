(() => {
  'use strict';

  const COLS = [
    { key: 'gender', type: 'single' },
    { key: 'positions', type: 'multi' },
    { key: 'species', type: 'multi' },
    { key: 'resource', type: 'single' },
    { key: 'range', type: 'multi' },
    { key: 'regions', type: 'multi' },
    { key: 'year', type: 'number' },
  ];
  const STATS_KEY = 'riftguess.stats.v1';
  const GAME_KEY = 'riftguess.game.v1';

  const $ = (id) => document.getElementById(id);
  const input = $('guess'), submit = $('submit'), suggest = $('suggest'), board = $('board');
  const statusEl = $('status'), winEl = $('win'), statsEl = $('stats');

  let champs = [], byName = new Map();
  let answer = null, guesses = [], over = false, activeIdx = 0, matches = [];

  // ---------- storage (best effort) ----------
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
  let stats = load(STATS_KEY, { played: 0, wins: 0, totalGuesses: 0, streak: 0, best: 0 });

  // ---------- helpers ----------
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const hue = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const initials = (n) => n.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || n[0];
  const badge = (c) => {
    const b = document.createElement('span');
    b.className = 'badge';
    b.textContent = initials(c.name);
    b.style.background = `hsl(${hue(c.name)} 45% 38%)`;
    return b;
  };

  function compare(col, g, a) {
    if (col.type === 'number') {
      if (g === a) return { cls: 'ok' };
      return { cls: 'bad', arrow: a > g ? '▲' : '▼' };
    }
    if (col.type === 'single') return { cls: g === a ? 'ok' : 'bad' };
    const sa = new Set(a), shared = g.filter((x) => sa.has(x)).length;
    if (shared === g.length && shared === a.length) return { cls: 'ok' };
    return { cls: shared ? 'part' : 'bad' };
  }

  // ---------- rendering ----------
  function renderRow(c, animate) {
    const row = document.createElement('div');
    row.className = 'row';
    const champ = document.createElement('div');
    champ.className = 'cell champ';
    const name = document.createElement('span');
    name.textContent = c.name;
    champ.append(badge(c), name);
    row.append(champ);

    COLS.forEach((col, i) => {
      const r = compare(col, c[col.key], answer[col.key]);
      const cell = document.createElement('div');
      cell.className = `cell ${r.cls}`;
      cell.style.animationDelay = animate ? `${i * 0.12}s` : '0s';
      if (!animate) cell.style.animation = 'none';
      if (r.arrow) {
        const ar = document.createElement('span');
        ar.className = 'arrow'; ar.textContent = r.arrow; ar.setAttribute('aria-label', r.arrow === '▲' ? 'później' : 'wcześniej');
        cell.append(ar);
      }
      const v = document.createElement('span');
      v.className = 'val';
      const val = c[col.key];
      v.textContent = Array.isArray(val) ? val.join(', ') : val;
      cell.append(v);
      row.append(cell);
    });
    // newest guess on top, right under the header
    board.insertBefore(row, board.children[1] || null);
  }

  function renderStats() {
    const avg = stats.wins ? (stats.totalGuesses / stats.wins).toFixed(1) : '–';
    const items = [['Gry', stats.played], ['Wygrane', stats.wins], ['Śr. prób', avg], ['Seria', `${stats.streak}`]];
    statsEl.replaceChildren(...items.map(([l, v]) => {
      const d = document.createElement('div');
      const b = document.createElement('b'); b.textContent = v;
      const s = document.createElement('small'); s.textContent = l;
      d.append(b, s); return d;
    }));
  }

  function setStatus() {
    if (over) return;
    statusEl.textContent = guesses.length
      ? `Próby: ${guesses.length}. Szukaj dalej!`
      : 'Wpisz nazwę championa, żeby zacząć.';
  }

  function showEnd(won) {
    winEl.hidden = false;
    winEl.className = 'win panel' + (won ? '' : ' lost');
    const h = document.createElement('h2');
    h.textContent = won ? `Brawo! To ${answer.name}` : `Odpowiedź: ${answer.name}`;
    const p = document.createElement('p');
    p.textContent = won
      ? `Zgadłeś w ${guesses.length} ${guesses.length === 1 ? 'próbie' : 'próbach'}.`
      : `Poddałeś się po ${guesses.length} ${guesses.length === 1 ? 'próbie' : 'próbach'}.`;
    const btn = document.createElement('button');
    btn.textContent = 'Zagraj jeszcze raz';
    btn.addEventListener('click', newGame);
    winEl.replaceChildren(h, p, btn);
    statusEl.textContent = won ? 'Wygrana!' : 'Koniec gry.';
    input.disabled = submit.disabled = true;
    $('giveup').disabled = true;
    hideSuggest();
    btn.focus();
  }

  // ---------- game flow ----------
  function persist() { save(GAME_KEY, { answer: answer.name, guesses, over }); }

  function newGame() {
    // avoid repeating the previous answer
    let next;
    do { next = champs[Math.floor(Math.random() * champs.length)]; } while (champs.length > 1 && answer && next.name === answer.name);
    answer = next; guesses = []; over = false;
    board.querySelectorAll('.row:not(.head)').forEach((r) => r.remove());
    winEl.hidden = true;
    input.disabled = false; submit.disabled = false; $('giveup').disabled = false;
    input.value = '';
    setStatus(); persist();
    input.focus();
  }

  function finish(won) {
    over = true;
    stats.played++;
    if (won) {
      stats.wins++; stats.totalGuesses += guesses.length;
      stats.streak++; stats.best = Math.max(stats.best, stats.streak);
    } else {
      stats.streak = 0;
    }
    save(STATS_KEY, stats); renderStats(); persist();
    showEnd(won);
  }

  function makeGuess(c) {
    if (over || !c || guesses.includes(c.name)) return;
    guesses.push(c.name);
    renderRow(c, true);
    input.value = ''; hideSuggest();
    persist();
    if (c.name === answer.name) setTimeout(() => finish(true), COLS.length * 120 + 350);
    else setStatus();
  }

  // ---------- autocomplete ----------
  function hideSuggest() { suggest.hidden = true; input.setAttribute('aria-expanded', 'false'); matches = []; }

  function updateSuggest() {
    const q = norm(input.value);
    if (!q) return hideSuggest();
    const avail = champs.filter((c) => !guesses.includes(c.name));
    const starts = avail.filter((c) => norm(c.name).startsWith(q));
    const contains = avail.filter((c) => !norm(c.name).startsWith(q) && norm(c.name).includes(q));
    matches = [...starts, ...contains].slice(0, 12);
    if (!matches.length) return hideSuggest();
    activeIdx = 0;
    suggest.replaceChildren(...matches.map((c, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.id = `opt-${i}`;
      const n = document.createElement('span'); n.textContent = c.name;
      const m = document.createElement('span'); m.className = 'muted'; m.textContent = c.regions[0];
      li.append(badge(c), n, m);
      li.addEventListener('mousedown', (e) => { e.preventDefault(); makeGuess(c); });
      return li;
    }));
    highlight();
    suggest.hidden = false; input.setAttribute('aria-expanded', 'true');
  }

  function highlight() {
    [...suggest.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === activeIdx)));
    const act = suggest.children[activeIdx];
    if (act) { act.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', act.id); }
  }

  input.addEventListener('input', updateSuggest);
  input.addEventListener('blur', () => setTimeout(hideSuggest, 100));
  input.addEventListener('keydown', (e) => {
    if (suggest.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = (activeIdx + 1) % matches.length; highlight(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = (activeIdx - 1 + matches.length) % matches.length; highlight(); }
    else if (e.key === 'Escape') hideSuggest();
  });
  $('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const exact = byName.get(norm(input.value));
    makeGuess(matches[activeIdx] || (exact && !guesses.includes(exact.name) ? exact : null));
  });

  $('newgame').addEventListener('click', () => {
    if (!over && guesses.length && !confirm('Porzucić tę grę? Liczy się jako przegrana.')) return;
    if (!over && guesses.length) { stats.played++; stats.streak = 0; save(STATS_KEY, stats); renderStats(); }
    newGame();
  });
  $('giveup').addEventListener('click', () => { if (!over) finish(false); });
  $('legendBtn').addEventListener('click', (e) => {
    const l = $('legend'); l.hidden = !l.hidden; e.currentTarget.setAttribute('aria-expanded', String(!l.hidden));
  });

  // ---------- boot ----------
  fetch('data/champions.json')
    .then((r) => r.json())
    .then((data) => {
      champs = data;
      byName = new Map(champs.map((c) => [norm(c.name), c]));
      renderStats();
      const saved = load(GAME_KEY, null);
      const savedAnswer = saved && champs.find((c) => c.name === saved.answer);
      if (savedAnswer && !saved.over) {
        answer = savedAnswer;
        guesses = saved.guesses.filter((n) => champs.some((c) => c.name === n));
        guesses.forEach((n) => renderRow(champs.find((c) => c.name === n), false));
        input.disabled = submit.disabled = false;
        setStatus();
        input.focus();
      } else {
        newGame();
      }
    })
    .catch(() => { statusEl.textContent = 'Nie udało się wczytać listy championów.'; });
})();
