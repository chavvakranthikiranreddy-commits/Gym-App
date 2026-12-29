window.APP_MODE = 'gym';
window.APP_NAME = 'RepRise';
// The app's own Motion setting (Profile → Appearance → Reduce) counts as "reduce motion" everywhere,
// including the 3D exercise player, which asks the browser directly.
try { window.__appReduce = (JSON.parse(localStorage.getItem('kw_settings') || '{}').motion === 'reduce'); } catch (e) { window.__appReduce = false; }
(function () {
  var mm = window.matchMedia && window.matchMedia.bind(window); if (!mm) return;
  window.matchMedia = function (q) {
    var r = mm(q);
    if (window.__appReduce && /prefers-reduced-motion:\s*reduce/.test(q)) {
      return { matches: true, media: q, onchange: null, addListener: function () {}, removeListener: function () {}, addEventListener: function () {}, removeEventListener: function () {}, dispatchEvent: function () { return false; } };
    }
    return r;
  };
})();
