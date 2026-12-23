'use strict';

var assert = require('node:assert/strict');
var core = require('../netlify/functions/lib/public-mcp-core.js');
var tools = require('../netlify/functions/lib/public-mcp-tools.js');
var mcpAuth = require('../netlify/functions/lib/public-mcp-auth.js');
var handler = require('../netlify/functions/nutriplant-public-mcp.js').handler;

function mcpEvent(method, body, headers) {
  return {
    httpMethod: method,
    path: '/mcp',
    headers: Object.assign({ host: 'nutriplantpro.com', 'x-forwarded-proto': 'https' }, headers || {}),
    body: typeof body === 'string' ? body : JSON.stringify(body || {})
  };
}

module.exports = [
  {
    name: 'Público: 1 meq/L Ca = 20.04 ppm',
    run: function () {
      var r = core.convertNutrientUnits({ nutrient: 'Ca', value: 1, from: 'meq_L' });
      assert.equal(r.ok, true);
      assert.equal(r.ppm, 20.04);
    }
  },
  {
    name: 'Público: 1 meq Ca → nitrato de calcio g/m³ y N-NO3 arrastrado',
    run: function () {
      var r = core.saltFromMeq({ nutrient: 'Ca', meq_L: 1, salt_id: 'nitrato_calcio_granular' });
      assert.equal(r.ok, true);
      assert.ok(r.dose.g_per_m3 > 100 && r.dose.g_per_m3 < 120);
      assert.ok(r.also_contributes.N_NO3.meq_L > 1);
      assert.equal(r.salt.tank, 'A');
      assert.match(r.chapter.url, /hidroponia/);
    }
  },
  {
    name: 'Público: VPD 2 kPa es banda alta',
    run: function () {
      var r = core.calculateVpd({ vpd_kPa: 2, crop: 'jitomate' });
      assert.equal(r.ok, true);
      assert.equal(r.band, 'alto');
      assert.equal(r.crop, 'jitomate');
    }
  },
  {
    name: 'Público: VPD Tetens 28 °C 45 % HR',
    run: function () {
      var r = core.calculateVpd({ temperature_C: 28, rh_pct: 45 });
      assert.equal(r.ok, true);
      assert.ok(r.vpd_kPa > 1.5);
      assert.equal(r.band, 'alto');
    }
  },
  {
    name: 'Público: lookup VPD cita capítulo',
    run: function () {
      var r = core.lookupChapter({ q: 'VPD' });
      assert.equal(r.ok, true);
      assert.match(r.chapter.url, /vpd-deficit-presion-vapor/);
    }
  },
  {
    name: 'Público: muro — tools sin acciones admin',
    run: function () {
      var names = tools.toolsList().map(function (t) {
        return t.name;
      });
      assert.ok(names.indexOf('list_catalog') >= 0);
      assert.ok(names.indexOf('lookup_free_tool') >= 0);
      assert.ok(names.indexOf('salt_from_meq') >= 0);
      assert.ok(names.indexOf('get_placement_map') >= 0);
      assert.ok(names.indexOf('list_my_projects') >= 0);
      assert.ok(names.indexOf('list_my_crop_catalog') >= 0);
      assert.ok(names.indexOf('list_my_farm_units') >= 0);
      assert.ok(names.indexOf('summarize_my_farm') >= 0);
      assert.ok(names.indexOf('list_my_farm_activities') >= 0);
      assert.ok(names.indexOf('list_my_farm_monitor_findings') >= 0);
      assert.ok(names.indexOf('list_my_farm_sales') >= 0);
      assert.ok(names.indexOf('create_my_project') >= 0);
      assert.ok(names.indexOf('show_field_location_map') >= 0);
      assert.ok(names.indexOf('show_my_radar_image') >= 0);
      assert.ok(names.indexOf('create_farm_activity') >= 0);
      assert.ok(names.indexOf('add_ionometro_reading') >= 0);
      assert.ok(names.indexOf('list_my_farm_categories') >= 0);
      ['subscription_roster', 'admin_stats', 'nutriplantAdminQuery', 'list_users', 'farm_overview'].forEach(function (bad) {
        assert.equal(names.indexOf(bad), -1);
      });
    }
  },
  {
    name: 'Público: mixed auth — free=noauth, suscriptor=oauth2',
    run: function () {
      var list = tools.toolsList();
      var free = list.find(function (t) { return t.name === 'salt_from_meq'; });
      var sub = list.find(function (t) { return t.name === 'list_my_projects'; });
      var placement = list.find(function (t) { return t.name === 'get_placement_map'; });
      var farm = list.find(function (t) { return t.name === 'summarize_my_farm'; });
      var write = list.find(function (t) { return t.name === 'create_my_project'; });
      var del = list.find(function (t) { return t.name === 'delete_my_project'; });
      assert.ok(free);
      assert.ok(sub);
      assert.ok(farm);
      assert.ok(write);
      assert.ok(del);
      assert.deepEqual(free.securitySchemes, [{ type: 'noauth' }]);
      assert.deepEqual(free._meta.securitySchemes, [{ type: 'noauth' }]);
      assert.equal(sub.securitySchemes[0].type, 'oauth2');
      assert.ok(placement);
      assert.equal(placement.securitySchemes[0].type, 'oauth2');
      assert.equal(placement.annotations.readOnlyHint, true);
      assert.ok(sub.securitySchemes[0].scopes.indexOf('nutriplant.subscriber.read') >= 0);
      assert.equal(sub._meta.securitySchemes[0].type, 'oauth2');
      assert.equal(farm.securitySchemes[0].type, 'oauth2');
      assert.equal(write.annotations.readOnlyHint, false);
      assert.ok(write.securitySchemes[0].scopes.indexOf('nutriplant.subscriber.write') >= 0);
      assert.equal(del.annotations.destructiveHint, true);
      assert.equal(del.annotations.readOnlyHint, false);
    }
  },
  {
    name: 'Público: delete_my_project exige frase de confirmación',
    run: async function () {
      var write = require('../netlify/functions/lib/public-mcp-write.js');
      var r = await write.deleteMyProject({ userId: '00000000-0000-0000-0000-000000000001' }, {
        project_id: 'np_test',
        confirm_phrase: 'si'
      });
      assert.equal(r.ok, false);
      assert.ok(r.confirm_phrase_required);
      assert.match(String(r.error || ''), /Confirmación textual|BORRAR PROYECTO/i);
    }
  },
  {
    name: 'Público: assertConfirmPhrase rechaza sí suelto',
    run: function () {
      var write = require('../netlify/functions/lib/public-mcp-write.js');
      var bad = write.assertConfirmPhrase('sí', 'BORRAR PROYECTO');
      assert.equal(bad.ok, false);
      var good = write.assertConfirmPhrase('BORRAR PROYECTO', 'BORRAR PROYECTO');
      assert.equal(good.ok, true);
    }
  },
  {
    name: 'Público: todas las write tools tienen write scope + annotation',
    run: function () {
      var list = tools.toolsList();
      var raw = tools.TOOLS.filter(function (t) {
        return t.write;
      });
      assert.ok(raw.length >= 14);
      raw.forEach(function (t) {
        var listed = list.find(function (x) {
          return x.name === t.name;
        });
        assert.ok(listed, t.name);
        assert.equal(listed.annotations.readOnlyHint, false);
        assert.ok(listed.securitySchemes[0].scopes.indexOf('nutriplant.subscriber.write') >= 0);
        assert.equal(tools.toolNeedsWrite(t.name), true);
      });
    }
  },
  {
    name: 'Público: tokenHasWrite — legacy sin sc OK; sc solo-read no',
    run: function () {
      var mcpAuth = require('../netlify/functions/lib/public-mcp-auth.js');
      assert.equal(mcpAuth.tokenHasWrite({ ok: true, scopes: null }), true);
      assert.equal(mcpAuth.tokenHasWrite({ ok: true, scopes: ['nutriplant.subscriber.read'] }), false);
      assert.equal(
        mcpAuth.tokenHasWrite({
          ok: true,
          scopes: ['nutriplant.subscriber.read', 'nutriplant.subscriber.write']
        }),
        true
      );
    }
  },
  {
    name: 'Público: Farm soft-delete exige frase',
    run: async function () {
      var farmWrite = require('../netlify/functions/lib/public-mcp-farm-write.js');
      var r = await farmWrite.softDeleteFarmActivity(
        { userId: '00000000-0000-0000-0000-000000000001' },
        { activity_id: 'x', confirm_phrase: 'si' }
      );
      assert.equal(r.ok, false);
      assert.ok(r.confirm_phrase_required);
    }
  },
  {
    name: 'Público: guard — suscriptor vigente / cancelled con gracia / inactive',
    run: function () {
      var guard = require('../netlify/functions/lib/public-mcp-guard.js');
      assert.equal(guard.isActiveSubscriberProfile({ subscription_status: 'active' }), true);
      assert.equal(
        guard.isActiveSubscriberProfile({
          subscription_status: 'cancelled',
          cancelled_by_admin: false,
          next_payment_date: '2099-12-31'
        }),
        true
      );
      assert.equal(
        guard.isActiveSubscriberProfile({
          subscription_status: 'cancelled',
          cancelled_by_admin: true,
          next_payment_date: '2099-12-31'
        }),
        false
      );
      assert.equal(
        guard.isActiveSubscriberProfile({
          subscription_status: 'cancelled',
          cancelled_by_admin: false,
          next_payment_date: '2000-01-01'
        }),
        false
      );
      assert.equal(guard.isActiveSubscriberProfile({ subscription_status: 'inactive' }), false);
      assert.equal(guard.isActiveSubscriberProfile(null), false);
    }
  },
  {
    name: 'Público: guard — tope tamaño JSON 256 KB',
    run: function () {
      var guard = require('../netlify/functions/lib/public-mcp-guard.js');
      var ok = guard.assertPayloadSize({ a: 1 }, 'test');
      assert.equal(ok.ok, true);
      var big = { blob: 'x'.repeat(300 * 1024) };
      var bad = guard.assertPayloadSize(big, 'section data');
      assert.equal(bad.ok, false);
      assert.equal(bad.code, 'payload_too_large');
      assert.match(String(bad.error || ''), /demasiado grande|256/i);
    }
  },
  {
    name: 'Público: guard — idempotency ids estables',
    run: function () {
      var guard = require('../netlify/functions/lib/public-mcp-guard.js');
      var uid = '11111111-1111-4111-8111-111111111111';
      var a = guard.projectIdFromKey(uid, 'crear-lote-1');
      var b = guard.projectIdFromKey(uid, 'crear-lote-1');
      var c = guard.projectIdFromKey(uid, 'crear-lote-2');
      assert.equal(a, b);
      assert.notEqual(a, c);
      assert.ok(a.indexOf('NP_MCP_') === 0);
      assert.ok(a.length <= 50);
      var u1 = guard.uuidFromKey(uid, 'farm_unit:k1');
      var u2 = guard.uuidFromKey(uid, 'farm_unit:k1');
      assert.equal(u1, u2);
      assert.match(u1, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
      var ion = guard.ionIdFromKey('ion_', uid, 'tabla-1');
      assert.equal(ion, guard.ionIdFromKey('ion_', uid, 'tabla-1'));
      assert.ok(ion.indexOf('ion_') === 0);
    }
  },
  {
    name: 'Público: deepMerge no proto-pollution',
    run: function () {
      var write = require('../netlify/functions/lib/public-mcp-write.js');
      var base = { a: 1, nested: { b: 2 } };
      var merged = write.deepMerge(base, JSON.parse('{"__proto__":{"polluted":true},"nested":{"c":3},"d":4}'));
      assert.equal(merged.a, 1);
      assert.equal(merged.nested.b, 2);
      assert.equal(merged.nested.c, 3);
      assert.equal(merged.d, 4);
      assert.equal(merged.polluted, undefined);
      assert.equal({}.polluted, undefined);
    }
  },

  {
    name: 'Público: Farm computeSummary — venta pendiente + costo',
    run: function () {
      var farm = require('../netlify/functions/lib/public-mcp-farm.js');
      var summary = farm.computeSummary(
        [{ status: 'completed', cost_total: 20, category_id: 'c1' }],
        [],
        [{ net_income: 2500, collection_status: 'pending' }],
        { c1: { code: 'otro', name: 'Otro' } }
      );
      assert.equal(summary.sold, 2500);
      assert.equal(summary.collected, 0);
      assert.equal(summary.pending, 2500);
      assert.equal(summary.util_est, 2480);
      assert.equal(summary.cost_total, 20);
    }
  },
  {
    name: 'Público: prompts starter con modos invitado/sesión',
    run: function () {
      var prompts = tools.promptsList();
      assert.ok(prompts.some(function (p) { return p.name === 'alcance_modos'; }));
      var got = tools.promptGet('alcance_modos');
      assert.ok(got && got.messages && got.messages[0]);
      assert.match(got.messages[0].content.text, /SIN cuenta|sesión/i);
    }
  },
  {
    name: 'Público: lookup_free_tool VPD da URL',
    run: function () {
      var r = core.lookupFreeTool({ q: 'vpd' });
      assert.equal(r.ok, true);
      assert.equal(r.tool.id, 'vpd');
      assert.match(r.tool.url, /vpd-free/);
    }
  },
  {
    name: 'Público: list_catalog incluye flow_chapter y URL free tools',
    run: function () {
      var r = core.listCatalog();
      assert.equal(r.ok, true);
      assert.match(r.flow_chapter.url, /flujo-nutriplant-pro/);
      assert.ok(r.free_tools.tools.length > 10);
      assert.ok(r.free_tools.tools.some(function (t) {
        return t.id === 'lamina_riego' && /http/.test(t.url);
      }));
    }
  },
  {
    name: 'Público: flow_status sugiere lab si no hay análisis',
    run: function () {
      var sub = require('../netlify/functions/lib/public-mcp-subscriber.js');
      var st = sub.flowStatus({
        crop: 'jitomate',
        modules: {},
        analyses: {
          suelo: { reports_count: 0 },
          agua: { reports_count: 0 },
          foliar: { reports_count: 0 },
          fruta: { reports_count: 0 },
          extracto_pasta: { reports_count: 0 },
          solucion_nutritiva: { reports_count: 0 }
        }
      });
      assert.equal(st.next_step.step, 'dato');
      assert.match(st.next_step.action, /análisis/i);
    }
  },
  {
    name: 'Público: resumen marca la curva guardada en calculators.extraccionEtapa',
    run: function () {
      var sub = require('../netlify/functions/lib/public-mcp-subscriber.js');
      var summary = sub.summarizeProject({
        id: 'p1',
        name: 'Prueba',
        data: {
          calculators: {
            extraccionEtapa: {
              stages: ['S1', 'S2'],
              nutrients: [{ id: 'N', label: 'N', total: 100 }],
              pct: { N: [40, 60] }
            }
          }
        }
      });
      assert.equal(summary.modules.extraccion, true);
      var empty = sub.summarizeProject({ id: 'p2', name: 'Vacío', data: {} });
      assert.equal(empty.modules.extraccion, false);
    }
  },
  {
    name: 'Público: oleada 4 labs suelo kg/ha',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var r = read.summarizeSoilReport({
        title: 'Lab1',
        date: '2026-01-01',
        fertility: {
          p: 20,
          k: 100,
          ca: 800,
          mg: 100,
          fe: 5,
          zn: 2,
          depthCm: 20,
          reachPct: 100,
          pMethod: 'Bray',
          microMethod: 'DTPA',
          ideal: { p: 30, k: 150 }
        },
        physical: { bulkDensity: 1.2, fieldCapacity: 18, wiltingPoint: 9 },
        cations: { k: 0.5, ca: 8, mg: 1.5, cic: 12, pctCa: 66, pctK: 4 },
        ratios: { caMg: 5.3, caK: 16 },
        phSection: { ph: 6.8, salinity: 1.2 }
      });
      assert.ok(r.kg_ha && r.kg_ha.nutrients.p);
      assert.equal(r.ph, 6.8);
      assert.ok(r.kg_ha.nutrients.p.kg_ha_adjustment != null);
      assert.equal(r.fertility.p_method, 'Bray');
      assert.equal(r.fertility.lab_ppm.fe, 5);
      assert.equal(r.cations_pct_cic.ca, 66);
      assert.ok(r.chart_elements && r.chart_elements.length >= 2);
      assert.ok(r.chart_elements.some(function (e) { return e.id === 'k' && e.status === 'bajo'; }));
      assert.ok(r.chart_elements.some(function (e) { return e.id === 'p'; }));
      assert.equal(r.kg_ha.nutrients.p.sufficiency_pct, 66.67);
      assert.equal(r.kg_ha.nutrients.p.cycle_factor_pct, 10);
      assert.equal(r.kg_ha.nutrients.p.considered_kg_ha, -2.4);
    }
  },
  {
    name: 'Público: lab de suelo guarda profundidad, métodos, ideales y factor del ciclo',
    run: function () {
      var soil = require('../netlify/functions/lib/public-mcp-soil-lab.js');
      var created = soil.prepareSoilReport(null, {
        title: 'Lote 4',
        date: '2026-06-01',
        physical: { bulkDensity: 1.2 },
        cations: { ca: 10, mg: 2, k: 0.6, na: 0.2, al: 0, h: 0.4 },
        fertility: {
          depthCm: 25,
          reachPct: 80,
          pMethod: 'Olsen',
          microMethod: 'Mehlich 3',
          bMethod: 'agua caliente',
          mo: 1.5,
          nNo3: 10,
          p: 10,
          k: 120,
          ca: 900,
          mg: 90,
          s: 15,
          fe: 20,
          mn: 8,
          b: 0.4,
          zn: 3,
          cu: 1.5
        }
      }, {});
      assert.equal(created.fertility.depthCm, 25);
      assert.equal(created.fertility.reachPct, 80);
      assert.equal(created.fertility.pMethod, 'Olsen');
      assert.equal(created.fertility.microMethod, 'Merich');
      assert.equal(created.fertility.bMethod, 'AguaCaliente');
      assert.equal(created.fertility.ideal.p, 25);
      assert.equal(created.fertility.ideal.fe, 50);
      assert.equal(created.fertility.ideal.b, 1);
      assert.equal(created.cations.cic, 13.2);
      assert.equal(created.fertility.ideal.k, 258.1);
      var pack = soil.kgHaPack(created);
      assert.equal(pack.factor, 2.4);
      assert.equal(pack.nutrients.p.sufficiency_pct, 40);
      assert.equal(pack.nutrients.p.kg_ha_adjustment, -36);
      assert.equal(pack.nutrients.p.cycle_factor_pct, 5);
      assert.equal(pack.nutrients.p.considered_kg_ha, -1.8);
      assert.equal(pack.nutrients.mo.cycle_factor_pct, null);
      assert.equal(pack.nutrients.fe.sufficiency_pct, 40);
      assert.equal(pack.nutrients.fe.cycle_factor_pct, 5);
      var partial = soil.prepareSoilReport(created, {
        fertility: { p: 30, depthCm: 30 }
      }, {});
      assert.equal(partial.fertility.p, 30);
      assert.equal(partial.fertility.depthCm, 30);
      assert.equal(partial.fertility.nNo3, 10);
      assert.equal(partial.fertility.ideal.p, 25);
      assert.equal(partial.physical.bulkDensity, 1.2);
      var manual = soil.prepareSoilReport(partial, {
        fertility: { cycleFactorPct: { p: 8 } }
      }, {});
      assert.equal(manual.fertility.cycleFactorManual.p, true);
      var manualPack = soil.kgHaPack(manual);
      assert.equal(manualPack.nutrients.p.cycle_factor_pct, 8);
      var reloaded = soil.prepareSoilReport(manual, { fertility: { pMethod: 'Bray' } }, { recargar_ideales: true });
      assert.equal(reloaded.fertility.ideal.p, 40);
      assert.equal(reloaded.fertility.mo, 1.5);
    }
  },
  {
    name: 'Público: análisis de suelo muestra relaciones y compara reportes del proyecto',
    run: async function () {
      var soil = require('../netlify/functions/lib/public-mcp-soil-lab.js');
      var viewLib = require('../netlify/functions/lib/public-mcp-soil-view.js');
      var ratios = soil.ratiosReadout({ cations: { ca: 12, mg: 2, k: 1 } });
      assert.equal(ratios.ca_mg.value, 6);
      assert.equal(ratios.ca_mg.ideal, 6);
      assert.equal(ratios.ca_mg.status, 'ok');
      assert.equal(ratios.mg_k.value, 2);
      assert.equal(ratios.mg_k.status, 'bajo');
      var view = viewLib.buildSoilView([
        {
          id: 'sa_1',
          title: 'Lote A',
          date: '2026-01-01',
          fertility: { nNo3: 16, p: 20, k: 100, ca: 800, mg: 90, fe: 18, pMethod: 'Bray', microMethod: 'DTPA', bMethod: 'AguaCaliente' },
          cations: { ca: 12, mg: 2, k: 1, na: 0.2 }
        },
        {
          id: 'sa_2',
          title: 'Lote A',
          date: '2026-06-01',
          fertility: { nNo3: 22, p: 28, k: 140, ca: 860, mg: 100, fe: 24, pMethod: 'Olsen', microMethod: 'DTPA', bMethod: 'AguaCaliente' },
          cations: { ca: 10, mg: 2.5, k: 0.8, na: 0.3 }
        }
      ], 'Rancho', { vista: 'ambas' });
      assert.equal(view.kind, 'soil_analysis');
      assert.equal(view.compare, true);
      assert.equal(view.reports.length, 2);
      assert.ok(view.method_warning);
      var macros = view.blocks.find(function (b) { return b.id === 'macros'; });
      var micros = view.blocks.find(function (b) { return b.id === 'micros'; });
      var cec = view.blocks.find(function (b) { return b.id === 'cec_pct'; });
      var rel = view.blocks.find(function (b) { return b.id === 'ratios'; });
      assert.equal(macros.chart, 'line');
      assert.equal(micros.chart, 'line');
      assert.equal(cec.chart, 'bar');
      assert.equal(rel.chart, null);
      assert.equal(rel.rows[0].ideal, 6);
      assert.equal(macros.rows[0].values[0], 16);
      assert.equal(macros.rows[0].values[1], 22);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('show_my_soil_analysis') >= 0);
      assert.equal(tools.toolNeedsWrite('show_my_soil_analysis'), false);
      var part = await tools.callTool('get_placement_map', { section: 'labs' }, { id: 'user-test' });
      assert.match(part.map, /show_my_soil_analysis/);
      assert.match(part.map, /Ca\/Mg 6/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      assert.match(index.map, /show_my_soil_analysis/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').SOIL_ANALYSIS_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Relaciones de cationes') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Comparar análisis del proyecto') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Diferencia considerada') >= 0);
      var cycleView = viewLib.buildSoilView([
        {
          id: 'sa_ciclo',
          title: 'Ciclo',
          date: '2026-03-01',
          physical: { bulkDensity: 1 },
          fertility: {
            depthCm: 20,
            reachPct: 100,
            nNo3: 10,
            p: 8,
            ideal: { nNo3: 20, p: 20 }
          }
        }
      ], 'Rancho', { vista: 'ambas' });
      var nRow = cycleView.reports[0].kg_ha.nutrients.nNo3;
      var pRow = cycleView.reports[0].kg_ha.nutrients.p;
      assert.equal(nRow.sufficiency_pct, 50);
      assert.equal(nRow.cycle_factor_pct, 10);
      assert.equal(nRow.kg_ha_adjustment, -20);
      assert.equal(nRow.considered_kg_ha, -2);
      assert.equal(pRow.sufficiency_pct, 40);
      assert.equal(pRow.cycle_factor_pct, 5);
      assert.equal(pRow.considered_kg_ha, -1.2);
      assert.equal(cycleView.blocks.find(function (b) { return b.id === 'considered'; }).chart, null);
    }
  },
  {
    name: 'Público: solución nutritiva y pasta guardan micros, ideal y diferencia por separado',
    run: async function () {
      var fluid = require('../netlify/functions/lib/public-mcp-fluid-lab.js');
      var viewLib = require('../netlify/functions/lib/public-mcp-fluid-view.js');
      var pasta = fluid.prepareFluidReport(null, {
        title: 'Pasta enero',
        date: '2026-01-10',
        general: { ce: 2.4, ph: 6.8, ras: 1.1 },
        cations: { k_ppm: 234.6, ca_meq: 4 },
        anions: { no3_ppm: 140 },
        micros: { B: 0.3, fe: { ppm: 1.2 } },
        ideal: { b: 1, k: 200 }
      }, 'extracto_pasta');
      assert.equal(pasta.general.cee, 2.4);
      assert.equal(pasta.general.phe, 6.8);
      assert.equal(pasta.micros.b, 0.3);
      assert.equal(pasta.micros.fe, 1.2);
      assert.equal(pasta.ideal.b, 1);
      assert.ok(pasta.cations.k_meq > 0);
      assert.ok(pasta.cations.ca_ppm > 0);
      var read = fluid.fluidReadout(pasta, 'extracto_pasta');
      assert.equal(read.micros.b.ppm, 0.3);
      assert.equal(read.micros.b.ideal_ppm, 1);
      assert.equal(read.micros.b.diff_vs_ideal_ppm, -0.7);
      assert.equal(read.micros.b.status, 'bajo');
      assert.equal(read.cations.k.diff_vs_ideal_ppm, 34.6);
      assert.ok(read.ratios.k_ca.value != null);
      var kept = fluid.prepareFluidReport(pasta, { micros: { zn: 0.1 } }, 'extracto_pasta');
      assert.equal(kept.micros.b, 0.3);
      assert.equal(kept.micros.zn, 0.1);
      assert.equal(kept.ideal.b, 1);
      var sn = fluid.prepareFluidReport(null, {
        title: 'Gotero',
        date: '2026-01-11',
        general: { ce: 2.1, ph: 5.8, ras: 0.4 },
        micros: { b: 0.4 },
        ideal: { B: 0.5 }
      }, 'solucion_nutritiva');
      var snRead = fluid.fluidReadout(sn, 'solucion_nutritiva');
      assert.equal(snRead.micros.b.diff_vs_ideal_ppm, -0.1);
      assert.equal(snRead.ratios, null);
      assert.equal(sn.general.ce, 2.1);
      var view = viewLib.buildFluidView([
        Object.assign({ id: 'ep1', title: 'Enero', date: '2026-01-01' }, pasta),
        Object.assign({ id: 'ep2', title: 'Junio', date: '2026-06-01' }, fluid.prepareFluidReport(pasta, { micros: { b: 0.5 } }, 'extracto_pasta'))
      ], 'Rancho', 'extracto_pasta', { vista: 'ambas' });
      assert.equal(view.kind, 'fluid_analysis');
      assert.equal(view.lab_type, 'extracto_pasta');
      assert.equal(view.compare, true);
      assert.equal(view.reports[0].micros.b.diff_vs_ideal_ppm, -0.7);
      var microBlock = view.blocks.find(function (b) { return b.id === 'micros'; });
      assert.equal(microBlock.chart, 'line');
      assert.equal(microBlock.rows[0].values[0], 0.3);
      assert.equal(microBlock.rows[0].values[1], 0.5);
      var snView = viewLib.buildFluidView([
        Object.assign({ id: 'sn1' }, sn)
      ], 'Rancho', 'solucion_nutritiva', {});
      assert.equal(snView.lab_type, 'solucion_nutritiva');
      assert.equal(snView.compare, false);
      assert.equal(snView.blocks.some(function (b) { return b.id === 'ratios'; }), false);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('show_my_fluid_analysis') >= 0);
      assert.equal(tools.toolNeedsWrite('show_my_fluid_analysis'), false);
      var part = await tools.callTool('get_placement_map', { section: 'labs' }, { id: 'user-test' });
      assert.match(part.map, /show_my_fluid_analysis/);
      assert.match(part.map, /extracto_pasta/);
      var keys = await tools.callTool('get_placement_map', { section: 'lectura' }, { id: 'user-test' });
      assert.match(keys.map, /ideal\.b/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      assert.match(index.map, /show_my_fluid_analysis/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FLUID_ANALYSIS_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Micros (ppm)') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Comparar análisis del proyecto') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Diferencia') >= 0);
    }
  },
  {
    name: 'Público: análisis de agua guarda volumen, kg y dosis de ácido',
    run: async function () {
      var water = require('../netlify/functions/lib/public-mcp-water-lab.js');
      var viewLib = require('../netlify/functions/lib/public-mcp-water-view.js');
      var saved = water.prepareWaterReport(null, {
        title: 'Pozo',
        date: '2026-01-08',
        m3_riego: 100,
        general: { ce: 1.2, ph: 7.4, ras: 2.1 },
        cations: { k_ppm: 39.1, ca_meq: 4 },
        anions: { no3_ppm: 14, po4_ppm: 31, so4_ppm: 16.03, hco3_ppm: 122, co3_meq: 0 },
        acid: 'Ácido nítrico 55%',
        residual: 1
      });
      assert.equal(saved.m3Riego, 100);
      assert.equal(saved.acidId, 'acido_nitrico_55');
      assert.equal(saved.cations.k_meq, 1);
      assert.equal(saved.cations.ca_ppm, 80.16);
      assert.equal(saved.anions.hco3_meq, 2);
      var read = water.waterReadout(saved);
      assert.equal(read.m3_riego, 100);
      assert.equal(read.cations.k.kg_element, 3.91);
      assert.equal(read.cations.k.kg_oxide, 4.71);
      assert.equal(read.cations.ca.oxide, 'CaO');
      assert.equal(read.anions.po4.ppm_is, 'P');
      assert.equal(read.anions.po4.kg_oxide, 7.1);
      assert.equal(read.anions.so4.kg_element, 1.6);
      assert.equal(read.anions.so4.kg_oxide, 4);
      assert.equal(read.acid.meq_needed, 1);
      assert.equal(read.acid.ml_per_m3, 86.21);
      assert.equal(read.acid.liters_total, 8.62);
      var kept = water.prepareWaterReport(saved, { anions: { cl_ppm: 35.45 } });
      assert.equal(kept.m3Riego, 100);
      assert.equal(kept.cations.k_ppm, 39.1);
      assert.equal(kept.anions.cl_meq, 1);
      var citric = water.waterReadout(water.prepareWaterReport(saved, { acidId: 'acido_citrico_anhidro' }));
      assert.equal(citric.acid.solid_powder, true);
      assert.equal(citric.acid.ml_per_m3, null);
      assert.ok(citric.acid.kg_per_m3 > 0);
      var view = viewLib.buildWaterView([
        Object.assign({ id: 'aw1' }, saved),
        Object.assign({ id: 'aw2', title: 'Junio', date: '2026-06-01' }, water.prepareWaterReport(saved, { cations: { k_ppm: 78.2 } }))
      ], 'Rancho', { vista: 'ambas' });
      assert.equal(view.kind, 'water_analysis');
      assert.equal(view.compare, true);
      assert.equal(view.reports[0].readout.acid.ml_per_m3, 86.21);
      var cations = view.blocks.find(function (b) { return b.id === 'cations_ppm'; });
      var anions = view.blocks.find(function (b) { return b.id === 'anions_ppm'; });
      var micros = view.blocks.find(function (b) { return b.id === 'micros'; });
      var meq = view.blocks.find(function (b) { return b.id === 'cations_meq'; });
      assert.equal(cations.chart, 'line');
      assert.equal(anions.chart, 'line');
      assert.equal(micros.chart, 'line');
      assert.equal(meq.chart, null);
      assert.equal(cations.rows[0].values[0], 39.1);
      assert.equal(cations.rows[0].values[1], 78.2);
      assert.equal(view.reports.length, 2);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('show_my_water_analysis') >= 0);
      assert.equal(tools.toolNeedsWrite('show_my_water_analysis'), false);
      var part = await tools.callTool('get_placement_map', { section: 'labs' }, { id: 'user-test' });
      assert.match(part.map, /show_my_water_analysis/);
      assert.match(part.map, /1\.205/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      assert.match(index.map, /show_my_water_analysis/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').WATER_ANALYSIS_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('kg óxido') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Dosis') >= 0);
    }
  },
  {
    name: 'Público: fruta ICC, calidad y comparación del proyecto',
    run: async function () {
      var fruta = require('../netlify/functions/lib/public-mcp-fruta-lab.js');
      var viewLib = require('../netlify/functions/lib/public-mcp-fruta-view.js');
      var saved = fruta.prepareFrutaReport(null, {
        title: 'Cosecha marzo',
        date: '2026-03-12',
        macros: { nitrogeno: 1.5, Ca: 0.2 },
        micros: { B: 40 },
        calidad: { brix: 10, firmeza: 4 },
        calcio: { caTotal: 16 }
      });
      assert.equal(saved.macros.N, 1.5);
      assert.equal(saved.calidad.brix, 10);
      var read = fruta.frutaReadout(saved);
      var n = read.macros.find(function (row) { return row.key === 'N'; });
      var brix = read.calidad.find(function (row) { return row.key === 'brix'; });
      var ca = read.calcio.find(function (row) { return row.key === 'caTotal'; });
      assert.equal(n.optimal, 1.8);
      assert.equal(n.icc_percent, -16.7);
      assert.equal(n.status, 'Bajo');
      assert.equal(brix.optimal, 12);
      assert.equal(brix.icc_percent, -16.7);
      assert.equal(ca.icc_percent, -20);
      var edited = fruta.prepareFrutaReport(saved, { optimalMacro: { N: 1.5 }, macros: { K: 1.5 } });
      assert.equal(edited.macros.N, 1.5);
      assert.equal(edited.macros.K, 1.5);
      assert.equal(fruta.frutaReadout(edited).macros.find(function (row) { return row.key === 'N'; }).icc_percent, 0);
      var view = viewLib.buildFrutaView([
        Object.assign({ id: 'fr1' }, saved),
        Object.assign({ id: 'fr2', title: 'Cosecha junio', date: '2026-06-01' }, fruta.prepareFrutaReport(saved, { macros: { N: 1.8 }, calidad: { brix: 12 } }))
      ], 'Rancho', { vista: 'ambas' });
      assert.equal(view.kind, 'fruta_analysis');
      assert.equal(view.compare, true);
      assert.equal(view.blocks.find(function (b) { return b.id === 'macros'; }).chart, 'line');
      assert.equal(view.blocks.find(function (b) { return b.id === 'micros'; }).chart, 'line');
      assert.equal(view.blocks.find(function (b) { return b.id === 'calidad'; }).chart, 'bar');
      assert.equal(view.blocks.find(function (b) { return b.id === 'calcio'; }).chart, 'bar');
      assert.equal(view.blocks.find(function (b) { return b.id === 'macros'; }).rows[0].values[0], 1.5);
      assert.equal(view.blocks.find(function (b) { return b.id === 'macros'; }).rows[0].values[1], 1.8);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('show_my_fruta_analysis') >= 0);
      assert.equal(tools.toolNeedsWrite('show_my_fruta_analysis'), false);
      var part = await tools.callTool('get_placement_map', { section: 'labs' }, { id: 'user-test' });
      assert.match(part.map, /show_my_fruta_analysis/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      assert.match(index.map, /show_my_fruta_analysis/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FRUTA_ANALYSIS_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Calidad de fruta') >= 0);
      assert.ok(widget.contents[0].text.indexOf('ICC') >= 0);
    }
  },
  {
    name: 'Público: foliar DOP, relaciones y velas del proyecto',
    run: async function () {
      var foliar = require('../netlify/functions/lib/public-mcp-foliar-lab.js');
      var viewLib = require('../netlify/functions/lib/public-mcp-foliar-view.js');
      var saved = foliar.prepareFoliarReport(null, {
        title: 'Hoja marzo',
        date: '2026-03-12',
        macros: { nitrogeno: 2, P: 1, Ca: 1 },
        micros: { Zn: 30, B: 40 }
      });
      assert.equal(saved.macros.N, 2);
      assert.equal(saved.macros.P, 1);
      var read = foliar.foliarReadout(saved);
      var n = read.macros.find(function (row) { return row.key === 'N'; });
      var p = read.macros.find(function (row) { return row.key === 'P'; });
      var ca = read.macros.find(function (row) { return row.key === 'Ca'; });
      var k = read.macros.find(function (row) { return row.key === 'K'; });
      assert.equal(n.optimal, 3);
      assert.equal(n.dop_percent, -33.3);
      assert.equal(n.status, 'Bajo');
      assert.equal(p.dop_percent, 263.6);
      assert.equal(p.status, 'Muy alto');
      assert.equal(ca.dop_percent, -20);
      assert.equal(ca.status, 'Bajo');
      assert.equal(k.value, null);
      assert.equal(k.dop_percent, null);
      var edited = foliar.prepareFoliarReport(saved, { optimalMacro: { N: 2.5 }, macros: { K: 2.5 } });
      assert.equal(edited.macros.N, 2);
      assert.equal(edited.macros.K, 2.5);
      var editedRead = foliar.foliarReadout(edited);
      assert.equal(editedRead.macros.find(function (row) { return row.key === 'N'; }).optimal, 2.5);
      assert.equal(editedRead.macros.find(function (row) { return row.key === 'N'; }).dop_percent, -20);
      var nk = editedRead.ratios.find(function (row) { return row.id === 'n_k'; });
      assert.ok(nk.actual > 0);
      assert.ok(nk.ideal > 0);
      var view = viewLib.buildFoliarView([
        Object.assign({ id: 'fo1' }, saved),
        Object.assign({ id: 'fo2', title: 'Hoja junio', date: '2026-06-01' }, foliar.prepareFoliarReport(saved, { macros: { N: 2.8, K: 2.4 } }))
      ], 'Rancho', { vista: 'ambas' });
      assert.equal(view.kind, 'foliar_analysis');
      assert.equal(view.compare, true);
      var macros = view.blocks.find(function (b) { return b.id === 'macros'; });
      var micros = view.blocks.find(function (b) { return b.id === 'micros'; });
      var ratios = view.blocks.find(function (b) { return b.id === 'ratios'; });
      assert.equal(macros.chart, 'candle');
      assert.equal(micros.chart, 'candle');
      assert.equal(ratios.chart, null);
      assert.equal(macros.rows[0].values[0], 2);
      assert.equal(macros.rows[0].values[1], 2.8);
      assert.equal(macros.rows[0].optima[0], 3);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('show_my_foliar_analysis') >= 0);
      assert.equal(tools.toolNeedsWrite('show_my_foliar_analysis'), false);
      var part = await tools.callTool('get_placement_map', { section: 'labs' }, { id: 'user-test' });
      assert.match(part.map, /show_my_foliar_analysis/);
      assert.match(part.map, /0\.275/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      assert.match(index.map, /show_my_foliar_analysis/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FOLIAR_ANALYSIS_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Relaciones nutrimentales') >= 0);
      assert.ok(widget.contents[0].text.indexOf('velas') >= 0);
    }
  },
  {
    name: 'Público: labs foliar/fruta/pasta chart_elements',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var f = read.summarizeFoliarReport({
        title: 'F1',
        macros: { N: 2.1, Ca: 0.8, K: 3.2 },
        micros: { Fe: 80, Zn: 20 },
        optimalMacro: { N: 3, Ca: 1.25, K: 2.5 }
      });
      assert.ok(f.macros.Ca.dop_percent < 0);
      assert.ok(f.chart_elements.some(function (e) { return e.id === 'Ca'; }));
      var fr = read.summarizeFrutaReport({
        macros: { N: 1.5, Ca: 0.1 },
        micros: { B: 40 },
        calidad: { brix: 10, materiaSeca: 14 },
        calcio: { caTotal: 15, caSolublePct: 20 }
      });
      assert.ok(fr.micros.B);
      assert.ok(fr.calcio.caTotal);
      assert.ok(fr.chart_elements.length >= 3);
      var p = read.summarizePastaReport({
        general: { cee: 2.1, phe: 6.2 },
        cations: { k_ppm: 40, ca_ppm: 120, mg_ppm: 30, na_ppm: 20 },
        anions: { no3_ppm: 50, so4_ppm: 80, cl_ppm: 40 },
        micros: { fe: 1.2, zn: 0.3 },
        ideal: { k: 50, ca: 150 }
      });
      assert.equal(p.general.ce, 2.1);
      assert.equal(p.cations.k.ppm, 40);
      assert.equal(p.cations.k.diff_vs_ideal_ppm, -10);
      assert.ok(p.chart_elements.length >= 4);
    }
  },
  {
    name: 'Público: oleada 4 fertirriego etapas',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var r = read.fertigationDeep({
        fertirriego: {
          program: {
            timeUnit: 'semana',
            columns: [
              { id: 'col1', materialId: 'nitrato_calcio_granular', name: 'Nitrato de Calcio' },
              { id: 'col2', materialId: 'mkp', name: 'MKP' }
            ],
            weeks: [
              {
                stage: 'Veg',
                totals: { N_NO3: 10, N_NH4: 2, K2O: 20, P2O5: 5, K: 16.6, P: 2.18, Ca: 7, CaO: 10 },
                kgByCol: { col1: 12, col2: 4 }
              },
              {
                stage: 'Rep',
                totals: { N_NO3: 15, K2O: 30, P2O5: 8, K: 24.9, P: 3.49 },
                kgByCol: { col1: 8, col2: 6 }
              }
            ],
            chartWaterByStageM3ha: [40, 50]
          }
        },
        extraccionEtapa: {
          stages: ['Veg', 'Rep'],
          nutrients: [{ id: 'N', label: 'N', total: 100 }],
          pct: { N: [40, 60] },
          waterDepthByStageM3ha: [40, 50]
        }
      }, 1);
      assert.equal(r.has_program, true);
      assert.equal(r.stages_count, 2);
      assert.equal(r.selected_stage.index, 1);
      assert.equal(r.program_contribution_kg_ha_cycle.N_NO3, 25);
      assert.ok(r.stages[0].fertilizers_kg_ha.length >= 2);
      assert.ok(r.stages[0].meq_per_L);
      assert.ok(r.stages[0].percent && r.stages[0].percent.anions_triangle_N_P_S);
      assert.equal(r.chart_lamina_m3ha_by_stage[1], 50);
      assert.ok(r.chart_nutrient_kg_ha_by_stage.N_NO3.length === 2);
      assert.ok(r.objective_distribution_pct && r.objective_distribution_pct.has_data);
      assert.equal(r.objective_distribution_pct.pct_by_nutrient.N[1], 60);
    }
  },
  {
    name: 'Público: oleada 4 hidro cycleProgram',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var r = read.hydroDeep({
        hidroponia: {
          stages: [{ id: 'a', name: 'Activa', meq: { K: 5, Ca: 7, Mg: 2, N_NO3: 10 }, ce: 2.1 }],
          activeStageId: 'a',
          fertilizers: [{ id: 'kno3', name: 'KNO3', tank: 'B' }],
          cycleProgram: {
            programName: 'Ciclo tomate',
            activeStageId: 's1',
            stages: [
              { id: 's1', name: 'Inicio', meq: { N_NO3: 8, K: 4, Ca: 6 }, ppm: { Fe: 1.5 } }
            ]
          }
        }
      });
      assert.equal(r.has_program, true);
      assert.equal(r.cycle_program.program_name, 'Ciclo tomate');
      assert.equal(r.active_design_stage.name, 'Activa');
    }
  },
  {
    name: 'Público: oleada 4 enmiendas CIC',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var r = read.amendmentsDeep({
        soilAnalysis: {
          initial: { k: 0.4, ca: 6, mg: 1.2, h: 0.4, na: 0, al: 0, cic: 8 },
          properties: { ph: 6.5, density: 1.2, depth: 20 },
          adjustments: { k: 0.4, ca: 6, mg: 1.2, h: 0, na: 0, al: 0 }
        },
        amendments: {
          selected: ['gypsum', 'custom_yeso_mix'],
          soilReachPercent: 50,
          results: {
            isVisible: true,
            amount: '200 kg/ha',
            rawDetails: [
              {
                id: 'gypsum',
                name: 'Yeso Agrícola',
                amount: 400,
                ca: 93.2,
                mg: 0,
                k: 0,
                so4: 223.2,
                si: 0,
                elementoLimitante: { elemento: 'Ca' }
              },
              {
                id: 'custom_yeso_mix',
                name: 'Mix personalizado',
                amount: 200,
                ca: 40,
                mg: 10,
                k: 5,
                so4: 0,
                si: 0,
                isCustom: true
              }
            ],
            rawTotals: { totalCa: 133.2, totalMg: 10, totalK: 5, totalSi: 0, totalNaRemoval: 0 }
          }
        }
      });
      assert.equal(r.has_data, true);
      assert.equal(r.initial_meq.CIC, 8);
      assert.equal(r.current_saturation_pct.Ca, 75);
      assert.equal(r.ideal_meq_cic.Ca, 5.6);
      assert.equal(r.soil_reach_pct, 50);
      assert.equal(r.doses_count, 2);
      assert.equal(r.doses_kg_ha[0].dose_kg_ha, 200);
      assert.equal(r.doses_kg_ha[1].is_custom, true);
      assert.equal(r.totals_kg_ha.Ca, 66.6);
      assert.ok(r.chart_elements && r.chart_elements.length >= 3);
      assert.ok(r.chart_doses && r.chart_doses.length === 2);
      assert.match(String(r.presentation_hint || ''), /Didáctico|chart_elements/);
    }
  },
  {
    name: 'Público: biblioteca curvas extracción por etapa',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var lib = read.extractionLibraryDeep({
        version: 1,
        presets: [
          {
            id: 'c1',
            title: 'Tomate invernadero',
            savedAt: 1700000000000,
            state: {
              axis: 'etapa',
              stages: ['Veg', 'Flor', 'Fruto'],
              nutrients: [
                { id: 'N', label: 'N', total: 200 },
                { id: 'K', label: 'K', total: 250 }
              ],
              pct: { N: [30, 30, 40], K: [20, 40, 40] },
              waterDepthByStageM3ha: [40, 50, 60]
            }
          },
          {
            id: 'c2',
            title: 'Maíz',
            state: {
              stages: ['A', 'B'],
              nutrients: [{ id: 'N', label: 'N', total: 180 }],
              pct: { N: [50, 50] }
            }
          }
        ]
      });
      assert.equal(lib.has_data, true);
      assert.equal(lib.curves_count, 2);
      assert.equal(lib.curves[0].title, 'Maíz');
      assert.ok(lib.curves[1].curve.by_stage.length === 3);
      assert.equal(lib.curves[1].curve.pct_by_nutrient.N[2], 40);
      assert.ok(lib.chart_curves.length === 2);

      var deep = read.buildDeepRead(
        {
          calculators: {
            extraccionEtapa: {
              stages: ['Veg', 'Rep'],
              nutrients: [{ id: 'N', label: 'N', total: 100 }],
              pct: { N: [40, 60] }
            },
            extraccionEtapaPresets: {
              presets: [
                {
                  id: 'legacy1',
                  title: 'Legacy proyecto',
                  state: {
                    stages: ['X'],
                    nutrients: [{ id: 'P', label: 'P', total: 50 }],
                    pct: { P: [100] }
                  }
                }
              ]
            }
          }
        },
        { section: 'distribucion_nutrimental' }
      );
      assert.equal(deep.extraction.has_data, true);
      assert.equal(deep.extraction_library.has_data, true);
      assert.equal(deep.extraction_library.curves[0].id, 'legacy1');
    }
  },
  {
    name: 'Público: clima deep completo lluvia/ET0/balance',
    run: function () {
      var climateRadar = require('../netlify/functions/lib/public-mcp-climate-radar.js');
      var r = climateRadar.summarizeClimateAnalysis({
        lastUpdated: '2026-03-01',
        rainfall: {
          monthsPrev: { '01': 10, '02': 20 },
          monthsCurr: { '01': 5 },
          previousYear: 2025,
          currentYear: 2026,
          years: {
            2025: { months: { '01': 10, '02': 20 }, partial: false },
            2026: { months: { '01': 5 }, partial: true }
          }
        },
        et0: {
          monthsPrev: { '01': 80, '02': 90 },
          monthsCurr: { '01': 70 },
          previousYear: 2025,
          currentYear: 2026
        },
        rolling: { et0_7d: 28, rain_7d: 4, et0_30d: 110, rain_30d: 12 },
        irrigationQuickCalc: { kc: 1.1, cropName: 'Tomate', periodDays: 7, irrigationValue: 20, irrigationUnit: 'mm', cropAreaHa: 2, irrigatedAreaHa: 2 },
        lastReading: { fetchedAt: '2026-03-01T12:00:00Z', temperature: 24, humidity: 55, rainTodayMm: 0, et0TodayMm: 4.2 }
      });
      assert.equal(r.has_data, true);
      assert.equal(r.rainfall.has_data, true);
      assert.ok(r.rainfall.years.length >= 1);
      assert.equal(r.et0.has_data, true);
      assert.equal(r.rolling_windows.et0_7d_mm, 28);
      assert.equal(r.irrigation_quick_calc.kc, 1.1);
      assert.equal(r.tiempo_actual_guardado.temperature_c, 24);
      assert.ok(r.chart_elements && r.chart_elements.some(function (e) { return e.id === 'et0_7d'; }));
      assert.ok(r.chart_months && r.chart_months.length >= 1);
      assert.match(String(r.presentation_hint || ''), /Didáctico|chart_/);
    }
  },
  {
    name: 'Público: radar snapshot arma capas desde meta',
    run: async function () {
      var climateRadar = require('../netlify/functions/lib/public-mcp-climate-radar.js');
      var calls = [];
      var fakeSb = {
        storage: {
          from: function () {
            return {
              createSignedUrl: async function (path, ttl) {
                calls.push({ path: path, ttl: ttl });
                return { data: { signedUrl: 'https://signed.example/' + path }, error: null };
              }
            };
          }
        }
      };
      var snap = await climateRadar.buildRadarImageSnapshot(fakeSb, {
        id: 'req-1',
        created_at: '2026-03-01T00:00:00Z',
        month_key: '2026-03',
        image_storage_path: 'u/p/ndvi.png',
        meta: {
          date_start: '2026-02-20',
          date_end: '2026-03-01',
          ndmi_storage_path: 'u/p/ndmi.png',
          ndre_storage_path: 'u/p/ndre.png',
          rgb_storage_path: 'u/p/rgb.png',
          location_snapshot: { area_hectares: 12.5, center: { lat: 19.1, lng: -99.1 } }
        }
      });
      assert.equal(snap.id, 'req-1');
      assert.match(snap.images.ndvi.signed_url, /ndvi\.png/);
      assert.match(snap.images.ndmi.signed_url, /ndmi\.png/);
      assert.match(snap.images.ndre.signed_url, /ndre\.png/);
      assert.match(snap.images.rgb.signed_url, /rgb\.png/);
      assert.equal(snap.area_hectares, 12.5);
      var lectura = climateRadar.summarizeLecturaSatelital(
        {
          areaHectares: 10,
          lecturaSatelital: {
            frequency: 'quincenal',
            periods: 2,
            endDate: '2026-12-22',
            franja_pct: 50,
            rows: [
              {
                index: 0,
                label: '8 dic – 22 dic',
                date_start: '2026-12-08',
                date_end: '2026-12-22',
                et0_sum: 40,
                rain_sum: 5,
                riego_m3: 250,
                ndvi_mean: 0.62
              }
            ]
          }
        },
        { irrigationQuickCalc: { kc: 0.8, cropName: 'Aguacate', kcStage: 'Plena producción' } }
      );
      assert.equal(lectura.has_data, true);
      assert.equal(lectura.frequency, 'quincenal');
      assert.equal(lectura.franja_pct, 50);
      assert.equal(lectura.franja_ha, 5);
      assert.equal(lectura.kc, 0.8);
      assert.equal(lectura.rows[0].riego_mm, 5);
      assert.equal(lectura.rows[0].etc_mm, 32);
      assert.equal(lectura.rows[0].days, 15);
      assert.equal(lectura.rows[0].rain_riego_mm, 10);
      assert.ok(lectura.chart && lectura.chart.lines.ndvi[0] === 0.62);
      var radarWriteLectura = require('../netlify/functions/lib/public-mcp-radar-write.js');
      var recovered = radarWriteLectura.lecturaStateFromRequests([
        {
          id: 'old-1',
          created_at: '2026-12-01T10:00:00.000Z',
          image_storage_path: 'old.png',
          meta: { lectura: true, period_index: 0, date_start: '2026-11-01', date_end: '2026-11-15', frequency: 'quincenal' }
        },
        {
          id: 'new-0',
          created_at: '2026-12-22T18:00:01.000Z',
          image_storage_path: 'a.png',
          meta: {
            lectura: true,
            period_index: 0,
            period_label: '8 dic – 22 dic',
            date_start: '2026-12-01',
            date_end: '2026-12-22',
            period_date_start: '2026-12-08',
            period_date_end: '2026-12-22',
            frequency: 'quincenal',
            ndvi_mean: 0.61
          }
        },
        {
          id: 'new-1',
          created_at: '2026-12-22T18:00:02.000Z',
          image_storage_path: 'b.png',
          meta: {
            lectura: true,
            period_index: 1,
            period_label: '23 nov – 7 dic',
            date_start: '2026-11-23',
            date_end: '2026-12-07',
            frequency: 'quincenal'
          }
        },
        {
          id: 'pilot-1',
          created_at: '2026-12-22T18:00:03.000Z',
          image_storage_path: 'pilot.png',
          meta: { lectura: false, date_start: '2026-12-01', date_end: '2026-12-22' }
        }
      ]);
      assert.equal(recovered.rows.length, 2);
      assert.equal(recovered.rows[0].request_id, 'new-0');
      assert.equal(recovered.rows[1].request_id, 'new-1');
      assert.equal(recovered.rows[0].ndvi_mean, 0.61);
      assert.equal(recovered.rows[0].date_start, '2026-12-08');
      assert.equal(recovered.rows[0].date_end, '2026-12-22');
      assert.equal(recovered.frequency, 'quincenal');
      var radarNdviSrc = require('fs').readFileSync(require('path').join(__dirname, '../netlify/functions/radar-ndvi.js'), 'utf8');
      assert.match(radarNdviSrc, /action === 'lectura_recover'/);
      var lecturaUiSrc = require('fs').readFileSync(require('path').join(__dirname, '../assets/np-lectura-satelital.js'), 'utf8');
      assert.match(lecturaUiSrc, /lectura_recover/);
      var recoveredView = climateRadar.summarizeLecturaSatelital(
        { areaHectares: 10, lecturaSatelital: recovered },
        { irrigationQuickCalc: { kc: 0.8 } }
      );
      assert.equal(recoveredView.has_data, true);
      assert.equal(recoveredView.rows.length, 2);
      var radarPart = await tools.callTool('get_placement_map', { section: 'radar' }, { id: 'user-test' });
      assert.match(radarPart.map, /Rangos FAO/);
      assert.match(radarPart.map, /Kc medio/);
      assert.match(radarPart.map, /% franja regada/);
      assert.match(radarPart.map, /GENERAR HISTORICO/);
      assert.match(radarPart.map, /show_field_location_map/);
      assert.match(radarPart.map, /show_my_radar_image/);
      assert.match(radarPart.map, /show_my_lectura_satelital/);
      var lecturaView = tools.resourceRead(require('../netlify/functions/lib/public-mcp-ui.js').LECTURA_VIEW_URI);
      assert.ok(lecturaView && lecturaView.contents[0].text.indexOf('id="chart"') >= 0);
      assert.ok(lecturaView.contents[0].text.indexOf('id="galeria"') >= 0);
      var lecturaCsp = lecturaView.contents[0]._meta.ui.csp.resourceDomains;
      assert.ok(lecturaCsp.indexOf('https://cdn.jsdelivr.net') >= 0);
      assert.ok(lecturaCsp.every(function (d) { return d.indexOf('*') < 0; }));
      assert.match(radarPart.map, /imágenes NDVI, NDMI, NDRE y RGB de cada periodo/);
      assert.match(radarPart.map, /Consultar \/ actualizar suelo/);
      assert.match(radarPart.map, /show_my_radar_edafico/);
      assert.match(radarPart.map, /33 kPa/);
      var climateRadarEdafico = require('../netlify/functions/lib/public-mcp-climate-radar.js');
      assert.equal(climateRadarEdafico.normalizeEdaficoDepth('5 a 15 cm'), '5-15cm');
      assert.equal(climateRadarEdafico.normalizeEdaficoCc('10 kPa'), '10');
      var stratum = climateRadarEdafico.buildEdaficoStratum({
        by_depth: {
          '5-15cm': {
            properties: {
              phh2o: { q50: 6.4, label: 'pH', unit: '' },
              cec: { q50: 18, label: 'CIC', unit: 'cmol/kg' },
              sand: { q50: 40 },
              silt: { q50: 40 },
              clay: { q50: 20 },
              wv0033: { q50: 28 },
              wv0010: { q50: 34 },
              wv1500: { q50: 14 }
            },
            derived: { texture: { sand: 40, silt: 40, clay: 20, class_usda: 'Franco' } }
          }
        }
      }, '5-15cm', '33');
      assert.equal(stratum.ready, true);
      assert.equal(stratum.texture.class_usda, 'Franco');
      assert.equal(stratum.water.hydraulics.cc_vol_pct, 28);
      assert.equal(stratum.water.hydraulics.pmp_vol_pct, 14);
      assert.equal(stratum.water.hydraulics.au_vol_pct, 14);
      var edaficoView = tools.resourceRead(require('../netlify/functions/lib/public-mcp-ui.js').EDAFICO_VIEW_URI);
      assert.ok(edaficoView && edaficoView.contents[0].text.indexOf('id="textura"') >= 0);
      assert.ok(edaficoView.contents[0].text.indexOf('renderUsdaTriangleSvg') >= 0);
      assert.ok(tools.toolsList().some(function (t) { return t.name === 'generate_my_radar_edafico'; }));
      assert.ok(tools.toolsList().some(function (t) { return t.name === 'update_my_radar_edafico'; }));
      assert.match(radarPart.map, /update_my_radar_edafico/);
      assert.match(radarPart.map, /Agotamiento permisible/);
      var rootCache = {
        area_ha: 10,
        by_depth: {
          '0-5cm': { properties: { wv0033: { q50: 30 }, wv1500: { q50: 16 }, wv0010: { q50: 34 } } },
          '5-15cm': { properties: { wv0033: { q50: 31 }, wv1500: { q50: 17 }, wv0010: { q50: 35 } } },
          '15-30cm': { properties: { wv0033: { q50: 32 }, wv1500: { q50: 17 }, wv0010: { q50: 36 } } },
          '30-60cm': { properties: { wv0033: { q50: 33 }, wv1500: { q50: 18 }, wv0010: { q50: 37 } } }
        }
      };
      var root30 = climateRadarEdafico.buildEdaficoRootZone(rootCache, { root_cm: 30, wet_pct: 80, deplete_pct: 40 }, '33', {});
      assert.equal(root30.ready, true);
      assert.equal(root30.root_cm, 30);
      assert.equal(root30.layers.length, 3);
      assert.equal(root30.wet_pct, 80);
      assert.ok(root30.m3_project_au < root30.m3_ha_au * 10);
      assert.ok(edaficoView.contents[0].text.indexOf('id="barraRaiz"') >= 0);
      assert.ok(edaficoView.contents[0].text.indexOf('id="perfil"') >= 0);
      assert.ok(edaficoView.contents[0].text.indexOf('Limo') >= 0);
      var profile = climateRadarEdafico.buildEdaficoProfile({
        by_depth: {
          '0-5cm': { properties: { phh2o: { q50: 6.2 }, cec: { q50: 18 }, soc: { q50: 1.2 }, nitrogen: { q50: 0.1 }, clay: { q50: 20 }, silt: { q50: 30 }, sand: { q50: 50 }, bdod: { q50: 1.3 } } }
        }
      });
      assert.equal(profile[0].silt, 30);
      assert.equal(profile[0].om, 2.0688);
      assert.match(radarPart.map, /perfil vertical/);
      var radarWriteEarly = require('../netlify/functions/lib/public-mcp-radar-write.js');
      assert.equal(radarWriteEarly.normalizeRadarLayer('NDVI'), 'ndvi');
      assert.equal(radarWriteEarly.normalizeRadarLayer('pendiente del predio'), 'pendiente');
      assert.equal(radarWriteEarly.normalizeRadarLayer('altura'), 'altura');
      var radarView = tools.resourceRead(require('../netlify/functions/lib/public-mcp-ui.js').RADAR_IMAGE_VIEW_URI);
      assert.ok(radarView && radarView.contents[0].text.indexOf('id="pic"') >= 0);
      var radarCsp = radarView.contents[0]._meta.ui.csp.resourceDomains;
      assert.ok(radarCsp.length >= 1);
      assert.ok(radarCsp.every(function (d) { return /^https:\/\/[^*/]+$/.test(d); }));
      assert.match(radarPart.map, /detail\.location\.polygon/);
      assert.match(radarPart.map, /1 crédito hasta 30 ha/);
      var locRead = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var loc = locRead.locationDeep({
        location: {
          polygon: [[19.1, -99.1], [19.2, -99.1], [19.2, -99.2]],
          center: { lat: 19.16, lng: -99.13 },
          areaHectares: 12.5,
          perimeter: 1800
        }
      });
      assert.equal(loc.polygon.length, 3);
      assert.equal(loc.polygon[0][0], 19.1);
      var writeLoc = require('../netlify/functions/lib/public-mcp-write.js');
      var metrics = writeLoc.polygonMetrics([[19.1, -99.1], [19.2, -99.1], [19.2, -99.2], [19.1, -99.2]]);
      assert.ok(metrics.areaHectares > 100);
      assert.ok(metrics.perimeter > 0);
      var radarWrite = require('../netlify/functions/lib/public-mcp-radar-write.js');
      var periods = radarWrite.buildLecturaPeriods('quincenal', 2, '2026-12-22');
      assert.equal(periods.length, 2);
      assert.equal(periods[0].date_end, '2026-12-22');
      assert.equal(periods[0].date_start, '2026-12-08');
      var faoCrops = radarWrite.listFaoKc({});
      assert.ok(faoCrops.crops.indexOf('Aguacate') >= 0);
      var fao = radarWrite.listFaoKc({ crop: 'Aguacate', stage: 'Plena producción' });
      assert.equal(fao.rows.length, 1);
      assert.equal(fao.rows[0].kcMid, 0.83);
      assert.match(radarPart.map, /hectáreas del predio/);
      var denied = await radarWrite.generateMyLecturaSatelital(
        { userId: 'user-test', accessToken: 'token' },
        { project_id: 'p1', frequency: 'mensual', periods: 3, confirm_phrase: 'si' }
      );
      assert.equal(denied.ok, false);
      assert.equal(denied.confirm_phrase_required, 'GENERAR HISTORICO');
      var missingFreq = await radarWrite.generateMyLecturaSatelital(
        { userId: 'user-test', accessToken: 'token' },
        { project_id: 'p1', periods: 3, confirm_phrase: 'GENERAR HISTORICO' }
      );
      assert.equal(missingFreq.ok, false);
      assert.match(missingFreq.error, /frecuencia/);
      assert.match(radarPart.map, /Si falta la frecuencia o el número de periodos, los pregunta/);
      assert.equal(calls.length, 4);
    }
  },
  {
    name: 'Público: ferti personalizados en catálogo',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var r = read.fertigationDeep({
        fertirriego: {
          customMaterials: {
            items: [{ id: 'custom_99', name: 'Mi NPK', N_NO3: 10, P2O5: 20, K2O: 30 }]
          },
          program: {
            timeUnit: 'semana',
            columns: [
              { id: 'c1', materialId: 'mkp', name: 'MKP' },
              { id: 'c2', materialId: 'custom_99', name: 'Mi NPK' }
            ],
            weeks: [{ totals: { N_NO3: 1, P2O5: 2 }, kgByCol: { c1: 5, c2: 12 } }],
            chartWaterByStageM3ha: [100]
          }
        }
      });
      assert.equal(r.has_program, true);
      assert.equal(r.custom_fertilizers_in_program, 1);
      var custom = r.fertilizers_catalog.find(function (f) { return f.material_id === 'custom_99'; });
      assert.ok(custom);
      assert.equal(custom.is_custom, true);
      assert.equal(custom.composition_pct.K2O, 30);
      assert.equal(r.stages[0].fertilizers_kg_ha[1].kg_ha, 12);
    }
  },
  {
    name: 'Público: oleada 4 buildDeepRead section programs',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var r = read.buildDeepRead(
        {
          fertirriego: { program: { weeks: [{ totals: { N_NO3: 1 } }] } },
          soilAnalyses: [{ title: 'S', fertility: { p: 1 }, physical: {} }]
        },
        { section: 'programs' }
      );
      assert.ok(r.programs && r.programs.fertirriego.has_program);
      assert.equal(r.labs, null);
    }
  },
  {
    name: 'Público: oleada 5 deep link URL',
    run: function () {
      var cross = require('../netlify/functions/lib/public-mcp-cross.js');
      var link = cross.buildDashboardDeepLink('proj-abc', 'foliar');
      assert.equal(link.url, 'https://nutriplantpro.com/dashboard.html');
      assert.equal(link.url.indexOf('?'), -1);
      assert.equal(link.section_key, 'foliar');
      assert.match(String(link.section_label || link.section_select || ''), /foliar/i);
      var links = cross.projectDeepLinks('proj-abc', 'Lote 1');
      assert.equal(links.ok, true);
      assert.equal(links.dashboard_home, 'https://nutriplantpro.com/dashboard.html');
      assert.ok(links.links.every(function (l) { return l.url === 'https://nutriplantpro.com/dashboard.html'; }));
      assert.ok(links.links.some(function (l) { return l.section === 'vpd' && l.label; }));
    }
  },
  {
    name: 'Público: oleada 5 cross VPD alto + Ca foliar bajo',
    run: function () {
      var cross = require('../netlify/functions/lib/public-mcp-cross.js');
      var r = cross.crossProjectSignals(
        {
          foliarAnalyses: [{ title: 'F1', date: '2026-01-01', macros: { Ca: 0.8, K: 3.2 } }],
          vpdAnalysis: { environmental: { vpd: 2.2 } },
          fertirriego: { program: { weeks: [{ stage: 'Veg', totals: { CaO: 40, K2O: 80, N_NO3: 20 } }] } }
        },
        { project_id: 'p1', project_name: 'Demo' }
      );
      assert.equal(r.ok, true);
      assert.ok(r.snapshot.foliar_ca && r.snapshot.foliar_ca.dop_percent < -10);
      assert.equal(r.snapshot.vpd.band, 'alto');
      assert.ok(r.warnings.some(function (w) { return w.id === 'vpd_alto_y_ca_foliar_bajo'; }));
      assert.equal(r.deep_links.foliar.url, 'https://nutriplantpro.com/dashboard.html');
      assert.equal(r.deep_links.fertirriego.url, 'https://nutriplantpro.com/dashboard.html');
    }
  },
  {
    name: 'Público: oleada 5 cross_manual_signals',
    run: function () {
      var cross = require('../netlify/functions/lib/public-mcp-cross.js');
      var r = cross.crossManualSignals({ foliar_ca_dop_pct: -25, vpd_kPa: 2.1 });
      assert.equal(r.ok, true);
      assert.ok(r.warnings.some(function (w) { return w.id === 'vpd_alto_y_ca_foliar_bajo'; }));
      var empty = cross.crossManualSignals({});
      assert.equal(empty.ok, false);
    }
  },
  {
    name: 'Público: tools oleada 5 registradas',
    run: function () {
      var names = tools.toolsList().map(function (t) { return t.name; });
      ['interpret_project_cross', 'dashboard_link', 'cross_manual_signals'].forEach(function (n) {
        assert.ok(names.indexOf(n) >= 0, n);
      });
      assert.equal(names.indexOf('project_deep_links'), -1);
      var listed = tools.toolsList();
      ['update_my_fertirriego_program', 'update_my_hydro_cycle_program', 'upsert_my_hydro_cycle_catalog', 'update_my_hydro_fertilizer_calc', 'update_my_hydro_cycle_catalog', 'update_my_granular_program'].forEach(function (n) {
        var tool = listed.find(function (t) { return t.name === n; });
        assert.ok(tool, n);
        assert.equal(tool.annotations.destructiveHint, true, n);
      });
    }
  },
  {
    name: 'Público: meq_triangle_balance K-Ca-Mg',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.meqTriangleBalance({ k_meq: 2, ca_meq: 4, mg_meq: 2, n_no3_meq: 5, p_meq: 1, s_meq: 2 });
      assert.equal(r.ok, true);
      var ca = r.cations_K_Ca_Mg.percents.find(function (p) { return p.ion === 'Ca'; });
      assert.equal(ca.pct, 50);
    }
  },
  {
    name: 'Público: uniformidad DU 100% caudales iguales',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.calculateIrrigationUniformity({ samples: [4, 4, 4, 4, 4, 4, 4, 4] });
      assert.equal(r.ok, true);
      assert.equal(r.result.du, 100);
    }
  },
  {
    name: 'Público: foliar window sweet spot',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.classifyFoliarWindow({ temperature_C: 20, rh_pct: 60, wind_kmh: 5 });
      assert.equal(r.ok, true);
      assert.equal(r.classification.classInfo.key, 'muy_favorable');
    }
  },
  {
    name: 'Público: ISH con semanas y kc',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.calculateIsh({
        kc: 1,
        fp: 0.25,
        weeks: [
          { et0_mm: 20, rain_mm: 10, irrigation_mm: 10 },
          { et0_mm: 20, rain_mm: 5, irrigation_mm: 10 }
        ]
      });
      assert.equal(r.ok, true);
      assert.ok(r.result.ish != null && r.result.ish >= 0 && r.result.ish <= 100);
    }
  },
  {
    name: 'Público: tools oleada 2 registradas',
    run: function () {
      var names = tools.toolsList().map(function (t) { return t.name; });
      [
        'calculate_vpd_at_point',
        'meq_triangle_balance',
        'calculate_irrigation_uniformity',
        'classify_foliar_window',
        'calculate_ish',
        'convert_oxide_elemental',
        'soil_cic_balance',
        'water_hardness',
        'calculate_irrigation_balance',
        'granular_mix_blend'
      ].forEach(function (n) {
        assert.ok(names.indexOf(n) >= 0, n);
      });
    }
  },
  {
    name: 'Público: convert_oxide_elemental P2O5→P',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.convertOxideElemental({ form: 'P2O5', value: 2.291, direction: 'to_elemental' });
      assert.equal(r.ok, true);
      assert.ok(Math.abs(r.result - 1) < 0.001);
    }
  },
  {
    name: 'Público: soil_cic_balance ideal Ca 75%',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.soilCicBalance({ k_meq: 0.5, ca_meq: 5, mg_meq: 1.5, h_meq: 1, na_meq: 0, al_meq: 0 });
      assert.equal(r.ok, true);
      assert.equal(r.cic_meq_100g, 8);
      assert.equal(r.ideal_meq.Ca, 6);
      assert.equal(r.ideal_meq.K, 0.4);
    }
  },
  {
    name: 'Público: water_hardness class blanda',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.waterHardness({ hardness_ppm: 40 });
      assert.equal(r.ok, true);
      assert.equal(r.class_es, 'Blanda');
    }
  },
  {
    name: 'Público: irrigation_balance manual',
    run: async function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = await freeCalc.calculateIrrigationBalance({
        kc: 1,
        et0_mm: 35,
        rain_mm: 10,
        irrigation_mm: 20,
        crop_ha: 1
      });
      assert.equal(r.ok, true);
      assert.equal(r.etc_mm, 35);
      assert.equal(r.deficit_crop_mm, 25);
      assert.equal(r.balance_mm, 5);
    }
  },
  {
    name: 'Público: granular_mix_blend Urea+MAP',
    run: function () {
      var freeCalc = require('../netlify/functions/lib/public-mcp-free-calc.js');
      var r = freeCalc.granularMixBlend({
        materials: [
          { name: 'Urea', pct: 50 },
          { name: 'MAP', pct: 50 }
        ],
        dose_kg_ha: 200
      });
      assert.equal(r.ok, true);
      assert.equal(r.blend_pct.N, 28.5);
      assert.equal(r.blend_pct.P2O5, 26);
      assert.equal(r.supply_kg_ha.N, 57);
    }
  },
  {
    name: 'Público: tools oleada 3 registradas',
    run: function () {
      var names = tools.toolsList().map(function (t) { return t.name; });
      [
        'calculate_n_mineralizable',
        'calculate_hydro_pulse',
        'convert_physical_units',
        'lookup_solubility_is',
        'mulder_interactions',
        'distribute_extraction_by_stage',
        'soil_available_water',
        'fertilizer_compatibility',
        'fertilizer_composition_from_formula',
        'agroclimate_forecast_at_point',
        'calculate_fertilizer_carbon'
      ].forEach(function (n) {
        assert.ok(names.indexOf(n) >= 0, n);
      });
    }
  },
  {
    name: 'Público: N mineralizable fórmula',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.calculateNMineralizable({ depth_cm: 30, bulk_density: 1.2, reach_pct: 70, om_pct: 2, n_in_om_pct: 5, mineralization_pct: 2 });
      assert.equal(r.ok, true);
      assert.equal(r.mass_kg_ha.n_mineralizable_year, 50.4);
    }
  },
  {
    name: 'Público: pulso hidro minutos',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.calculateHydroPulse({
        container_L: 10,
        aw_pct: 40,
        depletion_pct: 50,
        drain_pct: 20,
        dripper_lph: 2
      });
      assert.equal(r.ok, true);
      assert.equal(r.minutes, 75);
    }
  },
  {
    name: 'Público: composición KNO3',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.fertilizerCompositionFromFormula({ formula: 'KNO3' });
      assert.equal(r.ok, true);
      assert.ok(r.product_weighted_pct.N > 13 && r.product_weighted_pct.N < 15);
      assert.ok(r.product_weighted_pct.K2O > 45);
    }
  },
  {
    name: 'Público: compatibilidad MAP vs nitrato Ca = I',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.fertilizerCompatibility({ a: 'map', b: 'nitrato_calcio_granular' });
      assert.equal(r.ok, true);
      assert.equal(r.level, 'I');
    }
  },
  {
    name: 'Público: Mulder K antagoniza Mg',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.mulderInteractions({ ion: 'k' });
      assert.equal(r.ok, true);
      assert.ok(r.antagonists.some(function (a) { return a.id === 'mg'; }));
    }
  },
  {
    name: 'Público: agua útil Franco',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.soilAvailableWater({ texture: 'Franco', depth_cm: 30, area_ha: 1 });
      assert.equal(r.ok, true);
      assert.ok(r.available_water_pct > 0);
    }
  },
  {
    name: 'Público: extracción por etapa suma kg',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.distributeExtractionByStage({
        totals_kg_ha: { N: 100 },
        stages: [
          { name: 'veg', pct: 40 },
          { name: 'rep', pct: 60 }
        ]
      });
      assert.equal(r.ok, true);
      assert.equal(r.by_stage[0].kg_ha.N, 40);
      assert.equal(r.by_stage[1].kg_ha.N, 60);
    }
  },
  {
    name: 'Público: solubilidad urea',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.lookupSolubilityIs({ q: 'urea' });
      assert.equal(r.ok, true);
      assert.ok(r.results.length >= 1);
      assert.equal(r.results[0].class_es, 'Alta');
    }
  },
  {
    name: 'Público: magnitudes ha→m2',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.convertPhysicalUnits({ value: 1, from: 'ha', to: 'm2' });
      assert.equal(r.ok, true);
      assert.equal(r.result, 10000);
    }
  },
  {
    name: 'Público: huella carbono urea',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var r = x.calculateFertilizerCarbon({
        area_ha: 1,
        rows: [{ fertilizer_id: 'urea', dose: 100, dose_unit: 'kg_ha' }]
      });
      assert.equal(r.ok, true);
      assert.ok(r.result && r.result.totals && r.result.totals.total_kg_co2e > 0);
    }
  },
  {
    name: 'Público: OAuth PKCE firma y verifica código',
    run: function () {
      var secret = 'test-secret-not-admin';
      var verifier = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-aa';
      var payload = {
        v: 1,
        at: 'access',
        ru: 'https://chatgpt.com/connector/oauth/callback',
        cc: mcpAuth.pkceS256(verifier),
        exp: Date.now() + 60000
      };
      var code = mcpAuth.signCode(payload, secret);
      var back = mcpAuth.verifyCode(code, secret);
      assert.equal(back.at, 'access');
      assert.equal(back.cc, mcpAuth.pkceS256(verifier));
      assert.equal(mcpAuth.allowedRedirect(payload.ru), true);
      assert.equal(mcpAuth.allowedRedirect('https://evil.example/cb'), false);
      assert.equal(
        mcpAuth.allowedRedirect('https://agent.meta.ai/api/hatch/oauth/callback'),
        true
      );
      assert.equal(mcpAuth.allowedRedirect('https://evil.meta.ai/cb'), false);
    }
  },
  {
    name: 'Público: OAuth deriva secreto de variable ya existente',
    run: function () {
      var prev = process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      var prevAgro = process.env.AGROCLIMATE_TOKEN_SECRET;
      delete process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      process.env.AGROCLIMATE_TOKEN_SECRET = 'seed-agro-test';
      var a = mcpAuth.oauthSecret();
      var b = mcpAuth.oauthSecret();
      assert.ok(a && a.length === 64);
      assert.equal(a, b);
      process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = 'explicit-wins';
      assert.equal(mcpAuth.oauthSecret(), 'explicit-wins');
      if (prev == null) delete process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      else process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = prev;
      if (prevAgro == null) delete process.env.AGROCLIMATE_TOKEN_SECRET;
      else process.env.AGROCLIMATE_TOKEN_SECRET = prevAgro;
    }
  },
  {
    name: 'Público: MCP initialize no pide admin',
    run: async function () {
      var res = await handler(
        mcpEvent('POST', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
      );
      assert.equal(res.statusCode, 200);
      var body = JSON.parse(res.body);
      assert.equal(body.result.serverInfo.name, 'NutriPlant PRO');
      assert.match(body.result.instructions, /No hay roster admin|otros clientes|plugin público/);
    }
  },
  {
    name: 'Público: salt_from_meq via MCP sin token',
    run: async function () {
      var res = await handler(
        mcpEvent('POST', {
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'salt_from_meq',
            arguments: { nutrient: 'Ca', meq_L: 1, salt_id: 'nitrato de calcio' }
          }
        })
      );
      var body = JSON.parse(res.body);
      var parsed = JSON.parse(body.result.content[0].text);
      assert.equal(parsed.ok, true);
      assert.ok(parsed.dose.g_per_m3 > 100);
    }
  },
  {
    name: 'Público: summarize_my_farm sin sesión → challenge OAuth',
    run: async function () {
      var res = await handler(
        mcpEvent('POST', {
          jsonrpc: '2.0',
          id: 'farm-oauth',
          method: 'tools/call',
          params: { name: 'summarize_my_farm', arguments: {} }
        })
      );
      assert.equal(res.statusCode, 200);
      assert.match(String(res.headers['WWW-Authenticate'] || ''), /oauth-protected-resource/);
      assert.match(String(res.headers['WWW-Authenticate'] || ''), /insufficient_scope/);
      var body = JSON.parse(res.body);
      assert.equal(body.result.isError, true);
      assert.match(String(body.result.content[0].text), /Conectar cuenta|sesión/i);
    }
  },
  {
    name: 'Público: list_my_projects sin sesión → challenge OAuth (mixed auth)',
    run: async function () {
      var res = await handler(
        mcpEvent('POST', {
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'list_my_projects', arguments: {} }
        })
      );
      assert.equal(res.statusCode, 200);
      assert.match(String(res.headers['WWW-Authenticate'] || ''), /oauth-protected-resource/);
      assert.match(String(res.headers['WWW-Authenticate'] || ''), /insufficient_scope/);
      var body = JSON.parse(res.body);
      assert.equal(body.result.isError, true);
      assert.ok(body.result._meta && body.result._meta['mcp/www_authenticate']);
      assert.match(String(body.result.content[0].text), /Conectar cuenta|sesión/i);
    }
  },
  {
    name: 'Público: Bearer caducado → invalid_token (refresh, no re-login)',
    run: async function () {
      var secret = mcpAuth.oauthSecret() || 'test-oauth-secret-for-public-mcp';
      var prev = process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = secret;
      var expired = mcpAuth.signCode(
        {
          v: 1,
          aud: 'mcp-public',
          typ: 'at',
          uid: '00000000-0000-4000-8000-000000000001',
          email: 'x@test.com',
          exp: Date.now() - 1000
        },
        secret
      );
      var res = await handler(
        mcpEvent(
          'POST',
          {
            jsonrpc: '2.0',
            id: 31,
            method: 'tools/call',
            params: { name: 'list_my_projects', arguments: {} }
          },
          { Authorization: 'Bearer ' + expired }
        )
      );
      assert.equal(res.statusCode, 200);
      assert.match(String(res.headers['WWW-Authenticate'] || ''), /invalid_token/);
      assert.doesNotMatch(String(res.headers['WWW-Authenticate'] || ''), /insufficient_scope/);
      if (prev == null) delete process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      else process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = prev;
    }
  },
  {
    name: 'Público: token puente vigente autentica sin JWT Supabase',
    run: async function () {
      var secret = 'test-bridge-secret-public-mcp';
      var prev = process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = secret;
      var tokens = mcpAuth.issueBridgeTokens(secret, {
        uid: '11111111-1111-4111-8111-111111111111',
        email: 'bridge@test.com',
        sbrt: ''
      });
      var verified = await mcpAuth.verifySubscriber(tokens.access);
      assert.equal(verified.ok, true);
      assert.equal(verified.via, 'bridge');
      assert.equal(verified.userId, '11111111-1111-4111-8111-111111111111');
      assert.ok(mcpAuth.ACCESS_EXPIRES_IN >= 8 * 3600);
      assert.ok(mcpAuth.REFRESH_EXPIRES_IN >= 90 * 24 * 3600);
      var bridged = mcpAuth.bridgeTokenResponse(tokens, 'https://nutriplantpro.com');
      assert.equal(bridged.refresh_token_expires_in, mcpAuth.REFRESH_EXPIRES_IN);
      if (prev == null) delete process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      else process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = prev;
    }
  },
  {
    name: 'Público: refresh con sbrt basura sigue emitiendo puente (no re-login)',
    run: async function () {
      var secret = 'test-bridge-secret-public-mcp-refresh';
      var prev = process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = secret;
      var stale = mcpAuth.issueBridgeTokens(secret, {
        uid: '22222222-2222-4222-8222-222222222222',
        email: 'stay@test.com',
        sbrt: 'supabase-refresh-token-que-ya-expiro'
      });
      var res = await handler({
        httpMethod: 'POST',
        path: '/mcp/oauth/token',
        headers: {
          'content-type': 'application/json',
          host: 'nutriplantpro.com',
          'x-forwarded-proto': 'https'
        },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: stale.refresh
        })
      });
      assert.equal(res.statusCode, 200);
      var body = JSON.parse(res.body);
      assert.ok(body.access_token);
      assert.ok(body.refresh_token);
      assert.ok(body.refresh_token_expires_in >= 90 * 24 * 3600);
      var verified = await mcpAuth.verifySubscriber(body.access_token);
      assert.equal(verified.ok, true);
      assert.equal(verified.userId, '22222222-2222-4222-8222-222222222222');
      if (prev == null) delete process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET;
      else process.env.NUTRIPLANT_PUBLIC_MCP_OAUTH_SECRET = prev;
    }
  },
  {
    name: 'Público: initialize declara modos en instructions + v0.8.2',
    run: async function () {
      var res = await handler(
        mcpEvent('POST', { jsonrpc: '2.0', id: 9, method: 'initialize', params: {} })
      );
      var body = JSON.parse(res.body);
      assert.equal(body.result.serverInfo.version, '0.8.2');
      assert.match(body.result.instructions, /DOS MODOS|Sin cuenta/i);
      assert.match(body.result.instructions, /create_my_project|ESCRITURA/i);
      assert.match(body.result.instructions, /suscriptor vigente|idempotency_key/i);
      assert.match(body.result.instructions, /show_field_location_map|set_my_project_location/i);
      assert.match(body.result.instructions, /pantallas NutriPlant siguen guardadas y ahora no se abren/i);
      assert.ok(body.result.capabilities.prompts);
      assert.ok(body.result.capabilities.resources);
    }
  },
  {
    name: 'Público: show_field_location_map + resource UI',
    run: async function () {
      var list = tools.toolsList();
      var mapTool = list.find(function (t) { return t.name === 'show_field_location_map'; });
      assert.ok(mapTool);
      assert.equal(mapTool.securitySchemes[0].type, 'noauth');
      assert.equal(!!(mapTool._meta && mapTool._meta.ui), false);
      assert.match(mapTool.description, /No abre el mapa en el chat/);
      assert.doesNotMatch(mapTool.description, /Abre el mapa interactivo/);
      var radarTool = list.find(function (t) { return t.name === 'show_my_radar_image'; });
      var lecturaTool = list.find(function (t) { return t.name === 'show_my_lectura_satelital'; });
      assert.match(radarTool.description, /No abre la imagen en el chat/);
      assert.match(lecturaTool.description, /No abre la tabla, la gráfica ni las imágenes en el chat/);
      var shown = await tools.callTool('show_field_location_map', {
        mode: 'polygon',
        project_id: 'proj-demo'
      }, null);
      assert.equal(shown.ok, true);
      assert.equal(shown.input.mode, 'polygon');
      assert.equal(shown.input.project_id, 'proj-demo');
      assert.ok(shown._uiResourceUri);
      var resources = tools.resourcesList();
      assert.equal(resources[0].uri, shown._uiResourceUri);
      var read = tools.resourceRead(shown._uiResourceUri);
      assert.ok(read && read.contents && read.contents[0].text.indexOf('leaflet') >= 0);
      var mapCsp = read.contents[0]._meta.ui.csp;
      assert.ok(mapCsp.resourceDomains.indexOf('https://cdn.jsdelivr.net') >= 0);
      assert.ok(mapCsp.resourceDomains.indexOf('https://a.tile.openstreetmap.org') >= 0);
      assert.ok(mapCsp.connectDomains.indexOf('https://photon.komoot.io') >= 0);
      var res = await handler(
        mcpEvent('POST', {
          jsonrpc: '2.0',
          id: 44,
          method: 'tools/call',
          params: { name: 'show_field_location_map', arguments: { mode: 'point' } }
        })
      );
      var body = JSON.parse(res.body);
      assert.equal(!!(body.result._meta && body.result._meta.ui), false);
      assert.equal(!!(body.result._meta && body.result._meta['openai/outputTemplate']), false);
      var listed = tools.toolsList();
      var withUi = listed.filter(function (t) { return t._meta && t._meta.ui && t._meta.ui.resourceUri; });
      assert.equal(withUi.length, 0);
      var showTools = listed.filter(function (t) { return t.name.indexOf('show_') === 0; });
      assert.equal(showTools.length, 28);
      var resourcesKept = tools.resourcesList();
      assert.ok(resourcesKept.some(function (item) { return item.uri === shown._uiResourceUri; }));
      var calc = listed.find(function (t) { return t.name === 'calculate_my_environmental_vpd'; });
      assert.equal(!!(calc._meta && calc._meta.ui), false);
      var saveProgram = listed.find(function (t) { return t.name === 'update_my_fertirriego_program'; });
      assert.equal(!!(saveProgram._meta && saveProgram._meta.ui), false);
    }
  },
  {
    name: 'Público: mapa de colocación pide sesión y trae la ruta',
    run: async function () {
      var mapTool = tools.toolsList().find(function (t) { return t.name === 'get_placement_map'; });
      assert.ok(mapTool);
      assert.equal(tools.toolNeedsAuth('get_placement_map'), true);
      var out = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.equal(out.ok, true);
      assert.equal(out.section, null);
      assert.match(out.map, /## Ruta/);
      assert.match(out.map, /fertirriego/);
      assert.match(out.map, /El cultivo de la tarjeta es texto de identidad/);
      assert.match(out.map, /No elige el cultivo del Requerimiento/);
      assert.match(out.map, /Guardar Predio guarda solo el polígono/);
      assert.match(out.map, /lectura_satelital/);
      assert.equal(out.map.indexOf('## 10. Fertirriego') < 0, true);
      assert.ok(out.map.length < 12000);
      var ferti = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.equal(ferti.ok, true);
      assert.equal(ferti.section, 'fertirriego');
      assert.match(ferti.map, /## 10\. Fertirriego/);
      assert.match(ferti.map, /fertirriego\.program/);
      assert.equal(tools.PUBLIC_INSTRUCTIONS.indexOf('get_placement_map') >= 0, true);
    }
  },
  {
    name: 'Público: catálogo de cultivos trae plataforma y los de la cuenta',
    run: function () {
      var sub = require('../netlify/functions/lib/public-mcp-subscriber.js');
      assert.equal(tools.toolNeedsAuth('list_my_crop_catalog'), true);
      var catalogs = sub.buildMyCropCatalog(
        {
          custom_granular_crops: {
            mango_user: { name: 'Mango', extraction: { N: 3, P2O5: 1, K2O: 4 } }
          },
          custom_ferti_crops: {
            mora_user: { name: 'Mora', extraction: { N: 2, P2O5: 1, K2O: 3 } }
          }
        },
        { module: 'all' }
      );
      var aguacate = catalogs.granular_crops.items.find(function (item) { return item.id === 'aguacate'; });
      assert.ok(aguacate);
      assert.equal(aguacate.source, 'builtin');
      assert.equal(aguacate.extraction_kg_per_ton.N, 9);
      assert.equal(aguacate.extraction_kg_per_ton.K2O, 16);
      var mango = catalogs.granular_crops.items.find(function (item) { return item.id === 'mango_user'; });
      assert.ok(mango);
      assert.equal(mango.source, 'user');
      assert.equal(mango.name, 'Mango');
      assert.equal(catalogs.fertirriego_crops.items.some(function (item) { return item.id === 'mora_user'; }), true);
      assert.equal(catalogs.granular_crops.items.some(function (item) { return item.id === 'mora_user'; }), false);
      var only = sub.buildMyCropCatalog(null, { module: 'fertirriego', q: 'aguacate' });
      assert.equal(only.fertirriego_crops.count, 1);
      assert.equal(only.fertirriego_crops.items[0].id, 'aguacate');
      assert.equal(tools.PUBLIC_INSTRUCTIONS.indexOf('list_my_crop_catalog') >= 0, true);
    }
  },
  {
    name: 'Público: estimador ambiental simple calcula VPD y muestra la barra',
    run: async function () {
      var climateWrite = require('../netlify/functions/lib/public-mcp-climate-write.js');
      var simple = climateWrite.vpdSimple(20, 50);
      var es = 0.6108 * Math.exp((17.27 * 20) / (20 + 237.3));
      assert.equal(simple.vpd, parseFloat((es - es * 0.5).toFixed(2)));
      var leaf = climateWrite.leafTempFromRadiation(25, 400);
      assert.equal(leaf, 26.2);
      assert.equal(climateWrite.leafTempFromRadiation(25, 200), 25);
      var advanced = climateWrite.vpdAdvanced(25, 40, leaf);
      var esLeaf = 0.6108 * Math.exp((17.27 * 26.2) / (26.2 + 237.3));
      var esAir = 0.6108 * Math.exp((17.27 * 25) / (25 + 237.3));
      assert.equal(advanced.vpd, parseFloat((esLeaf - esAir * 0.4).toFixed(2)));
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('calculate_my_environmental_vpd') >= 0);
      assert.ok(names.indexOf('fetch_my_environmental_climate') >= 0);
      assert.ok(names.indexOf('show_my_environmental_vpd') >= 0);
      assert.equal(tools.toolNeedsWrite('calculate_my_environmental_vpd'), true);
      assert.equal(tools.toolNeedsWrite('fetch_my_environmental_climate'), true);
      assert.equal(tools.toolNeedsWrite('show_my_environmental_vpd'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.equal(clima.ok, true);
      assert.match(clima.map, /calculate_my_environmental_vpd/);
      assert.match(clima.map, /fetch_my_environmental_climate/);
      assert.match(clima.map, /show_my_environmental_vpd/);
      assert.match(clima.map, /temperatura de hoja/);
      assert.match(clima.map, /barra de referencia visual/);
      assert.match(clima.map, /0\.5 a 1\.5/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').VPD_VIEW_URI;
      var view = tools.resourceRead(uri);
      assert.ok(view && view.contents[0].text.indexOf('id="bar"') >= 0);
      assert.ok(view.contents[0].text.indexOf('Déficit de humedad') >= 0);
      assert.ok(view.contents[0].text.indexOf('Radiación solar') >= 0);
      assert.ok(view.contents[0].text.indexOf('Índice UV') >= 0);
    }
  },
  {
    name: 'Público: serie VPD por rango arma tabla y gráfica',
    run: async function () {
      var range = require('../netlify/functions/lib/public-mcp-vpd-range.js');
      assert.equal(range.normalizeGranularity('Hora'), 'hourly');
      assert.equal(range.normalizeGranularity('Semanal'), 'weekly');
      assert.equal(range.normalizeGranularity('Un año'), 'yearly');
      var rows = [
        { at: '2026-12-21T08:00', date: '2026-12-21', vpd: 0.4, uvIndex: 1, shortwaveRadiationWm2: 100 },
        { at: '2026-12-21T14:00', date: '2026-12-21', vpd: 1.8, uvIndex: 6, shortwaveRadiationWm2: 500 },
        { at: '2026-12-21T18:00', date: '2026-12-21', vpd: 1.1, uvIndex: 2, shortwaveRadiationWm2: 200 }
      ];
      var summary = range.aggregateStressRows(rows, 'daily');
      assert.equal(summary.length, 1);
      assert.equal(summary[0].maxVpd, 1.8);
      assert.equal(summary[0].minVpd, 0.4);
      assert.equal(summary[0].hoursHigh, 1);
      assert.equal(summary[0].hoursLow, 1);
      assert.equal(summary[0].hoursOptimal, 1);
      assert.equal(summary[0].stressPct, 66.7);
      assert.equal(summary[0].maxUv, 6);
      var critical = range.extractCriticalEvents(rows, '2026-12-21', '2026-12-21');
      assert.equal(critical.length, 3);
      assert.equal(critical[1].type, 'high');
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('download_my_vpd_range') >= 0);
      assert.ok(names.indexOf('show_my_vpd_range') >= 0);
      assert.equal(tools.toolNeedsWrite('download_my_vpd_range'), true);
      assert.equal(tools.toolNeedsWrite('show_my_vpd_range'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /download_my_vpd_range/);
      assert.match(clima.map, /show_my_vpd_range/);
      assert.match(clima.map, /7 días hacia adelante/);
      assert.match(clima.map, /15 días hacia atrás/);
      assert.match(clima.map, /curva de VPD hora a hora/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').VPD_RANGE_VIEW_URI;
      var view = tools.resourceRead(uri);
      assert.ok(view && view.contents[0].text.indexOf('id="chart"') >= 0);
      assert.ok(view.contents[0].text.indexOf('Horas óptimas') >= 0);
      assert.ok(view.contents[0].text.indexOf('% estrés') >= 0);
      assert.ok(view.contents[0].text.indexOf('% de horas') >= 0);
    }
  },
  {
    name: 'Público: estimador avanzado usa hoja o radiación',
    run: async function () {
      var climateWrite = require('../netlify/functions/lib/public-mcp-climate-write.js');
      var leaf = climateWrite.leafTempFromRadiation(25, 600);
      assert.equal(leaf, 27.4);
      var adv = climateWrite.vpdAdvanced(25, 50, 27.4);
      var esLeaf = 0.6108 * Math.exp((17.27 * 27.4) / (27.4 + 237.3));
      var esAir = 0.6108 * Math.exp((17.27 * 25) / (25 + 237.3));
      assert.equal(adv.vpd, parseFloat((esLeaf - esAir * 0.5).toFixed(2)));
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('calculate_my_advanced_vpd') >= 0);
      assert.ok(names.indexOf('show_my_advanced_vpd') >= 0);
      assert.equal(tools.toolNeedsWrite('calculate_my_advanced_vpd'), true);
      assert.equal(tools.toolNeedsWrite('show_my_advanced_vpd'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /calculate_my_advanced_vpd/);
      assert.match(clima.map, /Estimador avanzado/);
      assert.match(clima.map, /Calcular Déficit de Presión de Vapor/);
      assert.match(clima.map, /W\/m²/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').VPD_VIEW_URI;
      var view = tools.resourceRead(uri);
      assert.ok(view && view.contents[0].text.indexOf('Estimador avanzado') >= 0);
      assert.ok(view.contents[0].text.indexOf('Temperatura de hoja calculada') >= 0);
    }
  },
  {
    name: 'Público: lluvia y ET₀ arma tabla y gráfica con Kc',
    run: async function () {
      var rain = require('../netlify/functions/lib/public-mcp-rain-et0.js');
      var months = rain.aggregateDailyByMonth(
        ['2026-01-01', '2026-01-02', '2026-02-01'],
        [1.2, 0.8, 3],
        2026
      );
      assert.equal(months['01'], 2);
      assert.equal(months['02'], 3);
      var diff = rain.monthDiff({ '01': 10, '02': 4 }, { '01': 7, '02': 6 });
      assert.equal(diff['01'], 3);
      assert.equal(diff['02'], -2);
      assert.equal(rain.sumMonthsTotal({ '01': 10.04, '02': 4.04 }, 2), 14.1);
      assert.equal(rain.normalizeView('Gráfica'), 'grafica');
      assert.equal(rain.normalizeView('tabla'), 'tabla');
      var view = rain.buildView({
        climateAnalysis: {
          rainfall: {
            lat: 20.1,
            lng: -103.2,
            previousYear: 2025,
            currentYear: 2026,
            years: {
              '2025': { months: { '01': 12, '02': 8 }, partial: false },
              '2026': { months: { '01': 10, '02': 4 }, partial: true }
            },
            monthsPrev: { '01': 12, '02': 8 },
            monthsCurr: { '01': 10, '02': 4 },
            diff: diff
          },
          et0: {
            lat: 20.1,
            lng: -103.2,
            previousYear: 2025,
            currentYear: 2026,
            years: {
              '2025': { months: { '01': 40, '02': 50 }, partial: false },
              '2026': { months: { '01': 30, '02': 20 }, partial: true }
            },
            monthsPrev: { '01': 40, '02': 50 },
            monthsCurr: { '01': 30, '02': 20 },
            diff: rain.monthDiff({ '01': 30, '02': 20 }, { '01': 40, '02': 50 })
          },
          irrigationQuickCalc: { kc: 0.8 }
        }
      }, 'Parcela demo', 'grafica');
      assert.equal(view.vista, 'grafica');
      assert.equal(view.rain_rows.length, 3);
      assert.equal(view.et0_rows[1].label.indexOf('parcial') >= 0, true);
      var etc = view.chart.series.filter(function (s) { return s.metric === 'etc'; })[0];
      assert.ok(etc);
      assert.equal(etc.values[0], 24);
      assert.equal(view.kc, 0.8);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('fetch_my_rain_et0') >= 0);
      assert.ok(names.indexOf('show_my_rain_et0') >= 0);
      assert.ok(names.indexOf('set_my_rain_chart_kc') >= 0);
      assert.equal(tools.toolNeedsWrite('fetch_my_rain_et0'), true);
      assert.equal(tools.toolNeedsWrite('show_my_rain_et0'), false);
      assert.equal(tools.toolNeedsWrite('set_my_rain_chart_kc'), true);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /fetch_my_rain_et0/);
      assert.match(clima.map, /show_my_rain_et0/);
      assert.match(clima.map, /set_my_rain_chart_kc/);
      assert.match(clima.map, /Precipitación acumulada/);
      assert.match(clima.map, /ETc = ET₀ × Kc/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').RAIN_ET0_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Precipitación acumulada') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Lluvia vs ET₀') >= 0);
      assert.ok(widget.contents[0].text.indexOf('id="chart"') >= 0);
    }
  },
  {
    name: 'Público: balance hídrico usa periodo, campo y Kc FAO',
    run: async function () {
      var balance = require('../netlify/functions/lib/public-mcp-water-balance.js');
      assert.equal(balance.normalizePeriod('30 días'), 30);
      assert.equal(balance.normalizePeriod('1 día'), 1);
      var data = {
        climateAnalysis: {
          rolling: { et0_1d: 4.2, rain_1d: 1.1, et0_7d: 28.4, rain_7d: 6.5, et0_30d: 120.2, rain_30d: 18 },
          irrigationQuickCalc: {
            periodDays: 30,
            useManualEt0: true,
            manualEt0: 110,
            useManualRain: false,
            macroTunnelNoRain: true,
            cropName: 'Limón — Plena producción',
            kc: 0.77,
            kcStage: 'Plena producción'
          }
        }
      };
      var active = balance.resolveActive(balance.readState(data), data.climateAnalysis.rolling);
      assert.equal(active.et0, 110);
      assert.equal(active.et0Source, 'campo');
      assert.equal(active.rain, 0);
      assert.equal(active.rainSource, 'macrotúnel');
      assert.equal(active.etc, 84.7);
      var sat = balance.resolveActive(balance.readState({ climateAnalysis: { rolling: data.climateAnalysis.rolling, irrigationQuickCalc: { periodDays: 7 } } }), data.climateAnalysis.rolling);
      assert.equal(sat.et0, 28.4);
      assert.equal(sat.rain, 6.5);
      assert.equal(sat.et0Source, 'satélite');
      var pick = balance.pickFao('Limón', 'Plena producción');
      assert.equal(pick.ok, true);
      assert.equal(pick.row.kcMid, 0.77);
      var missing = balance.pickFao('Limón', '');
      assert.equal(missing.ok, false);
      assert.equal(missing.needs_stage, true);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_water_balance') >= 0);
      assert.ok(names.indexOf('show_my_water_balance') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_water_balance'), true);
      assert.equal(tools.toolNeedsWrite('show_my_water_balance'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /update_my_water_balance/);
      assert.match(clima.map, /ETo activa/);
      assert.match(clima.map, /Macrotúnel/);
      assert.match(clima.map, /FAO-56/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').WATER_BALANCE_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('ETo activa') >= 0);
      assert.ok(widget.contents[0].text.indexOf('FAO-56') >= 0);
      assert.equal(balance.irrigationMmFromM3(40, 10), 0.4);
      var areas = balance.resolveAreas(
        { cropAreaHa: null, irrigatedAreaHa: 10 },
        { location: { areaHectares: 25 } }
      );
      assert.equal(areas.cropHa, 25);
      assert.equal(areas.irrigatedHa, 10);
      var view = balance.buildView({
        location: { areaHectares: 25 },
        climateAnalysis: {
          rolling: { et0_7d: 28.4, rain_7d: 6.5 },
          irrigationQuickCalc: { periodDays: 7, irrigationValue: 40, irrigatedAreaHa: 10, kc: 0.8 }
        }
      }, 'Parcela demo', {});
      assert.equal(view.irrigation_m3, 40);
      assert.equal(view.irrigation_mm, 0.4);
      assert.equal(view.irrigated_area_ha, 10);
      assert.equal(view.crop_area_ha, 25);
      assert.match(clima.map, /40 m³/);
      assert.ok(widget.contents[0].text.indexOf('Superficie regada') >= 0);
    }
  },
  {
    name: 'Público: balance hídrico usa almacén de suelo y raíces',
    run: async function () {
      var balance = require('../netlify/functions/lib/public-mcp-water-balance.js');
      assert.equal(balance.matchTexture('Franco Arcillo Arenoso'), 'Franco arcilloso arenoso');
      assert.equal(balance.normalizeRootReachPct(4), 10);
      assert.equal(balance.normalizeRootReachPct(140), 100);
      var data = {
        location: { areaHectares: 25 },
        soilAnalyses: [
          {
            physical: { texturalClass: 'Franco', fieldCapacity: '', wiltingPoint: '' },
            fertility: { depthCm: '30', reachPct: '40' }
          }
        ],
        climateAnalysis: {
          irrigationQuickCalc: {
            cropAreaHa: 25,
            rootReachPct: 40,
            soilWaterRef: { texture: 'Franco', cc: 22, pmp: 11, depthCm: 30, theta: 14, source: 'textura' }
          }
        }
      };
      assert.equal(balance.latestSoilReachPct(data), 40);
      var state = balance.readState(data);
      var soil = balance.computeSoilStorage(state.soilWaterRef, state, data);
      assert.equal(soil.cc, 22);
      assert.equal(soil.pmp, 11);
      assert.equal(soil.au, 11);
      assert.equal(soil.zoneHigh, 17.6);
      assert.equal(soil.pctAu, 27.3);
      assert.equal(soil.to60M3, 1080);
      assert.equal(soil.toCcM3, 2400);
      var sug60 = balance.suggestSoilStorage(soil, 'objective60');
      assert.equal(sug60.mode, 'deficit');
      assert.equal(sug60.m3, 1080);
      var sugCc = balance.suggestSoilStorage(soil, 'cc');
      assert.equal(sugCc.m3, 2400);
      var wet = balance.computeSoilStorage(
        { texture: 'Franco', cc: 22, pmp: 11, depthCm: 30, theta: 18, source: 'textura' },
        state,
        data
      );
      assert.equal(wet.status, 'sobre_60');
      assert.equal(balance.suggestSoilStorage(wet, 'objective60').clearFields, true);
      var view = balance.buildView(data, 'Parcela demo', {});
      assert.equal(view.root_reach_pct, 40);
      assert.equal(view.suggested_irrigated_ha, 10);
      assert.equal(view.soil_lab_reach_pct, 40);
      assert.equal(view.soil_suggest_60_m3, 1080);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /Sugerir hasta 60% AU/);
      assert.match(clima.map, /Usar % del análisis de suelo/);
      assert.match(clima.map, /Agua útil = CC − PMP/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').WATER_BALANCE_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget.contents[0].text.indexOf('Almacén suelo') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Raíces en superficie') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Hasta 60% AU') >= 0);
    }
  },
  {
    name: 'Público: balance hídrico muestra la estimación rápida',
    run: async function () {
      var balance = require('../netlify/functions/lib/public-mcp-water-balance.js');
      var data = {
        location: { areaHectares: 25 },
        climateAnalysis: {
          rolling: { et0_7d: 28.4, rain_7d: 6.5 },
          irrigationQuickCalc: {
            periodDays: 7,
            kc: 0.8,
            irrigationValue: 40,
            cropAreaHa: 25,
            irrigatedAreaHa: 10,
            soilStorageMode: 'deficit',
            soilStorageM3: 1080
          }
        }
      };
      var estimate = balance.computeQuickEstimate(balance.readState(data), data);
      assert.equal(estimate.et0_mm, 28.4);
      assert.equal(estimate.rain_mm, 6.5);
      assert.equal(estimate.etc_mm, 22.7);
      assert.equal(estimate.deficit_climate_mm, 21.9);
      assert.equal(estimate.deficit_crop_mm, 16.2);
      assert.equal(estimate.irrigation_mm, 0.4);
      assert.equal(estimate.balance_mm, 16);
      assert.equal(estimate.integrated_m3, 5080);
      var surplus = balance.computeQuickEstimate(balance.readState({
        location: { areaHectares: 25 },
        climateAnalysis: {
          rolling: { et0_7d: 10, rain_7d: 20 },
          irrigationQuickCalc: { periodDays: 7, kc: 1, cropAreaHa: 25 }
        }
      }), {
        location: { areaHectares: 25 },
        climateAnalysis: {
          rolling: { et0_7d: 10, rain_7d: 20 },
          irrigationQuickCalc: { periodDays: 7, kc: 1, cropAreaHa: 25 }
        }
      });
      assert.equal(surplus.deficit_crop_mm, -10);
      assert.equal(surplus.rows[4].label.indexOf('Superávit del cultivo') >= 0, true);
      var view = balance.buildView(data, 'Parcela demo', {});
      assert.equal(view.estimate.period_label, '7 días');
      assert.equal(view.estimate.suggested_m3, 5080);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /Estimación rápida/);
      assert.match(clima.map, /Balance hídrico/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').WATER_BALANCE_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget.contents[0].text.indexOf('Estimación rápida') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Riego sugerido') >= 0);
    }
  },
  {
    name: 'Público: rendimiento hídrico arma ciclo, tabla e ISH',
    run: async function () {
      var ish = require('../netlify/functions/lib/public-mcp-ish.js');
      var NpIsh = require('../assets/np-ish-core.js');
      var data = {
        location: { center: { lat: 20.1, lng: -103.2 } },
        climateAnalysis: {
          irrigationQuickCalc: {
            periodDays: 7,
            kc: 0.8,
            irrigationValue: 40,
            irrigationUnit: 'm3',
            irrigatedAreaHa: 10
          },
          ish: {
            cycleStart: '2026-12-01',
            cycleEnd: '2026-12-14',
            irrigationEffectivePct: 80,
            weeks: [
              { weekStart: '2026-12-01', weekEnd: '2026-12-07', rain_mm: 5, et0_mm: 20, irrigation_mm: 4 },
              { weekStart: '2026-12-08', weekEnd: '2026-12-14', rain_mm: 0, et0_mm: 21, irrigation_mm: 0 }
            ]
          }
        }
      };
      var applied = ish.applyCommon(data, { usar_kc_guardado: true, calcular: true });
      assert.equal(applied.ok, true);
      var view = ish.buildView(data, 'Parcela demo', {});
      assert.equal(view.kc, 0.8);
      assert.equal(view.irrigation_effective_pct, 80);
      assert.equal(view.weeks[0].irrigation_m3_ha, 40);
      assert.equal(view.weeks[0].etc_mm, 16);
      assert.equal(view.weeks[0].deficit_mm, 7.8);
      assert.ok(view.ish != null);
      assert.equal(view.chart.length, 2);
      var sug = NpIsh.suggestIrrigationFromBalance(data.climateAnalysis.irrigationQuickCalc, data.climateAnalysis.ish.weeks);
      assert.equal(sug.irrigation_mm, 0.4);
      var blocked = NpIsh.suggestIrrigationFromBalance({ periodDays: 30, irrigationValue: 40, irrigatedAreaHa: 10 }, data.climateAnalysis.ish.weeks);
      assert.equal(blocked, null);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('fetch_my_ish_climate') >= 0);
      assert.ok(names.indexOf('update_my_ish') >= 0);
      assert.ok(names.indexOf('show_my_ish') >= 0);
      assert.equal(tools.toolNeedsWrite('fetch_my_ish_climate'), true);
      assert.equal(tools.toolNeedsWrite('update_my_ish'), true);
      assert.equal(tools.toolNeedsWrite('show_my_ish'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /fetch_my_ish_climate/);
      assert.match(clima.map, /Obtener lluvia y ET₀ del ciclo/);
      assert.match(clima.map, /solo si el periodo ahí es 7 días/);
      assert.match(clima.map, /Rendimiento agrícola/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').ISH_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Rendimiento hídrico') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Tabla semanal') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Riego m³/ha') >= 0);
    }
  },
  {
    name: 'Público: riesgo térmico resume helada, suelo y radiación',
    run: async function () {
      var thermal = require('../netlify/functions/lib/public-mcp-thermal.js');
      assert.equal(thermal.normalizeGranularity('Hora'), 'hourly');
      assert.equal(thermal.normalizeGranularity('Semanal'), 'weekly');
      assert.equal(thermal.normalizeGranularity('día'), 'daily');
      var rows = [
        { at: '2026-12-20T02:00', date: '2026-12-20', airTemp: -1.2, dewPoint: -2, windSpeed: 4, cloudCover: 10, shortwaveRadiationWm2: 0, soil0: 3, soil6: 6, soil18: 9, soil54: 12 },
        { at: '2026-12-20T14:00', date: '2026-12-20', airTemp: 22.4, dewPoint: 8, windSpeed: 8, cloudCover: 20, shortwaveRadiationWm2: 740, soil0: 29.5, soil6: 21, soil18: 18, soil54: 16 },
        { at: '2026-12-21T03:00', date: '2026-12-21', airTemp: 1.5, dewPoint: 0.2, windSpeed: 2, cloudCover: 40, shortwaveRadiationWm2: 0, soil0: 8, soil6: 9, soil18: 11, soil54: 13 }
      ];
      var stats = thermal.analyzeRows(rows);
      assert.equal(stats.minAir, -1.2);
      assert.equal(stats.maxAir, 22.4);
      assert.equal(stats.frostHours, 1);
      assert.equal(stats.peakRad, 740);
      assert.equal(stats.soilHoursBelow, 2);
      assert.equal(stats.soilHoursAbove, 1);
      assert.equal(stats.soilExt.soil0.min, 3);
      assert.equal(stats.soilExt.soil0.max, 29.5);
      var periods = thermal.aggregateByPeriod(rows, 'daily');
      assert.equal(periods.length, 2);
      assert.equal(periods[0].frostHours, 1);
      var view = thermal.buildView({
        meta: { granularity: 'hourly', startDate: '2026-12-20', endDate: '2026-12-21', sampleHours: 3 },
        hourlyRows: rows,
        periodRows: periods
      }, 'Parcela demo');
      assert.equal(view.kind, 'thermal_risk');
      assert.equal(view.min_air, -1.2);
      assert.equal(view.max_air, 22.4);
      assert.equal(view.chart_mode, 'hourly');
      assert.equal(view.chart_points.length, 3);
      assert.equal(view.chart_points[1].shortwaveRadiationWm2, 740);
      assert.equal(view.soil[0].min, 3);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('download_my_thermal_risk') >= 0);
      assert.ok(names.indexOf('show_my_thermal_risk') >= 0);
      assert.equal(tools.toolNeedsWrite('download_my_thermal_risk'), true);
      assert.equal(tools.toolNeedsWrite('show_my_thermal_risk'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /download_my_thermal_risk/);
      assert.match(clima.map, /radiación va rellena/);
      assert.match(clima.map, /temperatura del aire es una línea/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').THERMAL_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Riesgo térmico') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Temperatura del suelo') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Helada') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Radiación rellena') >= 0);
    }
  },
  {
    name: 'Público: tiempo actual arma la lectura del predio',
    run: async function () {
      var live = require('../netlify/functions/lib/public-mcp-live-weather.js');
      var rolling = live.computeRollingWindows({
        time: ['2026-12-20', '2026-12-21', '2026-12-22'],
        precipitation_sum: [1.2, 0, 3.4],
        et0_fao_evapotranspiration: [3.1, 4.0, 4.6]
      });
      assert.equal(rolling.rain_1d, 3.4);
      assert.equal(rolling.et0_1d, 4.6);
      assert.equal(rolling.rain_7d, 4.6);
      assert.equal(live.windDirLabel(90), 'E (90°)');
      var view = live.buildView({
        fetchedAt: '2026-12-22T16:00:00.000Z',
        lat: 20.67123,
        lng: -103.35111,
        temperature: 24.2,
        humidity: 48,
        shortwaveRadiation: 612.4,
        uvIndex: 6.2,
        dewPoint: 12.1,
        windSpeedKmh: 11.4,
        windDirection: 225,
        cloudCover: 35,
        rainTodayMm: 3.4,
        et0TodayMm: 4.6
      }, rolling, 'Parcela demo');
      assert.equal(view.kind, 'live_weather');
      assert.equal(view.temperature_c, 24.2);
      assert.equal(view.rain_today_mm, 3.4);
      assert.equal(view.et0_today_mm, 4.6);
      assert.equal(view.uv_index, 6.2);
      assert.equal(view.cloud_cover_pct, 35);
      assert.equal(view.wind_direction_label, 'SO (225°)');
      var climateRadar = require('../netlify/functions/lib/public-mcp-climate-radar.js');
      var saved = climateRadar.summarizeClimateAnalysis({
        lastReading: {
          fetchedAt: '2026-12-22T16:00:00.000Z',
          lat: 20.67,
          lng: -103.35,
          temperature: 24.2,
          humidity: 48,
          shortwaveRadiation: 612,
          uvIndex: 6.2,
          dewPoint: 12.1,
          windSpeedKmh: 11.4,
          windDirection: 225,
          cloudCover: 35,
          rainTodayMm: 3.4,
          et0TodayMm: 4.6
        }
      });
      assert.equal(saved.tiempo_actual_guardado.lat, 20.67);
      assert.equal(saved.tiempo_actual_guardado.uv_index, 6.2);
      assert.equal(saved.tiempo_actual_guardado.rain_today_mm, 3.4);
      assert.ok(saved.chart_elements.some(function (e) { return e.id === 'uv'; }));
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('fetch_my_live_weather') >= 0);
      assert.ok(names.indexOf('show_my_live_weather') >= 0);
      assert.equal(tools.toolNeedsWrite('fetch_my_live_weather'), true);
      assert.equal(tools.toolNeedsWrite('show_my_live_weather'), false);
      var clima = await tools.callTool('get_placement_map', { section: 'clima' }, { id: 'user-test' });
      assert.match(clima.map, /fetch_my_live_weather/);
      assert.match(clima.map, /Lluvia acumulada de hoy/);
      assert.match(clima.map, /ET₀ de hoy/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').LIVE_WEATHER_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Tiempo actual en el predio') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Lluvia acumulada (hoy)') >= 0);
      assert.ok(widget.contents[0].text.indexOf('ET₀ (hoy)') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Índice UV') >= 0);
    }
  },
  {
    name: 'Público: Balance de Bases calcula ajuste y dosis de yeso',
    run: async function () {
      var bases = require('../netlify/functions/lib/public-mcp-base-balance.js');
      var adj = bases.idealAdjustments({ k: 0.5, ca: 8, mg: 2, h: 2, na: 0.5, al: 0.5 });
      assert.equal(adj.cic, 13.5);
      assert.equal(adj.k, 0.18);
      assert.equal(adj.ca, 1.45);
      assert.equal(adj.mg, -0.24);
      assert.equal(adj.h, -2);
      var gypsum = bases.FACTORY.find(function (row) { return row.id === 'gypsum'; });
      var sop = bases.FACTORY.find(function (row) { return row.id === 'sop-granular'; });
      var calc = bases.calculateDoses({
        adjustments: adj,
        selected: [gypsum, sop],
        depthCm: 30,
        density: 1.1,
        ph: 6.2
      });
      assert.ok(calc.details.some(function (row) { return row.id === 'gypsum' && row.amount > 1000; }));
      assert.ok(calc.details.some(function (row) { return row.id === 'sop-granular' && row.amount > 100; }));
      var half = bases.buildView({
        soilAnalysis: {
          initial: { k: 0.5, ca: 8, mg: 2, h: 2, na: 0.5, al: 0.5, cic: 13.5 },
          properties: { ph: 6.2, density: 1.1, depth: 30 },
          adjustments: adj
        },
        amendments: {
          selected: ['gypsum', 'sop-granular'],
          soilReachPercent: 50,
          results: { rawDetails: calc.details, rawTotals: calc.totals, isVisible: true }
        }
      }, 'Lote', []);
      assert.equal(half.kind, 'base_balance');
      assert.equal(half.soil_reach_pct, 50);
      assert.ok(half.doses[0].amount_kg_ha < calc.details[0].amount);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_base_balance') >= 0);
      assert.ok(names.indexOf('show_my_base_balance') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_base_balance'), true);
      assert.equal(tools.toolNeedsWrite('show_my_base_balance'), false);
      var part = await tools.callTool('get_placement_map', { section: 'bases' }, { id: 'user-test' });
      assert.match(part.map, /update_my_base_balance/);
      assert.match(part.map, /nueva_enmienda/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').BASE_BALANCE_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Meq a ajustar') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Resultado del cálculo') >= 0);
    }
  },
  {
    name: 'Público: requerimiento granular elige cultivo y rendimiento del módulo',
    run: async function () {
      var gran = require('../netlify/functions/lib/public-mcp-granular.js');
      var custom = {
        mango: { name: 'Mango', extraction: { N: 3, P2O5: 1, K2O: 4, SO4: 1.2 } }
      };
      var grano = gran.resolveCrop('maíz extracción grano', custom);
      assert.equal(grano.id, 'maiz_grano');
      assert.equal(grano.name, 'Maíz (solo grano)');
      assert.equal(grano.extraction.K2O, 5);
      var planta = gran.resolveCrop('Maíz', custom);
      assert.equal(planta.id, 'maiz');
      assert.equal(planta.extraction.K2O, 16);
      var aguacate = gran.resolveCrop('Aguacate', custom);
      assert.equal(aguacate.id, 'aguacate');
      assert.equal(aguacate.extraction.N, 9);
      assert.equal(aguacate.extraction.K2O, 16);
      var mango = gran.resolveCrop('Mango', custom);
      assert.equal(mango.id, 'mango');
      assert.equal(mango.source, 'user');
      assert.equal(mango.extraction.N, 3);
      var view = gran.buildView({
        cultivo: 'Tomate',
        rendimientoEsperado: 80,
        granular: { requirements: { cropType: 'aguacate', targetYield: 12 } }
      }, 'Lote', custom);
      assert.equal(view.kind, 'granular_requirement');
      assert.equal(view.crop_id, 'aguacate');
      assert.equal(view.card_crop, 'Tomate');
      assert.equal(view.card_yield, 80);
      assert.equal(view.target_yield_t_ha, 12);
      assert.equal(view.extraction_kg_t.N, 9);
      assert.equal(view.extraction_total_kg_ha.N, 108);
      assert.equal(view.extraction_total_kg_ha.K2O, 192);
      var empty = gran.buildView({ cultivo: 'Tomate', rendimientoEsperado: 80 }, 'Lote', custom);
      assert.equal(empty.crop_id, null);
      assert.equal(empty.target_yield_t_ha, null);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_granular_requirement') >= 0);
      assert.ok(names.indexOf('show_my_granular_requirement') >= 0);
      assert.ok(names.indexOf('upsert_my_granular_crop') >= 0);
      assert.ok(names.indexOf('delete_my_granular_crop') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_granular_requirement'), true);
      assert.equal(tools.toolNeedsWrite('show_my_granular_requirement'), false);
      assert.equal(tools.toolNeedsWrite('upsert_my_granular_crop'), true);
      assert.equal(tools.toolNeedsWrite('delete_my_granular_crop'), true);
      var part = await tools.callTool('get_placement_map', { section: 'granular' }, { id: 'user-test' });
      assert.match(part.map, /update_my_granular_requirement/);
      assert.match(part.map, /Rendimiento Objetivo/);
      assert.match(part.map, /Maíz \(solo grano\)/);
      assert.match(part.map, /restos de la producción pasada/);
      var crops = await tools.callTool('get_placement_map', { section: 'cultivos' }, { id: 'user-test' });
      assert.match(crops.map, /upsert_my_granular_crop/);
      assert.match(crops.map, /BORRAR CULTIVO/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      assert.match(index.map, /update_my_granular_requirement/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').GRANULAR_REQ_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Extracción por tonelada') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Rendimiento objetivo') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Requerimiento Real') >= 0);
    }
  },
  {
    name: 'Público: requerimiento granular calcula suelo, eficiencia y requerimiento real',
    run: async function () {
      var gran = require('../netlify/functions/lib/public-mcp-granular.js');
      assert.equal(gran.DEFAULT_EFFICIENCY.N, 75);
      assert.equal(gran.DEFAULT_EFFICIENCY.P2O5, 50);
      assert.equal(gran.DEFAULT_EFFICIENCY.K2O, 90);
      assert.equal(gran.DEFAULT_EFFICIENCY.SiO2, 90);
      assert.equal(gran.DEFAULT_EFFICIENCY.Zn, 85);
      var base = gran.buildView({
        granular: { requirements: { cropType: 'aguacate', targetYield: 12 } }
      }, 'Lote', {});
      assert.equal(base.extraction_total_kg_ha.N, 108);
      assert.equal(base.soil_adjustment_kg_ha.N, 108);
      assert.equal(base.efficiency_pct.N, 75);
      assert.equal(base.real_requirement_kg_ha.N, 144);
      assert.equal(base.real_requirement_kg_ha.P2O5, 96);
      var edited = gran.buildView({
        granular: {
          requirements: {
            cropType: 'aguacate',
            targetYield: 12,
            extractionOverrides: { aguacate: { N: 10, P2O5: 4, K2O: 16, CaO: 8, MgO: 4, SO4: 10, Fe: 0.08, Mn: 0.07, B: 0.05, Zn: 0.175, Cu: 0.01, Mo: 0.05, SiO2: 0 } },
            adjustment: { N: 90, P2O5: 48, K2O: 192, CaO: 96, MgO: 48, SO4: 120, Fe: 0.96, Mn: 0.84, B: 0.6, Zn: 2.1, Cu: 0.12, Mo: 0.6, SiO2: 0 },
            efficiency: { N: 80, P2O5: 50, K2O: 90, CaO: 90, MgO: 90, SO4: 90, Fe: 85, Mn: 85, B: 85, Zn: 85, Cu: 85, Mo: 85, SiO2: 90 }
          }
        }
      }, 'Lote', {});
      assert.equal(edited.extraction_kg_t.N, 10);
      assert.equal(edited.extraction_total_kg_ha.N, 120);
      assert.equal(edited.soil_adjustment_kg_ha.N, 90);
      assert.equal(edited.real_requirement_kg_ha.N, 112.5);
      var soil = {
        id: 'lab-1',
        title: 'Lab marzo',
        date: '2026-03-01',
        physical: { bulkDensity: 1 },
        fertility: {
          depthCm: 20,
          reachPct: 100,
          nNo3: 20,
          ideal: { nNo3: 40 }
        }
      };
      var brought = gran.buildView({
        soilAnalyses: [soil],
        granular: { requirements: { cropType: 'aguacate', targetYield: 12, soilAnalysisId: 'lab-1' } }
      }, 'Lote', {});
      assert.equal(brought.soil_analysis, 'Lab marzo · 2026-03-01');
      assert.equal(brought.soil_considered_kg_ha.N, -4);
      assert.equal(brought.soil_adjustment_kg_ha.N, 112);
      assert.equal(brought.real_requirement_kg_ha.N, 149.33);
      soil.fertility.nNo3 = 50;
      var excess = gran.consideredOxide(soil);
      assert.equal(excess.considered.N, 2);
      soil.fertility.nNo3 = 500;
      var maintained = gran.buildView({
        soilAnalyses: [soil],
        granular: { requirements: { cropType: 'aguacate', targetYield: 12, soilAnalysisId: 'lab-1' } }
      }, 'Lote', {});
      assert.equal(gran.GRANULAR_SOIL_FLOOR_PCT, 25);
      assert.equal(maintained.soil_adjustment_kg_ha.N, 27);
      assert.equal(maintained.soil_floor_nutrients.indexOf('N') >= 0, true);
      assert.equal(maintained.real_requirement_kg_ha.N, 36);
      var granPart = await tools.callTool('get_placement_map', { section: 'granular' }, { id: 'user-test' });
      assert.match(granPart.map, /25 % de mantenimiento/);
      assert.match(granPart.map, /aunque sea 0/);
      assert.match(granPart.map, /suelta el análisis/);
    }
  },
  {
    name: 'Público: programa granular arma mezcla con el catálogo',
    run: async function () {
      var prog = require('../netlify/functions/lib/public-mcp-granular-program.js');
      var items = [
        { name: 'MAP', composition_pct: { N: 11, P2O5: 52, K2O: 0 }, chloride: false },
        { name: 'Nitrato de Potasio', composition_pct: { N: 13, P2O5: 0, K2O: 46 }, chloride: false },
        { name: 'Nitrato de Calcio', composition_pct: { N: 15.5, P2O5: 0, K2O: 0 }, chloride: false },
        { name: 'Cloruro de Potasio', composition_pct: { N: 0, P2O5: 0, K2O: 60 }, chloride: true }
      ];
      assert.equal(prog.resolveMaterial('nitrato potasio', items).name, 'Nitrato de Potasio');
      assert.equal(prog.resolveMaterial('MAP', items).name, 'MAP');
      assert.equal(prog.resolveMaterial('nitrato', items), null);
      var app = prog.recalcApp({
        doseKgHa: 500,
        materials: [
          { name: 'MAP', percentage: 20, N: 2.2, P2O5: 10.4, K2O: 0 },
          { name: 'Nitrato de Potasio', percentage: 40, N: 5.2, P2O5: 0, K2O: 18.4 }
        ]
      });
      assert.equal(app.composition.N, 7.4);
      assert.equal(app.composition.P2O5, 10.4);
      assert.equal(app.composition.K2O, 18.4);
      assert.equal(app.results.P2O5, 52);
      assert.equal(app.results.K2O, 92);
      assert.equal(app.npk, '1.0:1.4:2.5');
      var names = tools.toolsList().map(function (t) { return t.name; });
      var blendItems = [
        { name: 'MAP', chloride: false, composition_pct: { N: 11, P2O5: 52, K2O: 0, Zn: 0, Fe: 0, Mn: 0, B: 0, Cu: 0, Mo: 0 } },
        { name: 'Nitrato de Potasio', chloride: false, composition_pct: { N: 13, P2O5: 0, K2O: 46, Zn: 0, Fe: 0, Mn: 0, B: 0, Cu: 0, Mo: 0 } },
        { name: 'Cloruro de Potasio', chloride: true, composition_pct: { N: 0, P2O5: 0, K2O: 60, Zn: 0, Fe: 0, Mn: 0, B: 0, Cu: 0, Mo: 0 } },
        { name: 'Fosfonitrato 33-03-00', chloride: false, composition_pct: { N: 33, P2O5: 3, K2O: 0, Zn: 0, Fe: 0, Mn: 0, B: 0, Cu: 0, Mo: 0 } },
        { name: 'Urea', chloride: false, composition_pct: { N: 46, P2O5: 0, K2O: 0, Zn: 0, Fe: 0, Mn: 0, B: 0, Cu: 0, Mo: 0 } },
        { name: 'Micro Mix', chloride: false, composition_pct: { N: 0, P2O5: 0, K2O: 0, Zn: 4, Fe: 8, Mn: 1, B: 1, Cu: 0, Mo: 0.06 } }
      ];
      var fruit = prog.suggestBlend({ N: 200, P2O5: 100, K2O: 400, Zn: 2, Fe: 0, Mn: 0, B: 0, Cu: 0, Mo: 0 }, blendItems, { cropId: 'banano' });
      assert.equal(fruit.ok, true);
      assert.equal(fruit.sources.fosforo, 'MAP');
      assert.equal(fruit.sources.potasio, 'Nitrato de Potasio');
      assert.equal(fruit.sources.nitrogeno, 'Fosfonitrato 33-03-00');
      assert.equal(fruit.application.percentage_sum, 100);
      assert.ok(Math.abs(fruit.application.results.P2O5 - 100) < 0.2);
      assert.ok(Math.abs(fruit.application.results.K2O - 400) < 0.2);
      assert.ok(Math.abs(fruit.application.results.N - 200) < 0.3);
      var extensive = prog.suggestBlend({ N: 180, P2O5: 60, K2O: 90 }, blendItems, { cropId: 'maiz', micros: false });
      assert.equal(extensive.sources.potasio, 'Cloruro de Potasio');
      assert.equal(extensive.sources.nitrogeno, 'Urea');
      assert.equal(extensive.application.percentage_sum, 100);
      var custom = prog.suggestBlend({ N: 180, P2O5: 60, K2O: 90 }, blendItems, { cropId: 'tomate', micros: false });
      assert.equal(custom.ok, false);
      assert.equal(tools.toolNeedsAuth('suggest_my_granular_blend'), true);
      assert.equal(tools.toolNeedsWrite('suggest_my_granular_blend'), false);
      assert.ok(names.indexOf('list_my_granular_fertilizers') >= 0);
      assert.ok(names.indexOf('suggest_my_granular_blend') >= 0);
      assert.ok(names.indexOf('update_my_granular_program') >= 0);
      assert.ok(names.indexOf('show_my_granular_program') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_granular_program'), true);
      assert.equal(tools.toolNeedsAuth('list_my_granular_fertilizers'), true);
      var part = await tools.callTool('get_placement_map', { section: 'granular' }, { id: 'user-test' });
      assert.match(part.map, /list_my_granular_fertilizers/);
      assert.match(part.map, /suggest_my_granular_blend/);
      assert.match(part.map, /suman 100/);
      assert.match(part.map, /Nitrato de Potasio/);
      assert.match(part.map, /Cloruro de Potasio/);
      assert.match(part.map, /Complejo 12-11-18/);
      assert.match(part.map, /alto en fósforo/);
      assert.match(part.map, /reabona solo con nitrógeno/);
      assert.match(part.map, /Banano casi siempre va lineal/);
      assert.match(part.map, /Llenado, Llenado, Prefloración/);
      assert.match(part.map, /Sugerir %/);
      assert.match(part.map, /sube el nivel de fósforo/);
      assert.match(part.map, /no tiene curva de requerimiento/);
      assert.match(part.map, /aplicado arriba no baja/);
      var split = prog.integrateSplitApplications([
        { id: 'a1', title: 'Julio · Llenado · MAP', doseKgHa: 30, materials: [{ name: 'MAP', percentage: 100, N: 11, P2O5: 52 }] },
        { id: 'a2', title: 'Julio · Llenado · Nitrato', doseKgHa: 70, materials: [{ name: 'Nitrato de Potasio', percentage: 100, N: 13, K2O: 46 }] }
      ]);
      assert.equal(split.length, 1);
      assert.equal(split[0].title, 'Julio · Llenado');
      assert.equal(split[0].doseKgHa, 100);
      assert.equal(split[0].materials.length, 2);
      assert.ok(Math.abs(split[0].materials[0].percentage - 30) < 0.05);
      assert.ok(Math.abs(split[0].results.N - (30 * 0.11 + 70 * 0.13)) < 0.05);
      assert.equal(prog.isComplex({ N: 12, P2O5: 11, K2O: 18 }), true);
      assert.equal(prog.isComplex({ N: 11, P2O5: 52, K2O: 0 }), false);
      var created = prog.readCompositionInput({ composicion: { N: 12, P2O5: 11, K2O: 18, SO4: 24 } }, null);
      assert.equal(created.ok, true);
      assert.equal(created.composition.K2O, 18);
      assert.equal(created.composition.Zn, 0);
      assert.ok(names.indexOf('upsert_my_granular_fertilizer') >= 0);
      assert.equal(tools.toolNeedsWrite('upsert_my_granular_fertilizer'), true);
      var fertSection = await tools.callTool('get_placement_map', { section: 'fertilizantes' }, { id: 'user-test' });
      assert.match(fertSection.map, /upsert_my_granular_fertilizer/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').GRANULAR_PROGRAM_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('% por TM') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Requerimiento real') >= 0);
    }
  },
  {
    name: 'Público: requerimiento de fertirriego elige cultivo, rendimiento y catálogo',
    run: async function () {
      var ferti = require('../netlify/functions/lib/public-mcp-fertirriego.js');
      var custom = { mora: { name: 'Mora', extraction: { N: 2, P2O5: 1, K2O: 3 } } };
      var chile = ferti.resolveCrop('Chile Verde', custom);
      assert.equal(chile.id, 'chile');
      assert.equal(chile.extraction.N, 6.5);
      var tomate = ferti.resolveCrop('Tomate', custom);
      assert.equal(tomate.id, 'tomate');
      assert.equal(tomate.extraction.K2O, 8);
      var mora = ferti.resolveCrop('Mora', custom);
      assert.equal(mora.id, 'mora');
      assert.equal(mora.source, 'user');
      assert.equal(mora.extraction.N, 2);
      assert.equal(ferti.resolveCrop('Maíz (solo grano)', custom), null);
      var view = ferti.buildView({
        cultivo: 'Aguacate',
        rendimientoEsperado: 20,
        fertirriego: { requirements: { cropType: 'tomate', targetYield: 80 } }
      }, 'Lote', custom);
      assert.equal(view.kind, 'fertirriego_requirement');
      assert.equal(view.crop_id, 'tomate');
      assert.equal(view.card_crop, 'Aguacate');
      assert.equal(view.card_yield, 20);
      assert.equal(view.target_yield_t_ha, 80);
      assert.equal(view.extraction_kg_t.N, 5);
      assert.equal(view.extraction_total_kg_ha.N, 400);
      assert.equal(view.soil_adjustment_kg_ha.N, 400);
      assert.equal(view.real_requirement_kg_ha.N, 533.33);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_fertirriego_requirement') >= 0);
      assert.ok(names.indexOf('show_my_fertirriego_requirement') >= 0);
      assert.ok(names.indexOf('upsert_my_fertirriego_crop') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_fertirriego_requirement'), true);
      assert.equal(tools.toolNeedsWrite('show_my_fertirriego_requirement'), false);
      assert.equal(tools.toolNeedsWrite('upsert_my_fertirriego_crop'), true);
      var part = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.match(part.map, /update_my_fertirriego_requirement/);
      assert.match(part.map, /Sin análisis de suelo/);
      assert.match(part.map, /queda igual a la extracción total/);
      var crops = await tools.callTool('get_placement_map', { section: 'cultivos' }, { id: 'user-test' });
      assert.match(crops.map, /upsert_my_fertirriego_crop/);
      var soil = await tools.callTool('get_placement_map', { section: 'suelo' }, { id: 'user-test' });
      assert.match(soil.map, /Sin análisis de suelo traído/);
      assert.match(soil.map, /No se deja esa fila en 0/);
      assert.match(soil.map, /25 % de la extracción total/);
      assert.match(soil.map, /Un 0 escrito a mano es edición del usuario/);
      assert.match(part.map, /solo esa casilla queda manual/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      assert.match(index.map, /update_my_fertirriego_requirement/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FERTIRRIEGO_REQ_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Extracción por tonelada') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Rendimiento objetivo') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Requerimiento Real') >= 0);
      assert.ok(widget.contents[0].text.indexOf('La diferencia de suelo queda en 0') >= 0);
    }
  },
  {
    name: 'Público: requerimiento de fertirriego calcula suelo, piso 25 % y eficiencia',
    run: function () {
      var ferti = require('../netlify/functions/lib/public-mcp-fertirriego.js');
      assert.equal(ferti.DEFAULT_EFFICIENCY.N, 75);
      assert.equal(ferti.DEFAULT_EFFICIENCY.P2O5, 50);
      assert.equal(ferti.FERTI_SOIL_FLOOR_PCT, 25);
      var base = ferti.buildView({
        fertirriego: { requirements: { cropType: 'aguacate', targetYield: 12 } }
      }, 'Lote', {});
      assert.equal(base.extraction_total_kg_ha.N, 108);
      assert.equal(base.soil_adjustment_kg_ha.N, 108);
      assert.equal(base.efficiency_pct.N, 75);
      assert.equal(base.real_requirement_kg_ha.N, 144);
      var edited = ferti.buildView({
        fertirriego: {
          requirements: {
            cropType: 'aguacate',
            targetYield: 12,
            extractionOverrides: { aguacate: { N: 10, P2O5: 4, K2O: 16, CaO: 8, MgO: 4, SO4: 10, Fe: 0.08, Mn: 0.07, B: 0.05, Zn: 0.175, Cu: 0.01, Mo: 0.05, SiO2: 0 } },
            adjustment: { N: 90, P2O5: 48, K2O: 192, CaO: 96, MgO: 48, SO4: 120, Fe: 0.96, Mn: 0.84, B: 0.6, Zn: 2.1, Cu: 0.12, Mo: 0.6, SiO2: 0 },
            efficiency: { N: 80, P2O5: 50, K2O: 90, CaO: 90, MgO: 90, SO4: 90, Fe: 85, Mn: 85, B: 85, Zn: 85, Cu: 85, Mo: 85, SiO2: 90 }
          }
        }
      }, 'Lote', {});
      assert.equal(edited.extraction_kg_t.N, 10);
      assert.equal(edited.extraction_total_kg_ha.N, 120);
      assert.equal(edited.soil_adjustment_kg_ha.N, 90);
      assert.equal(edited.real_requirement_kg_ha.N, 112.5);
      var soil = {
        id: 'lab-1',
        title: 'Lab marzo',
        date: '2026-03-01',
        physical: { bulkDensity: 1 },
        fertility: {
          depthCm: 20,
          reachPct: 100,
          nNo3: 20,
          ideal: { nNo3: 40 }
        }
      };
      var brought = ferti.buildView({
        soilAnalyses: [soil],
        fertirriego: { requirements: { cropType: 'aguacate', targetYield: 12, soilAnalysisId: 'lab-1' } }
      }, 'Lote', {});
      assert.equal(brought.soil_analysis, 'Lab marzo · 2026-03-01');
      assert.equal(brought.soil_considered_kg_ha.N, -4);
      assert.equal(brought.soil_adjustment_kg_ha.N, 112);
      assert.equal(brought.real_requirement_kg_ha.N, 149.33);
      soil.fertility.nNo3 = 500;
      var excess = ferti.buildView({
        soilAnalyses: [soil],
        fertirriego: { requirements: { cropType: 'aguacate', targetYield: 12, soilAnalysisId: 'lab-1' } }
      }, 'Lote', {});
      assert.equal(excess.soil_adjustment_kg_ha.N, 27);
      assert.equal(excess.soil_floor_nutrients.indexOf('N') >= 0, true);
      var floor = ferti.fertiAdjWithFloor(108, 92);
      assert.equal(floor.value, 27);
      assert.equal(floor.usedFloor, true);
      var manual = ferti.buildView({
        soilAnalyses: [soil],
        fertirriego: {
          requirements: {
            cropType: 'aguacate',
            targetYield: 12,
            soilAnalysisId: 'lab-1',
            adjustmentsAuto: false,
            soilAdjManual: ['N'],
            adjustment: { N: 0, P2O5: 48, K2O: 192, CaO: 96, MgO: 48, SO4: 120, Fe: 0.96, Mn: 0.84, B: 0.6, Zn: 2.1, Cu: 0.12, Mo: 0.6, SiO2: 0 }
          }
        }
      }, 'Lote', {});
      assert.equal(manual.soil_adjustment_kg_ha.N, 0);
      assert.equal(manual.real_requirement_kg_ha.N, 0);
      assert.equal(manual.soil_manual_nutrients.indexOf('N') >= 0, true);
      assert.equal(manual.soil_floor_nutrients.indexOf('N') >= 0, false);
      assert.equal(manual.soil_analysis_id, 'lab-1');
    }
  },
  {
    name: 'Público: distribución de fertirriego pide etapas y sugiere %',
    run: async function () {
      var curve = require('../netlify/functions/lib/public-mcp-fertirriego-curve.js');
      assert.equal(curve.readAxis('mensual'), 'mes');
      assert.equal(curve.readAxis('semana'), 'semana');
      assert.equal(curve.canonicalStage('Floracion'), 'Floración');
      var missing = curve.normalizeStages(['Vegetativo', 'Mes 2']);
      assert.equal(missing.ok, false);
      var stages = ['Brotación', 'Vegetativo', 'Floración', 'Llenado', 'Maduración'];
      assert.equal(curve.normalizeStages(stages).ok, true);
      var data = {
        fertirriego: { requirements: { cropType: 'aguacate', targetYield: 12 } }
      };
      var suggested = curve.applySuggestion(stages, data, {});
      assert.equal(suggested.ok, true);
      curve.NUTS.forEach(function (n) {
        var sum = suggested.pct[n.id].reduce(function (a, b) { return a + b; }, 0);
        assert.ok(Math.abs(sum - 100) <= 0.2, n.id + ' ' + sum);
      });
      var veg = stages.indexOf('Vegetativo');
      var mad = stages.indexOf('Maduración');
      var bro = stages.indexOf('Brotación');
      var lle = stages.indexOf('Llenado');
      assert.ok(suggested.pct.n[veg] > suggested.pct.n[mad]);
      assert.ok(suggested.pct.k[lle] > suggested.pct.k[bro]);
      data.calculators = {
        extraccionEtapa: {
          axis: 'mes',
          stages: stages,
          pct: suggested.pct
        }
      };
      var view = curve.buildCurveView(data, 'Lote', {});
      assert.equal(view.saved, true);
      assert.equal(view.axis, 'mes');
      assert.equal(view.stages[2], 'Floración');
      assert.equal(view.pct_sums.n, 100);
      var empty = curve.buildCurveView({}, 'Lote', {});
      assert.equal(empty.saved, false);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_fertirriego_distribution') >= 0);
      assert.ok(names.indexOf('show_my_fertirriego_distribution') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_fertirriego_distribution'), true);
      assert.equal(tools.toolNeedsWrite('show_my_fertirriego_distribution'), false);
      var part = await tools.callTool('get_placement_map', { section: 'curva' }, { id: 'user-test' });
      assert.match(part.map, /update_my_fertirriego_distribution/);
      assert.match(part.map, /semana 1/);
      assert.match(part.map, /Sugerir %/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      assert.match(index.map, /update_my_fertirriego_distribution/);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FERTIRRIEGO_DIST_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Distribución objetivo') >= 0);
    }
  },
  {
    name: 'Público: programa de fertirriego lee agua y lámina por etapa',
    run: async function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var data = {
        aguaAnalyses: [{ id: 'wa-1', title: 'Pozo', date: '2026-12-01', m3Riego: 90 }],
        fertirriego: {
          program: {
            waterAnalysisId: 'wa-1',
            waterContribution: { N: 12, K2O: 8 },
            chartWaterByStageM3ha: [40, 50]
          }
        },
        calculators: {
          extraccionEtapa: {
            stages: ['Floración', 'Llenado'],
            waterDepthByStageM3ha: [0, 0]
          }
        }
      };
      var early = read.fertigationDeep(data);
      assert.equal(early.has_program, false);
      assert.equal(early.water_analysis, 'Pozo · 2026-12-01');
      assert.equal(early.water_contribution.N, 12);
      assert.deepEqual(early.chart_lamina_m3ha_by_stage, [40, 50]);
      assert.equal(early.lamina_cycle_m3ha, 90);
      assert.equal(early.analysis_cycle_lamina_m3ha, 90);
      assert.equal(early.lamina_matches_analysis, true);
      data.fertirriego.program.weeks = [
        { stage: 'Floración', totals: {}, kgByCol: {} },
        { stage: 'Llenado', totals: {}, kgByCol: {} }
      ];
      data.fertirriego.program.columns = [];
      var full = read.fertigationDeep(data, 0);
      assert.equal(full.has_program, true);
      assert.equal(full.lamina_cycle_m3ha, 90);
      assert.equal(full.chart_lamina_m3ha_by_stage[1], 50);
      assert.equal(full.water_analysis_id, 'wa-1');
      var part = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.match(part.map, /Lámina de riego por etapa/);
      assert.match(part.map, /lamina_cycle_m3ha/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
    }
  },
  {
    name: 'Público: programa de fertirriego trae la base granular',
    run: async function () {
      var prog = require('../netlify/functions/lib/public-mcp-fertirriego-program.js');
      var contribution = prog.aggregateGranularProgramContribution({
        applications: [
          { results: { N: 40, P2O5: 20, K2O: 30, S: 4, SO4: 0 } },
          { doseKgHa: 100, composition: { N: 10, P2O5: 5, K2O: 8 } }
        ]
      });
      assert.equal(contribution.N, 50);
      assert.equal(contribution.P2O5, 25);
      assert.equal(contribution.K2O, 38);
      assert.equal(contribution.SO4, 12);
      var fromMaterials = prog.aggregateGranularProgramContribution({
        applications: [{
          doseKgHa: 200,
          materials: [{ name: 'Urea', percentage: 100, N: 46, P2O5: 0, K2O: 0 }],
          composition: { N: 0, P2O5: 0, K2O: 0 },
          results: { N: 0, P2O5: 0, K2O: 0 }
        }]
      });
      assert.equal(fromMaterials.N, 92);
      assert.equal(fromMaterials.P2O5, 0);
      var data = {
        fertirriego: { requirements: { cropType: 'aguacate', targetYield: 12 } },
        granular: {
          program: {
            cropSnapshot: { cropLabel: 'Aguacate' },
            applications: [{ results: { N: 40, P2O5: 20, K2O: 30 } }]
          }
        }
      };
      var before = prog.buildProgramView(data, 'Lote', {});
      assert.equal(before.granular_program_available, true);
      assert.equal(before.granular_program_linked, false);
      assert.equal(before.granular_program_kg_ha.N, 40);
      assert.equal(before.granular_crop, 'Aguacate');
      var fromRequirement = prog.buildProgramView({
        granular: {
          requirements: { cropType: 'aguacate', targetYield: 20 },
          program: {
            applications: [{
              doseKgHa: 200,
              materials: [{ name: 'Urea', percentage: 100, N: 46 }],
              results: { N: 0, P2O5: 0, K2O: 0 }
            }]
          }
        }
      }, 'Hass', {});
      assert.equal(fromRequirement.granular_crop, 'Aguacate');
      assert.equal(fromRequirement.granular_program_kg_ha.N, 92);
      data.fertirriego.program = {
        granularProgramLinked: true,
        baseContribution: before.granular_program_kg_ha
      };
      var after = prog.buildProgramView(data, 'Lote', {});
      assert.equal(after.granular_program_linked, true);
      assert.equal(after.base_contribution_kg_ha.K2O, 30);
      assert.ok(after.base_share_of_requirement_pct.N > 0);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_fertirriego_program') >= 0);
      assert.ok(names.indexOf('show_my_fertirriego_program') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_fertirriego_program'), true);
      assert.equal(tools.toolNeedsWrite('show_my_fertirriego_program'), false);
      var part = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.match(part.map, /update_my_fertirriego_program/);
      assert.match(part.map, /No se copian las aplicaciones granulares/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000);
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FERTIRRIEGO_PROGRAM_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Programa de Nutrición') >= 0);
    }
  },
  {
    name: 'Público: catálogo soluble y propuesta automática de fertirriego',
    run: async function () {
      var catalog = require('../netlify/functions/lib/public-mcp-fertirriego-catalog.js');
      var prog = require('../netlify/functions/lib/public-mcp-fertirriego-program.js');
      var merged = catalog.mergeCatalog(
        { items: [{ id: 'custom_1', name: 'Mezcla finca', N_NO3: 10, K2O: 20, priceUsdPerTonne: 500 }], priceOverrides: { map: 800 } },
        { items: [{ id: 'hydro_1', name: 'Soluble hidro', N_NO3: 12, P: 10, K: 8, priceUsdPerTonne: 640 }], priceOverrides: {} },
        []
      );
      var map = merged.items.find(function (row) { return row.id === 'map'; });
      var custom = merged.items.find(function (row) { return row.id === 'custom_1'; });
      var hydro = merged.items.find(function (row) { return row.id === 'hydro_1'; });
      assert.ok(map);
      assert.equal(map.price_usd_t, 800);
      assert.equal(custom.name, 'Mezcla finca');
      assert.ok(hydro);
      assert.equal(hydro.composition_pct.P2O5, 22.91);
      assert.equal(hydro.price_usd_t, 640);
      var sulf = catalog.materialsForGenerator(merged.items, { items: [] }, { items: [] }).find(function (row) {
        return row.id === 'sulfonit_33_00_00_2s';
      });
      assert.equal(sulf.S, 2);
      assert.equal(sulf.SO4 == null || sulf.SO4 === 0, true);
      assert.equal(catalog.resolveMaterial('nitrato de calcio', merged.items).id, 'nitrato_calcio_granular');
      var pct = {};
      ['n', 'p', 'k', 'ca', 'mg', 's', 'fe', 'mn', 'b', 'zn', 'cu', 'mo', 'si'].forEach(function (id) {
        pct[id] = [40, 60];
      });
      var data = {
        fertirriego: {
          requirements: { cropType: 'aguacate', targetYield: 12 },
          program: {
            granularProgramLinked: true,
            baseContribution: { N: 10, P2O5: 4, K2O: 8 }
          }
        },
        calculators: {
          extraccionEtapa: {
            axis: 'mes',
            stages: ['Floración', 'Llenado'],
            pct: pct
          }
        }
      };
      var built = prog.buildAutomaticProgram(data, {}, merged.items, { items: [] }, []);
      assert.equal(built.ok, true, built.error);
      assert.ok(built.columns.some(function (col) { return col.materialId === 'nitrato_calcio_granular'; }));
      assert.equal(built.weeks.length, 2);
      assert.ok(built.weeks[0].kgByCol[built.columns[0].id] >= 0);
      var generator = require('../assets/np-fertigation-program-generator.js');
      var fertiReq = require('../netlify/functions/lib/public-mcp-fertirriego.js');
      var real = fertiReq.buildView(data, '', {}).real_requirement_kg_ha;
      var keys = { n: 'N', p: 'P2O5', k: 'K2O', ca: 'CaO', mg: 'MgO', s: 'SO4', fe: 'Fe', mn: 'Mn', b: 'B', zn: 'Zn', cu: 'Cu', mo: 'Mo', si: 'SiO2' };
      var targets = data.calculators.extraccionEtapa.stages.map(function (_, index) {
        var out = {};
        Object.keys(keys).forEach(function (id) {
          var pending = Math.max(0, (Number(real[keys[id]]) || 0) - (Number(data.fertirriego.program.baseContribution[keys[id]]) || 0));
          out[keys[id]] = pending * ((Number(pct[id][index]) || 0) / 100);
        });
        return out;
      });
      var screen = generator.generate({
        axis: 'mes',
        stages: data.calculators.extraccionEtapa.stages,
        targetsByStage: targets,
        waterContribution: {},
        baseContribution: {},
        waterDepths: [0, 0],
        materials: require('../netlify/functions/lib/nutrition-catalogs.js').builtin.fertirriego_solubles,
        acid: null,
        preferredMaterials: []
      });
      assert.deepEqual(built.columns.map(function (col) { return col.materialId; }), screen.materialIds);
      built.weeks.forEach(function (week, index) {
        var screenDose = {};
        (screen.stages[index].rows || []).forEach(function (row) {
          screenDose[row.materialId] = row.doseAmount != null ? row.doseAmount : row.doseKgHa;
        });
        built.columns.forEach(function (col) {
          assert.ok(Math.abs((Number(week.kgByCol[col.id]) || 0) - (Number(screenDose[col.materialId]) || 0)) < 0.02);
        });
      });
      var preferred = prog.buildAutomaticProgram(data, {}, merged.items, { items: [{ id: 'custom_1', name: 'Mezcla finca', N_NO3: 10, K2O: 20 }] }, ['Mezcla finca']);
      assert.equal(preferred.ok, true, preferred.error);
      assert.ok(preferred.preferred.indexOf('custom_1') >= 0);
      var missing = prog.buildAutomaticProgram(data, {}, merged.items, { items: [] }, ['Producto inventado']);
      assert.equal(missing.ok, false);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('list_my_fertirriego_fertilizers') >= 0);
      assert.ok(names.indexOf('upsert_my_fertirriego_fertilizer') >= 0);
      assert.equal(tools.toolNeedsWrite('list_my_fertirriego_fertilizers'), false);
      assert.equal(tools.toolNeedsWrite('upsert_my_fertirriego_fertilizer'), true);
      var part = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.match(part.map, /propuesta_automatica/);
      assert.match(part.map, /list_my_fertirriego_fertilizers/);
      var fert = await tools.callTool('get_placement_map', { section: 'fertilizantes' }, { id: 'user-test' });
      assert.match(fert.map, /upsert_my_fertirriego_fertilizer/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
    }
  },
  {
    name: 'Público: programa de fertirriego se edita a mano',
    run: async function () {
      var catalog = require('../netlify/functions/lib/public-mcp-fertirriego-catalog.js');
      var prog = require('../netlify/functions/lib/public-mcp-fertirriego-program.js');
      var merged = catalog.mergeCatalog({ items: [], priceOverrides: {} }, { items: [], priceOverrides: {} }, []);
      var pct = {};
      ['n', 'p', 'k', 'ca', 'mg', 's', 'fe', 'mn', 'b', 'zn', 'cu', 'mo', 'si'].forEach(function (id) {
        pct[id] = [40, 60];
      });
      var data = {
        fertirriego: {
          requirements: { cropType: 'aguacate', targetYield: 12 },
          program: {
            timeUnit: 'mes',
            columns: [{ id: 'col_mkp', materialId: 'mkp', name: 'MKP' }],
            weeks: [
              { id: 'w1', label: 'Mes 1', stage: 'Floración', kgByCol: { col_mkp: 20 }, totals: {} },
              { id: 'w2', label: 'Mes 2', stage: 'Llenado', kgByCol: { col_mkp: 30 }, totals: {} }
            ]
          }
        },
        calculators: { extraccionEtapa: { axis: 'mes', stages: ['Floración', 'Llenado'], pct: pct } }
      };
      var edited = prog.applyManualProgramEdit(data, merged.items, { items: [] }, { items: [] }, {
        cambiar_fertilizante: 'MKP',
        fertilizante_nuevo: 'MAP',
        etapas: ['Amarre', 'Llenado'],
        dosis: [{ periodo: 2, fertilizante: 'MAP', cantidad: 18 }]
      });
      assert.equal(edited.ok, true, edited.error);
      assert.equal(edited.program.columns[0].materialId, 'map');
      assert.equal(edited.program.weeks[0].stage, 'Amarre');
      assert.equal(edited.program.weeks[1].kgByCol.col_mkp, 18);
      assert.equal(edited.program.weeks[0].kgByCol.col_mkp, 20);
      var added = prog.applyManualProgramEdit(
        { fertirriego: { program: edited.program }, calculators: data.calculators },
        merged.items,
        { items: [] },
        { items: [] },
        { agregar_fertilizante: 'NKS', periodo: 'semana' }
      );
      assert.equal(added.ok, true, added.error);
      assert.equal(added.program.timeUnit, 'semana');
      assert.equal(added.program.weeks[0].label, 'Semana 1');
      assert.equal(added.program.columns.length, 2);
      assert.equal(added.curve.axis, 'semana');
      var removed = prog.applyManualProgramEdit(
        { fertirriego: { program: added.program }, calculators: { extraccionEtapa: added.curve } },
        merged.items,
        { items: [] },
        { items: [] },
        { quitar_fertilizante: 'MAP' }
      );
      assert.equal(removed.ok, true, removed.error);
      assert.equal(removed.program.columns.length, 1);
      assert.equal(removed.program.columns[0].materialId, 'nks');
      var badAxis = prog.applyManualProgramEdit(data, merged.items, { items: [] }, { items: [] }, {
        etapas: ['Floración']
      });
      assert.equal(badAxis.ok, false);
      var acidData = {
        aguaAnalyses: [{ id: 'w1', acidId: 'acido_sulfurico_98', anions: { hco3_meq: 4 } }],
        fertirriego: {
          program: {
            timeUnit: 'mes',
            waterAnalysisId: 'w1',
            chartWaterByStageM3ha: [100, 100],
            columns: [{ id: 'col_acid', materialId: 'acido_sulfurico_98', name: 'Ácido Sulfúrico 98%' }],
            weeks: [
              { id: 'w1', label: 'Mes 1', stage: 'Floración', kgByCol: { col_acid: 1.14 }, totals: {} },
              { id: 'w2', label: 'Mes 2', stage: 'Llenado', kgByCol: { col_acid: 1.14 }, totals: {} }
            ]
          }
        },
        calculators: { extraccionEtapa: { axis: 'mes', stages: ['Floración', 'Llenado'], waterDepthByStageM3ha: [100, 100] } }
      };
      var changeAcid = prog.applyManualProgramEdit(acidData, merged.items, { items: [] }, { items: [] }, {
        cambiar_fertilizante: 'Ácido Sulfúrico 98%',
        fertilizante_nuevo: 'Ácido Fosfórico 75%'
      });
      assert.equal(changeAcid.ok, false);
      assert.match(changeAcid.error, /Análisis de Agua/);
      var dropAcid = prog.applyManualProgramEdit(acidData, merged.items, { items: [] }, { items: [] }, {
        quitar_fertilizante: 'Ácido Sulfúrico 98%'
      });
      assert.equal(dropAcid.ok, false);
      var part = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.match(part.map, /cambiar_fertilizante/);
      assert.match(part.map, /quitar_fertilizante/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
    }
  },
  {
    name: 'Público: dinámica de fertirriego muestra la etapa y su lámina',
    run: async function () {
      var dyn = require('../netlify/functions/lib/public-mcp-fertirriego-dynamics.js');
      var materials = [
        { id: 'mkp', name: 'MKP', unit: 'kg', P2O5: 52, K2O: 34 },
        { id: 'nitrato_calcio', name: 'Nitrato de calcio', unit: 'kg', N_NO3: 15.5, CaO: 26 }
      ];
      var data = {
        fertirriego: {
          program: {
            timeUnit: 'mes',
            granularProgramLinked: true,
            baseContribution: { N: 20, P2O5: 10, K2O: 10 },
            waterContribution: { N: 4, CaO: 8 },
            chartWaterByStageM3ha: [100, 200, 0],
            columns: [
              { id: 'col_mkp', materialId: 'mkp', name: 'MKP' },
              { id: 'col_ca', materialId: 'nitrato_calcio', name: 'Nitrato de calcio' }
            ],
            weeks: [
              { label: 'Mes 1', stage: 'Prefloración', kgByCol: { col_mkp: 10, col_ca: 20 } },
              { label: 'Mes 2', stage: 'Floración', kgByCol: { col_mkp: 10, col_ca: 20 } },
              { label: 'Mes 3', stage: 'Floración', kgByCol: { col_mkp: 10, col_ca: 20 } }
            ]
          }
        }
      };
      var built = dyn.buildDynamicsView(data, 'Lote', materials, { periodo: 2 });
      assert.equal(built.ok, true, built.error);
      var view = built.view;
      assert.equal(view.selected_index, 1);
      assert.equal(view.selected.lamina_m3ha, 200);
      assert.equal(view.chart.macros.P2O5[0], 5.2);
      assert.equal(view.granular_linked, true);
      var nShare = view.source_share.find(function (row) { return row.id === 'N'; });
      assert.ok(nShare.granular_kg_ha === 20);
      assert.ok(nShare.fertirriego_kg_ha > 0);
      var fert = view.selected.fertilizer;
      assert.equal(fert.lamina_ok, true);
      var pRow = fert.rows.find(function (row) { return row.id === 'P'; });
      var pKg = (10 * 0.52) / 2.291;
      assert.ok(Math.abs(pRow.ppm - (pKg * 1000) / 200) < 0.15);
      var withWater = view.selected.fertilizer_and_water;
      var pct = withWater.pct.N_NO3 + withWater.pct.P + withWater.pct.SO4;
      assert.ok(Math.abs(pct - 100) < 0.3);
      var dry = dyn.buildDynamicsView(data, 'Lote', materials, { periodo: 3 });
      assert.equal(dry.view.selected.fertilizer.lamina_ok, false);
      var repeated = dyn.buildDynamicsView(data, 'Lote', materials, { etapa: 'Floración' });
      assert.equal(repeated.ok, false);
      assert.match(repeated.error, /periodo/);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('show_my_fertirriego_dynamics') >= 0);
      assert.equal(tools.toolNeedsWrite('show_my_fertirriego_dynamics'), false);
      var part = await tools.callTool('get_placement_map', { section: 'fertirriego' }, { id: 'user-test' });
      assert.match(part.map, /show_my_fertirriego_dynamics/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').FERTIRRIEGO_DYNAMICS_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Dinámica nutricional') >= 0);
    }
  },
  {
    name: 'Público: programa del ciclo arma etapas, Steiner y catálogo',
    run: async function () {
      var cycle = require('../netlify/functions/lib/public-mcp-hydro-cycle.js');
      var catalog = require('../assets/hydro-solution-catalog.js');
      var data = { hidroponia: { stages: [{ id: 'design', name: 'Diseño', meq: { K: 1 } }] } };
      var built = cycle.applyCycleEdit(data, {
        etapas: [
          { nombre: 'Vegetativo', meq: { N_NO3: 12, P: 1, S: 7, K: 7, Ca: 9, Mg: 4 }, micros: { Fe: 1.33, B: 0.05 } },
          { nombre: 'Floración', meq: { N_NO3: 14, N_NH4: 1, K: 6, Ca: 8, Mg: 4, P: 1, S: 4 } }
        ]
      }, catalog.builtIn, []);
      assert.equal(built.ok, true, built.error);
      assert.equal(built.cycle.stages.length, 2);
      assert.equal(built.cycle.stages[0].name, 'Vegetativo');
      assert.equal(built.cycle.stages[0].meq.K, 7);
      assert.ok(Number(built.cycle.stages[0].ce) > 0);
      data.hidroponia.cycleProgram = built.cycle;
      var added = cycle.applyCycleEdit(data, { agregar_etapa: 'Amarre', meq: { K: 8 } }, catalog.builtIn, []);
      assert.equal(added.cycle.stages.length, 3);
      data.hidroponia.cycleProgram = added.cycle;
      var loadedSol = cycle.applyCycleEdit(data, { etapa: 'Floración', solucion: 'Steiner' }, catalog.builtIn, []);
      assert.equal(loadedSol.ok, true, loadedSol.error);
      assert.equal(loadedSol.cycle.stages[1].name, 'Floración');
      assert.equal(loadedSol.cycle.stages[1].meq.N_NO3, 12);
      assert.equal(loadedSol.cycle.stages[1].solutionId, 'steiner-100');
      data.hidroponia.cycleProgram = loadedSol.cycle;
      var removed = cycle.applyCycleEdit(data, { quitar_etapa: 3 }, catalog.builtIn, []);
      assert.equal(removed.cycle.stages.length, 2);
      data.hidroponia.cycleProgram = removed.cycle;
      assert.equal(data.hidroponia.stages[0].id, 'design');
      var view = cycle.buildCycleView(data, 'Invernadero', { etapa: 2 });
      assert.equal(view.ok, true, view.error);
      assert.equal(view.view.selected.name, 'Floración');
      assert.ok(view.view.chart.meq.K.length === 2);
      assert.ok(Math.abs(view.view.selected.ternary.K + view.view.selected.ternary.Ca + view.view.selected.ternary.Mg - 100) < 0.2);
      var programs = [{
        id: 'cycleprog_1',
        name: 'Tomate ciclo',
        stages: removed.cycle.stages
      }];
      var edited = cycle.applyCatalogEdit(programs, { programa: 'Tomate ciclo', etapa: 1, meq: { K: 6.5 } });
      assert.equal(edited.ok, true, edited.error);
      assert.equal(edited.program.stages[0].meq.K, 6.5);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_hydro_cycle_program') >= 0);
      assert.ok(names.indexOf('list_my_hydro_solutions') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_hydro_cycle_program'), true);
      assert.equal(tools.toolNeedsWrite('list_my_hydro_solutions'), false);
      var part = await tools.callTool('get_placement_map', { section: 'hidro' }, { id: 'user-test' });
      assert.match(part.map, /upsert_my_hydro_cycle_catalog/);
      assert.match(part.map, /list_my_hydro_solutions/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').HYDRO_CYCLE_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Programa del ciclo') >= 0);
      assert.ok(widget.contents[0].text.indexOf('20–80') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Mg²⁺ / SO₄²⁻') >= 0);
      assert.ok(view.view.stages[1].phenology && view.view.stages[1].phenology.label);
    }
  },
  {
    name: 'Público: solución nutritiva elige catálogo, ternario, ppm y perfil',
    run: async function () {
      var cycle = require('../netlify/functions/lib/public-mcp-hydro-cycle.js');
      var catalog = require('../assets/hydro-solution-catalog.js');
      var recipes = catalog.builtIn.concat(cycle.cycleRecipes([{
        id: 'cycleprog_1',
        name: 'Tomate ciclo',
        stages: [{ id: 'st1', name: 'Floración', meq: { N_NO3: 10, K: 8, Ca: 8, Mg: 3.5, P: 1.2, S: 6 }, ppm: { Fe: 1.2 } }]
      }]));
      var chosen = cycle.applyDesignEdit({}, { solucion: 'Steiner' }, recipes);
      assert.equal(chosen.ok, true, chosen.error);
      assert.equal(chosen.stage.name, 'Steiner 100%');
      assert.equal(chosen.stage.meq.N_NO3, 12);
      assert.equal(chosen.stage.ppm.K, 273.7);
      var data = { hidroponia: { stages: [chosen.stage], activeStageId: chosen.stage.id, cycleProgram: { stages: [{ id: 'keep', name: 'Ciclo' }] } } };
      var edited = cycle.applyDesignEdit(data, { meq: { K: 8 } }, recipes);
      assert.equal(edited.ok, true, edited.error);
      assert.equal(edited.stage.meq.K, 8);
      assert.equal(edited.stage.solutionId, 'steiner-100');
      data.hidroponia.stages = [edited.stage];
      var view = cycle.buildDesignView(data, 'Invernadero');
      assert.equal(view.ok, true, view.error);
      assert.equal(view.view.kind, 'hydro_solution');
      assert.ok(Math.abs(view.view.ternary.K + view.view.ternary.Ca + view.view.ternary.Mg - 100) < 0.2);
      assert.equal(view.view.ppm.N_NO3, 168);
      assert.ok(view.view.phenology && view.view.phenology.why);
      var fromCycle = cycle.applyDesignEdit(data, { solucion: 'Tomate ciclo · Floración' }, recipes);
      assert.equal(fromCycle.ok, true, fromCycle.error);
      assert.equal(fromCycle.stage.meq.K, 8);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_hydro_solution') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_hydro_solution'), true);
      assert.equal(tools.toolNeedsWrite('show_my_hydro_solution'), false);
      var part = await tools.callTool('get_placement_map', { section: 'hidro' }, { id: 'user-test' });
      assert.match(part.map, /show_my_hydro_solution/);
      assert.match(part.map, /Perfil fenológico estimado/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').HYDRO_SOLUTION_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Perfil fenológico estimado') >= 0);
      assert.ok(widget.contents[0].text.indexOf('20–80') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Mg²⁺ / SO₄²⁻') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Ca²⁺ / H₂PO₄⁻') >= 0);
    }
  },
  {
    name: 'Público: cálculo de fertilizantes de hidro trae agua y arma la propuesta',
    run: async function () {
      var fert = require('../netlify/functions/lib/public-mcp-hydro-fertilizer.js');
      var catalog = require('../netlify/functions/lib/public-mcp-fertirriego-catalog.js');
      var catalogs = require('../netlify/functions/lib/nutrition-catalogs.js');
      var materials = (catalogs.builtin.fertirriego_solubles || []).map(function (row) {
        var p = (Number(row.P2O5) || 0) / 2.291;
        var k = (Number(row.K2O) || 0) / 1.204;
        var ca = (Number(row.CaO) || 0) / 1.399;
        var mg = (Number(row.MgO) || 0) / 1.658;
        var s = Number(row.S) || ((Number(row.SO4) || 0) / 3);
        return {
          id: row.id, name: row.name, unit: row.unit || 'kg', density: row.density || null,
          N_NO3: Number(row.N_NO3) || 0, N_NH4: Number(row.N_NH4) || 0,
          P: p, K: k, Ca: ca, Mg: mg, S: s,
          Fe: Number(row.Fe) || 0, Mn: Number(row.Mn) || 0, B: Number(row.B) || 0,
          Zn: Number(row.Zn) || 0, Cu: Number(row.Cu) || 0, Mo: Number(row.Mo) || 0, Cl: Number(row.Cl) || 0
        };
      });
      var data = {
        hidroponia: {
          stages: [{ id: 's1', name: 'Steiner 100%', meq: { N_NO3: 12, N_NH4: 0, P: 1, S: 7, K: 7, Ca: 9, Mg: 4 }, ppm: { Fe: 1.33, Mn: 0.62, Zn: 0.11, B: 0.05, Cu: 0.02, Mo: 0.04, Cl: 0 } }],
          activeStageId: 's1',
          water: {},
          fertilizers: [],
          volumeWaterM3: 100
        },
        aguaAnalyses: [{
          id: 'agua1',
          title: 'Pozo',
          date: '2026-12-01',
          cations: { k_ppm: 10, ca_ppm: 40, mg_ppm: 12 },
          anions: { no3_ppm: 5, po4_ppm: 0, so4_ppm: 20, cl_ppm: 15, hco3_meq: 3, co3_meq: 0 },
          micros: { fe: 0, mn: 0, b: 0, zn: 0, cu: 0 },
          acidResidualMeq: 1,
          acidId: 'acido_nitrico_55',
          m3Riego: 100
        }]
      };
      var brought = fert.applyCalcEdit(data, { traer_analisis: 'Pozo' }, materials);
      assert.equal(brought.ok, true, brought.error);
      assert.equal(brought.hydro.water.Ca, 40);
      data.hidroponia = Object.assign({}, data.hidroponia, brought.hydro);
      var view = fert.buildCalcView(data, 'Invernadero', materials);
      assert.equal(view.ok, true, view.error);
      assert.equal(view.view.objective_ppm.Ca, 180.36);
      assert.equal(view.view.requirement_ppm.Ca, 140.36);
      var proposed = fert.applyCalcEdit(data, { propuesta_automatica: true }, materials);
      assert.equal(proposed.ok, true, proposed.error);
      assert.equal(proposed.hydro.fertilizers[0].materialId, 'acido_nitrico_55');
      assert.equal(proposed.hydro.fertilizers[1].materialId, 'nitrato_calcio_granular');
      var orderIds = proposed.hydro.fertilizers.map(function (row) { return row.materialId; });
      var mgAt = orderIds.indexOf('nitrato_magnesio') >= 0 ? orderIds.indexOf('nitrato_magnesio') : orderIds.indexOf('sulfato_magnesio');
      var macroAt = orderIds.indexOf('map') >= 0 ? orderIds.indexOf('map') : orderIds.indexOf('mkp');
      var microAt = orderIds.indexOf('fe_eddha');
      assert.ok(mgAt > 1, orderIds.join(','));
      assert.ok(macroAt > mgAt, orderIds.join(','));
      assert.ok(microAt > macroAt, orderIds.join(','));
      assert.ok(orderIds.indexOf('acido_borico') > microAt, orderIds.join(','));
      assert.ok(proposed.hydro.fertilizers.some(function (row) { return row.materialId === 'nitrato_calcio_granular' && row.tank === 'A'; }));
      assert.equal(proposed.hydro.fertilizers.filter(function (row) { return row.materialId === 'nitrato_calcio_granular'; }).length, 1);
      assert.ok(!proposed.hydro.fertilizers.some(function (row) { return row.materialId === 'sulfonit_33_00_00_2s'; }));
      var nitrateData = {
        hidroponia: {
          stages: [{ id: 's1', name: 'N alto', meq: { N_NO3: 18, N_NH4: 2, P: 1, S: 4, K: 6, Ca: 4, Mg: 2 }, ppm: { Fe: 1, Mn: 0.5, Zn: 0.1, B: 0.3, Cu: 0.05, Mo: 0.05, Cl: 0 } }],
          activeStageId: 's1',
          water: {},
          fertilizers: [],
          volumeWaterM3: 100
        }
      };
      var nitrateProposed = fert.applyCalcEdit(nitrateData, { propuesta_automatica: true }, materials);
      assert.equal(nitrateProposed.ok, true, nitrateProposed.error);
      assert.equal(nitrateProposed.hydro.fertilizers.filter(function (row) { return row.materialId === 'nitrato_calcio_granular'; }).length, 1);
      var ammoniumNitrate = nitrateProposed.hydro.fertilizers.find(function (row) { return row.materialId === 'sulfonit_33_00_00_2s'; });
      assert.ok(ammoniumNitrate && ammoniumNitrate.tank === 'B');
      nitrateData.hidroponia = Object.assign({}, nitrateData.hidroponia, nitrateProposed.hydro);
      var nitrateView = fert.buildCalcView(nitrateData, 'Invernadero', materials);
      assert.ok(nitrateView.view.totals_ppm.N_NH4 <= nitrateView.view.objective_ppm.N_NH4 + 0.02);
      assert.ok(nitrateView.view.remaining_ppm.N_NO3 > 0.05);
      data.hidroponia = Object.assign({}, data.hidroponia, proposed.hydro);
      var sized = fert.applyCalcEdit(data, { tanque_l: 400 }, materials);
      assert.equal(sized.ok, true, sized.error);
      data.hidroponia = Object.assign({}, data.hidroponia, sized.hydro);
      var injected = fert.applyCalcEdit(data, { inyeccion_l_m3: 10 }, materials);
      assert.equal(injected.ok, true, injected.error);
      data.hidroponia = Object.assign({}, data.hidroponia, injected.hydro);
      var tankView = fert.buildCalcView(data, 'Invernadero', materials);
      assert.equal(tankView.view.concentrate_l, 1000);
      assert.equal(tankView.view.tank_fills, 3);
      assert.ok(tankView.view.totals_meq.Ca > 0);
      assert.equal(tankView.view.final_ppm.Ca, tankView.view.water_ppm.Ca + tankView.view.totals_ppm.Ca);
      assert.equal(tankView.view.difference_ppm.Ca, tankView.view.final_ppm.Ca - tankView.view.objective_ppm.Ca);
      assert.ok(tankView.view.relations_meq.final_solution.n_no3_pct > 0);
      assert.ok(tankView.view.tanks.some(function (tank) { return tank.tank === 'A' && tank.items.length; }));
      assert.ok(tankView.view.tanks.some(function (tank) { return tank.tank === 'C' && tank.total_l > 0; }));
      var acidLiters = tankView.view.fertilizers[0].product;
      var caRow = tankView.view.fertilizers.findIndex(function (row) { return row.materialId === 'nitrato_calcio_granular'; }) + 1;
      var moved = fert.applyCalcEdit(data, { fila: String(caRow), tanque: 'B' }, materials);
      assert.equal(moved.ok, true, moved.error);
      assert.equal(moved.hydro.fertilizers[caRow - 1].tank, 'B');
      data.hidroponia = Object.assign({}, data.hidroponia, moved.hydro);
      var cell = fert.applyCalcEdit(data, { fila: String(caRow), elemento: 'Ca', ppm: 120 }, materials);
      assert.equal(cell.ok, true, cell.error);
      assert.equal(cell.hydro.fertilizers[caRow - 1].targetPpm, 120);
      data.hidroponia = Object.assign({}, data.hidroponia, cell.hydro);
      var acidEdit = fert.applyCalcEdit(data, { fila: '1', litros: 12 }, materials);
      assert.equal(acidEdit.ok, true, acidEdit.error);
      assert.equal(acidEdit.hydro.fertilizers[0].productTotalL, 12);
      data.hidroponia = Object.assign({}, data.hidroponia, proposed.hydro);
      var bigger = fert.applyCalcEdit(data, { volumen_m3: 200 }, materials);
      assert.equal(bigger.ok, true, bigger.error);
      assert.ok(Math.abs(bigger.hydro.fertilizers[0].productTotalL - acidLiters * 2) < 0.05);
      var names = tools.toolsList().map(function (t) { return t.name; });
      assert.ok(names.indexOf('update_my_hydro_fertilizer_calc') >= 0);
      assert.equal(tools.toolNeedsWrite('update_my_hydro_fertilizer_calc'), true);
      assert.equal(tools.toolNeedsWrite('show_my_hydro_fertilizer_calc'), false);
      var part = await tools.callTool('get_placement_map', { section: 'hidro' }, { id: 'user-test' });
      assert.match(part.map, /propuesta_automatica/);
      assert.match(part.map, /Nitrato de calcio, tanque A/);
      assert.match(part.map, /Nitrato de amonio, tanque B/);
      assert.match(part.map, /Mg²⁺ \/ SO₄²⁻/);
      var index = await tools.callTool('get_placement_map', {}, { id: 'user-test' });
      assert.ok(index.map.length < 12000, String(index.map.length));
      var uri = require('../netlify/functions/lib/public-mcp-ui.js').HYDRO_FERTILIZER_VIEW_URI;
      var widget = tools.resourceRead(uri);
      assert.ok(widget && widget.contents[0].text.indexOf('Requerimiento') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Volumen del tanque') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Tanque') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Diferencia contra el objetivo') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Solución final') >= 0);
      assert.ok(widget.contents[0].text.indexOf('Extracto de pasta') >= 0);
      data.extractoPastaAnalyses = [{
        id: 'pasta1',
        title: 'Rizosfera',
        cations: { k_ppm: 300, ca_ppm: 220, mg_ppm: 40 },
        anions: { no3_ppm: 200, po4_ppm: 20, so4_ppm: 80, cl_ppm: 10 },
        micros: { n_nh4: 0, fe: 1, mn: 0.4, b: 0.02, zn: 0.05, cu: 0.01, mo: 0.02 }
      }];
      data.hidroponia = Object.assign({}, data.hidroponia, proposed.hydro);
      var broughtPaste = fert.applyCalcEdit(data, { traer_pasta: 'Rizosfera' }, materials);
      assert.equal(broughtPaste.ok, true, broughtPaste.error);
      assert.equal(broughtPaste.hydro.pastePpm.Ca, 220);
      data.hidroponia = Object.assign({}, data.hidroponia, broughtPaste.hydro);
      var fraction = fert.applyCalcEdit(data, { fraccion_exceso: 30 }, materials);
      assert.equal(fraction.ok, true, fraction.error);
      assert.equal(fraction.hydro.pasteAdjustFactor, 0.3);
      data.hidroponia = Object.assign({}, data.hidroponia, fraction.hydro);
      var pasteView = fert.buildCalcView(data, 'Invernadero', materials);
      assert.equal(pasteView.view.paste.cut_ppm.Ca, 11.89);
      assert.equal(pasteView.view.requirement_ppm.Ca, 140.36);
      var applied = fert.applyCalcEdit(data, { aplicar_pasta: true }, materials);
      assert.equal(applied.ok, true, applied.error);
      assert.equal(applied.stages[0].ppm.Ca, 168.54);
      data.hidroponia = Object.assign({}, data.hidroponia, applied.hydro, { stages: applied.stages });
      var after = fert.buildCalcView(data, 'Invernadero', materials);
      assert.equal(after.view.objective_ppm.Ca, 168.54);
      assert.equal(after.view.requirement_ppm.Ca, 128.54);
      assert.equal(after.view.paste.applied, true);
      var again = fert.applyCalcEdit(data, { aplicar_pasta: true }, materials);
      assert.equal(again.ok, false);
      var unlock = fert.applyCalcEdit(data, { permitir_pasta_otra_vez: true }, materials);
      assert.equal(unlock.ok, true, unlock.error);
      assert.equal(unlock.hydro.pasteSuggestionAppliedId, null);
      var converted = catalog.readCompositionInput({ composicion: { N_NO3: 12, P: 10, K: 20, S: 5 } }, null);
      assert.equal(converted.ok, true, converted.error);
      assert.ok(Math.abs(converted.composition.P2O5 - 22.91) < 0.02);
      assert.ok(Math.abs(converted.composition.K2O - 24.08) < 0.02);
      assert.ok(Math.abs(converted.composition.SO4 - 15) < 0.02);
    }
  },
  {
    name: 'Público: compatibilidad por nombre e id da el mismo resultado',
    run: function () {
      var x = require('../netlify/functions/lib/public-mcp-free-calc-extra.js');
      var byName = x.fertilizerCompatibility({ a: 'Nitrato de Calcio', b: 'MAP' });
      var byId = x.fertilizerCompatibility({ a: 'nitrato_calcio_granular', b: 'map' });
      var unknown = x.fertilizerCompatibility({ a: 'fertilizante inventado', b: 'map' });
      assert.equal(byName.ok, true);
      assert.equal(byName.level, 'I');
      assert.equal(byName.level, byId.level);
      assert.equal(unknown.ok, false);
    }
  },
  {
    name: 'Público: lectura general recupera porcentaje granular y nutrientes de fertirriego',
    run: function () {
      var read = require('../netlify/functions/lib/public-mcp-subscriber-read.js');
      var granular = read.granularDeep({
        granular: {
          program: {
            applications: [
              {
                doseKgHa: 10,
                materials: [{ name: 'MAP', percentage: 100, N: 11, P2O5: 52 }]
              }
            ]
          }
        }
      });
      assert.equal(granular.applications[0].materials[0].blend_pct, 100);
      assert.equal(granular.applications[0].materials[0].composition_pct.N, 11);
      var ferti = read.fertigationDeep({
        fertirriego: {
          program: {
            timeUnit: 'mes',
            columns: [{ id: 'col_0', materialId: 'map', name: 'map' }],
            weeks: [{ stage: 'Enero', kgByCol: { col_0: 21.756 } }],
            chartWaterByStageM3ha: [120]
          }
        }
      });
      assert.ok(ferti.stages[0].kg_per_ha_elemental.N_NH4 > 0);
      assert.ok(ferti.stages[0].kg_per_ha_elemental.P > 0);
      assert.ok(ferti.stages[0].fertilizers_kg_ha[0].composition_pct.P2O5 > 0);
    }
  },
  {
    name: 'Público: micros granulares no se redondean a cero',
    run: function () {
      var granular = require('../netlify/functions/lib/public-mcp-granular-program.js');
      var view = granular.buildProgramView(
        {
          granular: {
            program: {
              applications: [
                {
                  doseKgHa: 0.00842,
                  materials: [{ name: 'Sulfato de Manganeso', percentage: 100, Mn: 32, SO4: 55 }]
                }
              ]
            }
          }
        },
        'Prueba',
        [],
        {}
      );
      assert.ok(view.totals_kg_ha.Mn > 0.002);
      assert.ok(view.applications[0].contribution_kg_ha.Mn > 0.002);
    }
  },
  {
    name: 'Público: mezcla granular acepta percentage',
    run: function () {
      var tools = require('../netlify/functions/lib/public-mcp-tools.js');
      return tools.callTool('granular_mix_blend', {
        materials: [{ name: 'MAP', percentage: 100 }],
        dose_kg_ha: 100
      }, null).then(function (r) {
        assert.equal(r.ok, true);
        assert.equal(r.blend_pct.N, 11);
        assert.equal(r.blend_pct.P2O5, 52);
      });
    }
  },
  {
    name: 'Público: si hay un análisis de suelo, el requerimiento lo trae antes del programa',
    run: async function () {
      var soil = require('../netlify/functions/lib/public-mcp-soil-bring.js');
      var one = {
        soilAnalyses: [
          { id: 'sa_ejemplo', title: 'Rancho Agrícola Junio 2025', date: '2025-06-01' },
          { id: 'sa_lote', title: 'Lote Hass', date: '2026-06-01' }
        ],
        granular: { requirements: { cropType: 'aguacate', targetYield: 12 } },
        fertirriego: { requirements: { cropType: 'aguacate', targetYield: 12 } }
      };
      var granReq = { cropType: 'aguacate', targetYield: 12 };
      var brought = soil.applyAutoSoilBring(one, granReq, {}, 'granular');
      assert.equal(brought.ok, true);
      assert.equal(granReq.soilAnalysisId, 'sa_lote');
      var fertReq = { cropType: 'aguacate', targetYield: 12 };
      var fertBrought = soil.applyAutoSoilBring(one, fertReq, {}, 'fertirriego');
      assert.equal(fertBrought.ok, true);
      assert.equal(fertReq.soilAnalysisId, 'sa_lote');
      assert.deepEqual(fertReq.soilAdjManual, []);
      var skipped = soil.applyAutoSoilBring(one, { cropType: 'aguacate', targetYield: 12 }, { quitar_analisis: true }, 'granular');
      assert.equal(skipped.ok, true);
      assert.equal(skipped.req.soilAnalysisId, undefined);
      var several = {
        soilAnalyses: [
          { id: 'sa_a', title: 'Lote A', date: '2026-01-01' },
          { id: 'sa_b', title: 'Lote B', date: '2026-02-01' }
        ]
      };
      var choice = soil.applyAutoSoilBring(several, { cropType: 'aguacate', targetYield: 12 }, {}, 'fertirriego');
      assert.equal(choice.ok, false);
      assert.match(choice.error, /traer_analisis/);
      assert.match(choice.error, /Lote A/);
      assert.match(soil.programSoilBlock(one, 'granular'), /Lote Hass/);
      assert.match(soil.programSoilBlock(one, 'fertirriego'), /traer_analisis/);
      one.granular.requirements.soilAnalysisId = 'sa_lote';
      assert.equal(soil.programSoilBlock(one, 'granular'), '');
      var onlyExample = { soilAnalyses: [{ id: 'sa_ejemplo', title: 'Rancho Agrícola Junio 2025' }] };
      var exampleReq = { cropType: 'aguacate', targetYield: 12 };
      assert.equal(soil.applyAutoSoilBring(onlyExample, exampleReq, {}, 'granular').ok, true);
      assert.equal(exampleReq.soilAnalysisId, undefined);
      assert.equal(soil.programSoilBlock(onlyExample, 'fertirriego'), '');
      var tools = require('../netlify/functions/lib/public-mcp-tools.js');
      var granTool = tools.toolsList().find(function (t) { return t.name === 'update_my_granular_requirement'; });
      var fertTool = tools.toolsList().find(function (t) { return t.name === 'update_my_fertirriego_requirement'; });
      assert.match(granTool.description, /un solo análisis de suelo/);
      assert.match(fertTool.description, /un solo análisis de suelo/);
      assert.equal(tools.PUBLIC_INSTRUCTIONS.indexOf('lo traen antes del programa') >= 0, true);
      var soilMap = await tools.callTool('get_placement_map', { section: 'suelo' }, { id: 'user-test' });
      assert.match(soilMap.map, /lo traen aunque ChatGPT no haya pasado/);
      var order = await tools.callTool('get_placement_map', { section: 'orden_fertirriego' }, { id: 'user-test' });
      assert.match(order.map, /No se sigue a la curva ni al programa/);
    }
  },
  {
    name: 'Público: cada pantalla del chat saluda al anfitrión MCP Apps',
    run: function () {
      var ui = require('../netlify/functions/lib/public-mcp-ui.js');
      var list = ui.resourcesList();
      assert.ok(list.length >= 20);
      list.forEach(function (item) {
        var widget = ui.resourceRead(item.uri);
        var html = widget && widget.contents && widget.contents[0] && widget.contents[0].text;
        assert.ok(html, item.uri);
        assert.ok(html.indexOf('data-np-mcp-bridge') >= 0, item.uri);
        assert.ok(html.indexOf('ui/initialize') >= 0, item.uri);
        assert.ok(html.indexOf('ui/notifications/initialized') >= 0, item.uri);
        assert.equal(html.split('data-np-mcp-bridge').length, 2, item.uri);
      });
    }
  },
  {
    name: 'Público: el saludo MCP Apps entrega el resultado a la pantalla',
    run: function () {
      var vm = require('node:vm');
      var bridge = require('../netlify/functions/lib/mcp-apps-bridge.js');
      var posted = [];
      var listeners = [];
      var windowObj = {
        openai: null,
        parent: {
          postMessage: function (msg) { posted.push(msg); }
        },
        innerWidth: 640,
        innerHeight: 480,
        addEventListener: function (type, fn) {
          if (type === 'message') listeners.push(fn);
        },
        dispatchEvent: function (event) {
          listeners.forEach(function (fn) { fn(event); });
          return true;
        }
      };
      var documentObj = {
        documentElement: { scrollWidth: 640, scrollHeight: 420 },
        body: { scrollWidth: 640, scrollHeight: 400 },
        addEventListener: function () {}
      };
      var context = {
        window: windowObj,
        document: documentObj,
        MessageEvent: function (type, init) { this.type = type; this.data = init && init.data; },
        ResizeObserver: function (fn) { this.observe = function () {}; this.fn = fn; },
        setTimeout: setTimeout,
        Promise: Promise
      };
      context.window.window = context.window;
      vm.runInNewContext(bridge.BRIDGE_SCRIPT, context);
      assert.equal(posted[0].method, 'ui/initialize');
      assert.equal(posted[0].params.protocolVersion, '2026-01-26');
      listeners.forEach(function (fn) {
        fn({ data: { jsonrpc: '2.0', id: posted[0].id, result: { protocolVersion: '2026-01-26' } } });
      });
      return new Promise(function (resolve) { setTimeout(resolve, 20); }).then(function () {
        var initialized = posted.some(function (msg) { return msg.method === 'ui/notifications/initialized'; });
        assert.equal(initialized, true);
        listeners.forEach(function (fn) {
          fn({
            data: {
              jsonrpc: '2.0',
              method: 'ui/notifications/tool-result',
              params: {
                structuredContent: { view: { kind: 'fertirriego_requirement', project: 'Aguacate Hass' } }
              }
            }
          });
        });
        assert.equal(windowObj.openai.toolOutput.structuredContent.view.project, 'Aguacate Hass');
      });
    }
  }
];
