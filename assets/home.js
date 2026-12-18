// Lumera homepage: the live interview demo, the How it works steps, the scorecard,
// the coding task and the pricing calculator. Everything works without it, statically.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function whenVisible(el, fn) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); fn(); }
    }, { threshold: 0.35 });
    io.observe(el);
  }

  function fillBars(root) {
    root.querySelectorAll('.track i[data-w]').forEach(function (bar) {
      bar.style.width = '0%';
      requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.width = bar.dataset.w + '%'; }); });
    });
  }

  function countUp(el, to, ms) {
    var start = performance.now();
    function step(now) {
      var t = Math.min(1, (now - start) / ms);
      el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // 1. The hero: a short interview plays, then the scorecard arrives.
  var demo = document.getElementById('live-demo');
  if (demo && !reduce) {
    var who = demo.querySelector('[data-who]');
    var say = demo.querySelector('[data-say]');
    var card = demo.querySelector('[data-card]');
    var score = demo.querySelector('[data-score]');
    var clock = demo.querySelector('[data-clock]');
    var tiles = { ai: demo.querySelector('[data-tile="ai"]'), you: demo.querySelector('[data-tile="you"]') };
    var script = [
      ['ai', 'Tell me about a project you built and the part you owned.'],
      ['you', 'An order dashboard in Django. I wrote the API and moved slow reports to a background job.'],
      ['ai', 'What happens if that job fails halfway?'],
      ['you', 'It retries, and each step is idempotent, so a retry doesn’t double-count orders.'],
      ['ai', 'Good. Let’s try a short coding task. It’s in the code editor now.'],
    ];
    var seconds = 12 * 60 + 4;
    setInterval(function () {
      seconds += 1;
      clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }, 1000);

    var typeLine = async function (text) {
      var cursor = document.createElement('span');
      cursor.className = 'cursor';
      say.textContent = '';
      say.after(cursor);
      for (var i = 1; i <= text.length; i++) {
        say.textContent = text.slice(0, i);
        await sleep(text[i - 1] === ' ' ? 18 : 26);
      }
      cursor.remove();
    };

    (async function loop() {
      while (true) {
        card.classList.add('hidden');
        for (var i = 0; i < script.length; i++) {
          var speaker = script[i][0];
          tiles.ai.classList.toggle('speaking', speaker === 'ai');
          tiles.you.classList.toggle('speaking', speaker === 'you');
          who.textContent = speaker === 'ai' ? 'Lumera:' : 'Rohan:';
          who.classList.toggle('you', speaker === 'you');
          await typeLine(script[i][1]);
          await sleep(1300);
        }
        tiles.ai.classList.remove('speaking');
        tiles.you.classList.remove('speaking');
        card.classList.remove('hidden');
        fillBars(card);
        countUp(score, 74, 1100);
        await sleep(6000);
      }
    })();
  }

  // 2. How it works: click a step, or let them advance by themselves.
  var how = document.querySelector('[data-how]');
  if (how) {
    var tabs = Array.prototype.slice.call(how.querySelectorAll('.how-tab'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    var current = 0, timer = null, started = 0, STEP_MS = 6000, auto = !reduce;
    var show = function (n) {
      current = n;
      tabs.forEach(function (t, i) { t.setAttribute('aria-selected', String(i === n)); t.tabIndex = i === n ? 0 : -1; });
      panels.forEach(function (p, i) { p.classList.toggle('active', i === n); });
      started = performance.now();
    };
    var tick = function (now) {
      var bar = tabs[current].querySelector('.how-progress i');
      var t = Math.min(1, (now - started) / STEP_MS);
      if (bar) bar.style.width = (t * 100) + '%';
      if (t >= 1) show((current + 1) % tabs.length);
      if (auto) timer = requestAnimationFrame(tick);
    };
    var stopAuto = function () {
      auto = false;
      if (timer) cancelAnimationFrame(timer);
      tabs.forEach(function (t) { var b = t.querySelector('.how-progress i'); if (b) b.style.width = '0%'; });
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { stopAuto(); show(i); });
      tab.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); stopAuto(); show((i + 1) % tabs.length); tabs[current].focus(); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); stopAuto(); show((i + tabs.length - 1) % tabs.length); tabs[current].focus(); }
      });
    });
    show(0);
    if (auto) whenVisible(how, function () { started = performance.now(); timer = requestAnimationFrame(tick); });
  }

  // 3. The scorecard: bars and score when it comes into view; questions open on click.
  var sc = document.querySelector('[data-scorecard]');
  if (sc) {
    if (!reduce) whenVisible(sc, function () {
      fillBars(sc);
      var n = sc.querySelector('[data-count]');
      if (n) countUp(n, +n.dataset.count, 1100);
    });
    sc.querySelectorAll('.sc-q').forEach(function (q) {
      var toggle = function () { q.setAttribute('aria-expanded', String(q.getAttribute('aria-expanded') !== 'true')); };
      q.addEventListener('click', toggle);
      q.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
  }

  // 4. The coding task: typed out, then the tests run one by one.
  var code = document.querySelector('[data-code]');
  if (code && !reduce) {
    var pre = code.querySelector('[data-code-pre]');
    var status = code.querySelector('[data-code-status]');
    var html = pre.innerHTML;
    var tests = code.querySelectorAll('.tests div');
    tests.forEach(function (t) { t.classList.remove('show'); });
    pre.innerHTML = '';
    status.textContent = 'Typing…';
    whenVisible(code, async function () {
      // Type the code a character at a time, keeping the highlighting tags whole.
      var tokens = html.match(/<[^>]+>|&[a-z]+;|[\s\S]/g) || [];
      var out = '';
      for (var i = 0; i < tokens.length; i++) {
        out += tokens[i];
        if (tokens[i][0] === '<') continue;
        pre.innerHTML = out;
        if (i % 2 === 0) await sleep(12);
      }
      pre.innerHTML = html;
      status.textContent = 'Running tests…';
      for (var j = 0; j < tests.length; j++) { await sleep(450); tests[j].classList.add('show'); }
      status.textContent = 'Submitted 18:42';
    });
  }

  // 5. Pricing: the plan for the number of interviews a month. Starts from the prices written
  // in the page; pricing.js swaps in the live price list (lumera:pricing) when it loads.
  var calc = document.querySelector('[data-calc]');
  if (calc) {
    var range = calc.querySelector('input');
    var output = calc.querySelector('output');
    var fmt = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };
    var plans = { trial: document.querySelector('[data-plan="trial"]'), starter: document.querySelector('[data-plan="starter"]'),
                  growth: document.querySelector('[data-plan="growth"]'), enterprise: document.querySelector('[data-plan="enterprise"]') };
    var tiers = { trial: 5, starter: { n: 40, price: 9999, name: 'Starter' }, growth: { n: 150, price: 29999, name: 'Growth' } };
    var ticks = calc.querySelectorAll('.ticks span');
    var pos = function (v) { return ((v - 5) / 295 * 100) + '%'; };
    var update = function () {
      var n = +range.value, plan, price, each;
      if (n <= tiers.trial) { plan = 'trial'; price = 0; }
      else if (tiers.starter && n <= tiers.starter.n) { plan = 'starter'; price = tiers.starter.price; }
      else if (tiers.growth && n <= tiers.growth.n) { plan = 'growth'; price = tiers.growth.price; }
      else { plan = 'enterprise'; price = null; }
      each = price ? price / n : null;
      output.textContent = n === 300 ? '300+' : n;
      calc.querySelector('[data-calc-plan]').textContent = plan === 'trial' ? 'Free trial' : plan === 'enterprise' ? 'Enterprise' : tiers[plan].name;
      calc.querySelector('[data-calc-price]').textContent = price === null ? 'Custom' : price === 0 ? 'Free' : fmt(price);
      calc.querySelector('[data-calc-each]').textContent = price === null ? 'Volume price' : price === 0 ? 'Free' : fmt(each);
      calc.querySelector('[data-calc-hours]').textContent = n + (n === 300 ? '+' : '') + ' hours';
      range.style.setProperty('--fill', ((n - 5) / 295 * 100) + '%');
      Object.keys(plans).forEach(function (k) { if (plans[k]) plans[k].classList.toggle('match', k === plan); });
    };
    document.addEventListener('lumera:pricing', function (e) {
      var data = e.detail || {};
      var find = function (code) { return (data.company || []).filter(function (p) { return p.code === code; })[0]; };
      var s = find('STARTER'), g = find('PROFESSIONAL');
      var fits = function (p) { return p && p.price != null && p.interviews > 0 && p.interviews < 300; };
      tiers.starter = fits(s) ? { n: s.interviews, price: s.price, name: s.name } : null;
      tiers.growth = fits(g) ? { n: g.interviews, price: g.price, name: g.name } : null;
      if (data.policies && typeof data.policies.trial_interviews === 'number') tiers.trial = Math.max(0, data.policies.trial_interviews);
      if (ticks.length === 4) {
        [tiers.starter, tiers.growth].forEach(function (t, i) {
          var el = ticks[i + 1];
          el.hidden = !t;
          if (t) { el.textContent = t.n; el.style.left = pos(t.n); }
        });
      }
      update();
    });
    range.addEventListener('input', update);
    update();
  }
})();
