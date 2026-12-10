/* Optional first-party analytics consent and fixed event vocabulary. */
(function () {
  'use strict';
  if (window.CyrusAnalytics) return;
  var key = 'cyrus_analytics_consent_v1';
  var events = ['engines_explore_click','insight_engine_click','consolidation_analyzer_click','engine_lookup_started','engine_lookup_completed','engine_lookup_no_match','engine_lookup_multiple_matches','results_dashboard_click','methodology_click','contact_click','contact_email_initiated','process_example_click','forecast_example_click','forecast_explanation_click'];
  var allowed = false, loaded = false, choice = null;
  try { choice = localStorage.getItem(key); } catch (_) {}
  // Permit only pre-approved, non-personal campaign values. Unknown keys,
  // duplicate keys and arbitrary values remain fail-closed.
  var campaignValues = {
    utm_source: ['facebook','instagram','linkedin','email','chatgpt.com'],
    utm_medium: ['social','email','referral'],
    utm_campaign: ['site_relaunch','website_update','professional_network']
  };
  function safeCampaign(search) {
    if (!search) return true;
    var seen = Object.create(null), valid = true;
    new URLSearchParams(search).forEach(function (value, name) {
      if (!Object.prototype.hasOwnProperty.call(campaignValues,name) ||
          seen[name] || campaignValues[name].indexOf(value) === -1) valid = false;
      seen[name] = true;
    });
    return valid;
  }
  function siteHost(host) {
    return /^(?:www\.)?cyrusforgesystems\.com$/.test(host);
  }
  function safeSiteUrl(url) {
    var knownAnchor = !url.hash || /^(?:#top|#picker|#services|#engines|#process|#about|#contact|#tools|#how|#research|#main|#example|#adjust|#reconcile|#stack)$/.test(url.hash);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      safeCampaign(url.search) && knownAnchor &&
      /^\/(?:index\.html|examples\/(?:index\.html)?|cyrus\/(?:index\.html|nfl-predictor\/(?:index\.html)?|consolidation-analyzer\/(?:index\.html|results\/(?:index\.html)?)?)?)?$/.test(url.pathname) &&
      siteHost(url.hostname);
  }
  // A page guard alone is not a referrer guard. Fail closed for referrers
  // containing unapproved paths, query values or fragments. Cross-site
  // origin-only HTTPS referrers preserve ordinary acquisition attribution.
  function safeReferrer() {
    if (!document.referrer) return true;
    try {
      var ref = new URL(document.referrer);
      if (siteHost(ref.hostname)) return safeSiteUrl(ref);
      return ref.protocol === 'https:' && !ref.port && !ref.username && !ref.password &&
        ref.pathname === '/' && !ref.search && !ref.hash;
    } catch (_) { return false; }
  }
  function safeUrl() {
    return safeSiteUrl(location) && safeReferrer();
  }
  function consent(value) {
    return {analytics_storage:value,ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  }
  function start() {
    if (loaded || !safeUrl()) return;
    loaded = true; allowed = true;
    window['ga-disable-G-NVNLQSLN2W'] = false;
    window.dataLayer = window.dataLayer || [];
    function gtag(){ window.dataLayer.push(arguments); }
    gtag('consent','default',consent('denied'));
    gtag('consent','update',consent('granted'));
    window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
    var script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-N9RXBXD4';
    document.head.appendChild(script);
  }
  function track(name) {
    if (!allowed || events.indexOf(name) === -1) return;
    if (!safeUrl()) return;
    window.dataLayer.push({event:name});
  }
  window.CyrusAnalytics = {track:track};
  function remember(value) {
    choice = value;
    try { localStorage.setItem(key,value); } catch (_) {}
  }
  // Remove only first-party GA cookies; never touch unrelated site storage.
  function clearAnalyticsCookies() {
    var names = document.cookie.split(';').map(function (entry) { return entry.split('=')[0].trim(); });
    var paths = ['/'];
    var segments = location.pathname.split('/').filter(Boolean);
    var prefix = '';
    segments.forEach(function (segment) { prefix += '/' + segment; paths.push(prefix, prefix + '/'); });
    names.filter(function (name) { return /^_ga(?:_|$)/.test(name); }).forEach(function (name) {
      paths.forEach(function (path) {
        var expired = name + '=; Max-Age=0; Path=' + path + '; Secure; SameSite=Lax';
        document.cookie = expired;
        document.cookie = expired + '; Domain=cyrusforgesystems.com';
        document.cookie = expired + '; Domain=' + location.hostname;
      });
    });
  }
  function button(label, action) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.style.cssText = 'margin:.25rem;padding:.5rem .8rem;cursor:pointer;'; b.addEventListener('click',action);
    return b;
  }
  function init() {
    var box = document.createElement('section');
    box.className = 'cyrus-analytics-preferences';
    box.style.cssText = 'max-width:72rem;margin:1rem auto;padding:1rem;border:1px solid currentColor;border-radius:.5rem;font-size:.9rem;';
    box.setAttribute('aria-label','Optional website analytics');
    var text = document.createElement('p');
    text.textContent = 'Optional analytics: with your permission, Google Analytics helps us understand page visits and feature interactions. We do not intentionally send lookup inputs or contact messages. Advertising is not part of this setup. You can decline or change your choice at any time.';
    var actions = document.createElement('div');
    var status = document.createElement('p'); status.setAttribute('aria-live','polite');
    function display() {
      status.textContent = choice === 'yes' ? 'Analytics preference: allowed.' : choice === 'no' ? 'Analytics preference: declined.' : 'Analytics preference: not selected.';
    }
    actions.appendChild(button('Allow analytics',function(){ remember('yes'); display(); start(); }));
    actions.appendChild(button('Decline analytics',function(){
      remember('no'); allowed = false;
      window['ga-disable-G-NVNLQSLN2W'] = true;
      try { clearAnalyticsCookies(); } catch (_) {}
      // Reload without the third-party container after a previously granted choice.
      if (loaded) { location.reload(); return; }
      display();
    }));
    box.appendChild(text); box.appendChild(actions); box.appendChild(status);
    var footer = document.querySelector('footer');
    (footer || document.body).appendChild(box);
    display();
    if (choice === 'yes') start();
    else if (choice === 'no') { try { clearAnalyticsCookies(); } catch (_) {} }
    document.addEventListener('click',function(e){
      var target = e.target.closest && e.target.closest('[data-analytics-event]');
      if (target) track(target.getAttribute('data-analytics-event'));
    },true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init);
  else init();
})();
