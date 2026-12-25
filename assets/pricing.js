// Live prices from the price list the super admin sets in the Lumera app
// (Admin → Plans & pricing). The page ships with today's prices written in, so it still works
// if this request fails or is slow; when it succeeds, the numbers are replaced with the live ones.
(function () {
  'use strict';
  var URL = 'https://app.lumera.quore-tex.com/api/public/pricing';
  var inr = function (n) { return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }); };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var setText = function (sel, text) { all(sel).forEach(function (el) { el.textContent = text; }); };

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function apply(data) {
    var p = data.policies || {};
    var byCode = {};
    (data.company || []).concat(data.practice || []).forEach(function (plan) { byCode[plan.code] = plan; });

    // Plan cards: <div data-plan-code="STARTER"> … [data-price] [data-per] <ul data-features>
    all('[data-plan-code]').forEach(function (card) {
      var plan = byCode[card.getAttribute('data-plan-code')];
      // Hidden by the admin: take the card out (the stylesheet's display would override "hidden").
      card.style.display = plan ? '' : 'none';
      if (!plan) return;
      var monthly = plan.validDays >= 28 && plan.validDays <= 31;
      var price = card.querySelector('[data-price]');
      if (price) {
        price.innerHTML = '';
        price.appendChild(document.createTextNode(plan.price == null ? 'Custom' : inr(plan.price)));
        if (plan.price != null && card.hasAttribute('data-recurring')) {
          var small = document.createElement('small');
          small.textContent = monthly ? ' /month' : ' /' + plan.validDays + ' days';
          price.appendChild(small);
        }
      }
      var per = card.querySelector('[data-per]');
      if (per && plan.interviews > 0) {
        per.textContent = card.hasAttribute('data-practice')
          ? (card.hasAttribute('data-recurring') ? 'for ' + plan.validDays + ' days' : 'one time') + ' · ' + plural(plan.interviews, 'mock interview')
          : plural(plan.interviews, 'interview') + (monthly ? ' a month' : ' per ' + plan.validDays + ' days');
      }
      var list = card.querySelector('[data-features]');
      if (list && plan.features && plan.features.length) {
        var tick = list.querySelector('svg');
        var lines = [];
        if (card.hasAttribute('data-practice')) {
          var dbl = p.practice_double_after_minutes;
          lines.push(plural(plan.interviews, 'mock interview') + ', up to ' + plan.maxMinutes + ' minutes' +
            (dbl != null && plan.maxMinutes > dbl ? ' (one over ' + dbl + ' minutes counts as 2)' : ''));
          lines.push('Use within ' + plan.validDays + ' days');
        } else if (plan.price != null && plan.interviews > 0) {
          lines.push('About ' + inr(Math.round(plan.price / plan.interviews)) + ' per interview');
        }
        list.innerHTML = '';
        lines.concat(plan.features).forEach(function (text) {
          var li = document.createElement('li');
          if (tick) li.appendChild(tick.cloneNode(true));
          li.appendChild(document.createTextNode(text));
          list.appendChild(li);
        });
      }
    });

    // Trial, free mock, student price, GST and the usage rule.
    if (typeof p.trial_interviews === 'number') {
      setText('[data-trial-free]', p.trial_interviews > 0 ? plural(p.trial_interviews, 'free interview') : 'Free account');
      setText('[data-trial-count]', p.trial_interviews > 0 ? plural(p.trial_interviews, 'AI interview') : 'Book a demo to try it');
    }
    if (typeof p.practice_free_max_minutes === 'number') {
      setText('[data-free-mock]', plural(p.practice_free_mocks, 'mock interview') + ', ' + p.practice_free_max_minutes + ' minutes');
    }
    if (typeof p.student_discount_percent === 'number') {
      var parts = ['PACK', 'PRO'].filter(function (c) { return byCode[c] && byCode[c].price != null; }).map(function (c) {
        return inr(Math.max(1, Math.round(byCode[c].price * (1 - p.student_discount_percent / 100)))) + ' for ' + byCode[c].name;
      });
      setText('[data-student-offer]', p.student_discount_percent > 0
        ? 'Students get ' + p.student_discount_percent + '% off with a college email' + (parts.length ? ': ' + parts.join(' and ') + '.' : '.')
        : '');
      setText('[data-student-percent]', p.student_discount_percent + '%');
    }
    if (typeof p.gst_enabled === 'boolean') {
      setText('[data-gst-note]', p.gst_enabled && p.prices_include_gst ? 'Prices include ' + p.gst_percent + '% GST.' : 'Prices exclude GST.');
    }
    if (p.usage_count_on) {
      setText('[data-usage-rule]', p.usage_count_on === 'SCHEDULED'
        ? (p.refund_unused_interviews ? 'An interview counts when it’s scheduled. Cancelled and no-show interviews are given back.' : 'An interview counts when it’s scheduled.')
        : 'Only completed interviews count. If the candidate doesn’t show up, you aren’t charged.');
    }

    window.LumeraPricing = data;
    document.dispatchEvent(new CustomEvent('lumera:pricing', { detail: data }));
  }

  if (!window.fetch) return;
  var controller = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (controller) controller.abort(); }, 5000);
  fetch(URL, { signal: controller ? controller.signal : undefined, credentials: 'omit' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (body) { if (body && body.data) apply(body.data); })
    .catch(function () { /* keep the prices written in the page */ })
    .then(function () { clearTimeout(timer); });
})();
