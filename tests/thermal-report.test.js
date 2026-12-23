'use strict';

var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

function loadThermal() {
  var sandbox = {
    window: {},
    console: console,
    localStorage: {
      getItem: function () { return null; },
      setItem: function () {}
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  var code = fs.readFileSync(path.join(__dirname, '../assets/np-thermal-risk.js'), 'utf8');
  vm.runInNewContext(code, sandbox);
  return sandbox;
}

module.exports = [
  {
    name: 'riesgo térmico: el reporte muestra el resumen guardado',
    run: function () {
      var ctx = loadThermal();
      var html = ctx.getClimateThermalReportHtml(function (s) { return String(s); }, {
        language: 'es',
        climateAnalysis: {
          thermalRisk: {
            lastResult: {
              meta: { granularity: 'daily', startDate: '2026-12-01', endDate: '2026-12-03' },
              stats: {
                minAir: 1.2,
                minAirAt: '2026-12-02T06:00',
                frostHours: 2,
                soilHoursBelow: 4,
                soilHoursAbove: 0,
                peakRad: 740,
                peakRadAt: '2026-12-02T13:00',
                nightFrostDetails: [
                  { at: '2026-12-02T06:00', airTemp: -0.4, dewPoint: -1.1, windSpeed: 3, soil0: 2.5 }
                ]
              },
              periodRows: [
                { period: '2026-12-02', minAir: 1.2, frostHours: 2, soilHoursBelow: 4, soilHoursAbove: 0, peakRad: 740 }
              ]
            }
          }
        }
      });
      assert.match(html, /Riesgo térmico/);
      assert.match(html, /2026-12-01/);
      assert.match(html, /2 h/);
      assert.match(html, /740 W\/m²/);
      assert.match(html, /2026-12-02/);
      assert.match(html, /Helada nocturna/);
    }
  },
  {
    name: 'riesgo térmico: sin serie guardada el reporte queda vacío',
    run: function () {
      var ctx = loadThermal();
      var html = ctx.getClimateThermalReportHtml(null, {
        language: 'es',
        climateAnalysis: { rainfall: {} }
      });
      assert.equal(html, '');
    }
  }
];
