
// Shared deadline helpers for Nuvio providers.

function wrapBudget(original) {
  if (typeof original !== 'function' || original.__BUDGET_WRAPPED__) return original;
  var wrapped = function () {
    var self = this;
    var args = arguments;
    var settings = typeof globalThis !== 'undefined' ? globalThis.SCRAPER_SETTINGS : null;
    var configured = settings && Number(settings.timeoutMs);
    var limitMs = Number.isFinite(configured) && configured > 0 ? Math.min(configured, 20000) : 20000;
    var settled = false;
    var work = Promise.resolve().then(function () {
      return original.apply(self, args);
    }).then(function (result) {
      settled = true;
      return Array.isArray(result) ? result : [];
    }, function (err) {
      settled = true;
      try { console.log('[budget] ' + (err && err.message ? err.message : err)); } catch (e) {}
      return [];
    });
    if (typeof setTimeout !== 'function') return work;
    var deadline = Date.now() + limitMs;
    return Promise.race([
      work,
      new Promise(function (resolve) {
        function check() {
          if (settled) return;
          var remaining = deadline - Date.now();
          if (remaining <= 0) { resolve([]); return; }
          setTimeout(check, Math.min(200, remaining));
        }
        check();
      })
    ]);
  };
  wrapped.__BUDGET_WRAPPED__ = true;
  return wrapped;
}

// Legacy budget used by providers built on the shared scraper core. Keeps the
// original timing rules, including the native-fetch deadline and reset hook.
function createBudget() {
  const RELOJ = typeof setTimeout === 'function';
  const PRESUPUESTO = (() => {
    const settings = typeof globalThis !== 'undefined' ? globalThis.SCRAPER_SETTINGS : null;
    const configured = settings && Number(settings.timeoutMs);
    if (Number.isFinite(configured) && configured > 0) return Math.max(1000, Math.min(configured - 1000, 8400));
    return RELOJ ? 8000 : 6000;
  })();
  const CIERRE = RELOJ ? Math.min(9400, PRESUPUESTO + 900) : PRESUPUESTO + 2000;
  let inicio = Date.now();

  function esperar(ms) {
    return RELOJ ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
  }
  function transcurrido() {
    return Date.now() - inicio;
  }
  function restante() {
    return PRESUPUESTO - transcurrido();
  }
  function conLimite(promesa, ms, valor) {
    let listo = false;
    const fin = Date.now() + ms;
    const trabajo = Promise.resolve(promesa).then((v) => {
      listo = true;
      return v;
    }, () => {
      listo = true;
      return valor;
    });
    if (!RELOJ) return trabajo;
    const reloj = (async () => {
      while (!listo && Date.now() < fin) await esperar(Math.max(1, Math.min(250, fin - Date.now())));
      return valor;
    })();
    return Promise.race([trabajo, reloj]);
  }
  function reiniciar() {
    inicio = Date.now();
  }

  return { RELOJ, PRESUPUESTO, CIERRE, esperar, transcurrido, restante, conLimite, reiniciar };
}

module.exports = { wrapBudget, createBudget };
