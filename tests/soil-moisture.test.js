'use strict';

var assert = require('node:assert/strict');
var core = require('../netlify/functions/lib/radar-soil-moisture-core');
var credits = require('../netlify/functions/lib/radar-credits');

module.exports = [
  {
    name: 'humedad: ventana del mismo día del mes anterior',
    run: function () {
      assert.deepEqual(core.soilMoistureWindow('2026-12-03'), { start: '2026-11-03', end: '2026-12-03' });
      assert.deepEqual(core.soilMoistureWindow('2026-03-31'), { start: '2026-02-28', end: '2026-03-31' });
      assert.deepEqual(core.soilMoistureWindow('2026-01-15'), { start: '2025-12-15', end: '2026-01-15' });
    }
  },
  {
    name: 'humedad: se queda con la órbita que más se repite',
    run: function () {
      var chosen = core.chooseOrbitPasses([
        { datetime: '2026-12-01T01:00:00Z', orbitState: 'ascending', relativeOrbit: 10 },
        { datetime: '2026-12-07T12:00:00Z', orbitState: 'descending', relativeOrbit: 20 },
        { datetime: '2026-12-13T01:00:00Z', orbitState: 'ascending', relativeOrbit: 10 },
        { datetime: '2026-12-19T12:00:00Z', orbitState: 'descending', relativeOrbit: 20 },
        { datetime: '2026-12-25T01:00:00Z', orbitState: 'ascending', relativeOrbit: 10 }
      ]);
      assert.equal(chosen.length, 3);
      assert.equal(chosen[0].relativeOrbit, 10);
      assert.equal(chosen[2].datetime, '2026-12-25T01:00:00Z');
    }
  },
  {
    name: 'humedad: referencia 15-30 cm sale de Radar Edáfico',
    run: function () {
      var ref = core.fieldReferenceFromEdafico({
        by_depth: {
          '15-30cm': {
            properties: {
              wv0033: { q50: 28.44 },
              wv1500: { q50: 14.16 }
            }
          }
        }
      });
      assert.equal(ref.available, true);
      assert.equal(ref.cc_vol_pct, 28.4);
      assert.equal(ref.pmp_vol_pct, 14.2);
      assert.equal(ref.au_vol_pct, 14.3);
      assert.equal(ref.target_low_pct, 19.9);
      assert.equal(ref.target_high_pct, 22.7);
      assert.equal(ref.cc_kpa, 33);
      assert.equal(core.fieldReferenceFromEdafico({ by_depth: {} }).available, false);
    }
  },
  {
    name: 'humedad: el mapa usa el mismo marco con margen que la imagen',
    run: function () {
      var polygon = [[20.1, -103.4], [20.1, -103.3], [20.2, -103.3], [20.2, -103.4]];
      var bounds = core.soilMapBounds(polygon);
      assert.ok(Math.abs(bounds.west - -103.402) < 1e-9);
      assert.ok(Math.abs(bounds.south - 20.098) < 1e-9);
      assert.ok(Math.abs(bounds.east - -103.298) < 1e-9);
      assert.ok(Math.abs(bounds.north - 20.202) < 1e-9);
      assert.equal(core.soilMapBounds([[20.1, -103.4]]), null);
      var sorted = core.sortMapPassesNewestFirst([
        { datetime: '2026-12-10T12:00:00Z', created_at: '2026-12-11T00:00:00Z' },
        { datetime: '2026-12-20T12:00:00Z', created_at: '2026-12-21T00:00:00Z' },
        { datetime: '2026-12-20T12:00:00Z', created_at: '2026-12-22T00:00:00Z' }
      ]);
      assert.equal(sorted[0].created_at, '2026-12-22T00:00:00Z');
      assert.equal(sorted[2].datetime, '2026-12-10T12:00:00Z');
    }
  },
  {
    name: 'humedad: el resumen de cada descarga toma la última lectura',
    run: function () {
      var summary = core.downloadSummaryFromRow({
        id: 'dl-1',
        created_at: '2026-12-23T18:00:00Z',
        meta: {
          window_start: '2026-11-23',
          window_end: '2026-12-23',
          hourly: {
            time: ['2026-12-22T22:00', '2026-12-23T08:00', '2026-12-23T23:00'],
            series: {
              sm_0_1: [0.18, 0.191, null],
              sm_1_3: [0.2, 0.214, 0.22],
              sm_3_9: [0.21, 0.23, 0.231],
              sm_9_27: [0.22, 0.24, 0.246]
            }
          }
        }
      });
      assert.equal(summary.latest_day, '2026-12-23');
      assert.equal(summary.moisture.sm_0_1, 19.1);
      assert.equal(summary.moisture.sm_9_27, 24.6);
    }
  },
  {
    name: 'humedad: créditos iguales al radar del cultivo',
    run: function () {
      assert.equal(credits.getRadarCreditCostForArea(12), 1);
      assert.equal(credits.getRadarCreditCostForArea(30), 1);
      assert.equal(credits.getRadarCreditCostForArea(31), 2);
      assert.equal(credits.getRadarCreditCostForArea(101), 3);
    }
  }
];
