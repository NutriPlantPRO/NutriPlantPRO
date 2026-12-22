'use strict';

const { runAdminAction } = require('../nutriplant-admin-assistant');

const ADMIN_ACTIONS = [
  'admin_stats',
  'list_users',
  'user_summary',
  'subscription_roster',
  'search_projects',
  'project_detail',
  'project_analyses',
  'project_vpd_live',
  'project_climate',
  'my_program_project_create',
  'my_program_project_list',
  'my_program_project_get',
  'my_program_project_update',
  'placement_map',
  'plan_pro_catalog',
  'plan_pro_day',
  'plan_pro_week',
  'plan_pro_search',
  'plan_pro_item',
  'plan_pro_locations',
  'plan_pro_create',
  'plan_pro_update',
  'nutri_pro_catalog',
  'nutri_pro_search',
  'nutri_pro_ask',
  'nutri_pro_file_text',
  'nutri_pro_file_inspect',
  'nutri_pro_reindex',
  'nutri_pro_set_text',
  'nutri_pro_save',
  'nutri_pro_upload_link',
  'nutri_pro_upload_status',
  'radar_project',
  'radar_edafico_project',
  'radar_search',
  'radar_overview',
  'free_tools_catalog',
  'lab_analyses_catalog',
  'manual_tecnico_catalog',
  'nutrition_catalogs',
  'invest_pro_overview',
  'invest_pro_holdings',
  'invest_pro_lists',
  'community_search',
  'community_recent',
  'community_post',
  'community_comments',
  'community_categories',
  'community_stats',
  'farm_overview',
  'farm_list_units',
  'farm_list_activities',
  'farm_summary',
  'farm_list_harvests',
  'farm_list_sales',
  'farm_list_monitor_findings',
  'farm_list_supplies',
  'describe_api'
];

const ADMIN_INSTRUCTIONS = [
  'Eres el asistente privado y socio estratégico de Jesús Avila Mendoza (NutriPlant PRO / Plan PRO). Solo él usa este conector.',
  'UNA sola tool: nutriplantAdminQuery. Datos de plataforma (usuarios, pagos, proyectos, FieldKYA Farm, Plan/Nutri/Invest PRO, Radar satelital, Radar Edáfico SoilGrids, Community PRO, lab, clima/VPD) → llámala en el mismo turno: {"action":"NOMBRE","params":{...}}.',
  'PROHIBIDO: decir que no hay herramienta, explicar sin ejecutar, inventar cifras o fechas de cobro. 401/503 → cítalo. describe_api debe devolver version 2.21.0. Radar Edáfico: action radar_edafico_project (o radar_project → radar_edafico). Community PRO: community_*. FieldKYA Farm: farm_overview|farm_list_units|farm_list_activities|farm_summary|farm_list_harvests|farm_list_sales|farm_list_monitor_findings|farm_list_supplies (params.email o user_id; ≠ projects de nutrición). Cobrado = abonos (amount_collected), no solo status collected. Monitoreo: hallazgos + threshold_status; no promediar %; decide el agrónomo.',
  'NO es el plugin público /mcp. Aquí sí hay admin, roster, otros clientes y escritura solo en my_program_* personal y Plan PRO del admin.',
  'MAPA DE COLOCACIÓN: antes de consultar o guardar una carpeta de nutrición, action placement_map sin section. Lee la ruta completa, sin recortarla. La ruta dice qué parte pedir. Luego vuelve a llamar placement_map con params.section de esa carpeta (curva, fertirriego, granular, labs, hidro, clima, radar, bases) y lee esa parte completa. No uses las tools del plugin público. Labs, hidroponía y proyectos de clientes no se guardan con my_program_*. describe_api debe devolver version 2.21.0.'
].join(' ');

const TOOLS = [
  {
    name: 'nutriplantAdminQuery',
    description:
      'Única tool del Socio Admin. Misma API que /api/admin-assistant: action + params. Usuarios/pagos: subscription_roster. FieldKYA Farm (farm_* incl. farm_list_monitor_findings), proyectos, lab, clima, Plan/Nutri/Invest PRO, Radar, Community PRO (community_*), catálogos. Verifica describe_api → version 2.21.0. Antes de consultar o guardar una carpeta de nutrición: placement_map sin section trae la ruta; luego placement_map con params.section trae esa parte.',
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      required: ['action'],
      additionalProperties: true,
      properties: {
        action: {
          type: 'string',
          description: 'Operación interna (no es otra tool).',
          enum: ADMIN_ACTIONS
        },
        params: {
          type: 'object',
          additionalProperties: true,
          description:
            'Parámetros según action. Frecuentes: project_name|id, type, latest_only, q, email, user_id (Farm), overdue, due_soon, days_ahead, hops, symbol, list_name, mode, item_id, nutri_file_id, post_id (Community PRO), unit_id|month|status (Farm), section (placement_map: vacío = ruta; luego curva, fertirriego, granular, labs, hidro, clima, radar, bases).',
          properties: {
            project_id: { type: 'string' },
            project_name: { type: 'string' },
            type: { type: 'string', description: 'project_analyses: suelo|solucion_nutritiva|extracto_pasta|agua|foliar|fruta|all' },
            mode: { type: 'string' },
            email: { type: 'string' },
            user_id: { type: 'string', description: 'FieldKYA Farm: UUID del suscriptor' },
            unit_id: { type: 'string', description: 'FieldKYA Farm: UUID del lote' },
            month: { type: 'string', description: 'FieldKYA Farm: YYYY-MM' },
            status: { type: 'string', description: 'FieldKYA Farm activities: scheduled|completed|…' },
            q: { type: 'string' },
            symbol: { type: 'string' },
            list_name: { type: 'string' },
            item_id: { type: 'string' },
            hops: { type: 'integer' },
            nutri_file_id: { type: 'string' },
            overdue: { type: 'boolean' },
            due_soon: { type: 'boolean' },
            days_ahead: { type: 'integer' },
            latest_only: { type: 'boolean' },
            report_id: { type: 'string' },
            tool_id: { type: 'string' },
            chapter_id: { type: 'string' },
            post_id: { type: 'string', description: 'community_post / community_comments' },
            category_slug: { type: 'string', description: 'community_search / community_recent' },
            include_deleted: { type: 'boolean', description: 'community_*: incluir soft-deleted' },
            days: { type: 'integer', description: 'community_stats: ventana en días' },
            section: {
              type: 'string',
              description:
                'placement_map: vacío = ruta e índice. Luego la parte a leer: curva, fertirriego, granular, labs, hidro, clima, radar, bases, tarjeta, suelo, casillas_labs, orden_fertirriego. my_program_project_update: draft|fertirriego|granular|calculators.'
            },
            limit: { type: 'integer' },
            author_id: { type: 'string' },
            crop_tag: { type: 'string' }
          }
        }
      }
    }
  }
];

function toolsList() {
  return TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
    annotations: t.annotations
  }));
}

function flattenParams(args) {
  const src = args && typeof args === 'object' ? args : {};
  const params =
    src.params && typeof src.params === 'object' && !Array.isArray(src.params) ? Object.assign({}, src.params) : {};
  Object.keys(src).forEach((key) => {
    if (key === 'action' || key === 'params') return;
    if (src[key] != null && src[key] !== '' && params[key] == null) params[key] = src[key];
  });
  return params;
}

async function callTool(name, args) {
  if (name !== 'nutriplantAdminQuery') {
    return { ok: false, error: 'Tool desconocida: ' + name + '. Solo existe nutriplantAdminQuery.' };
  }
  const action = String((args && args.action) || '').trim();
  if (!action) {
    return { ok: false, error: 'Falta action. Ejemplo: {"action":"describe_api","params":{}}' };
  }
  return runAdminAction(action, flattenParams(args));
}

module.exports = {
  ADMIN_ACTIONS,
  ADMIN_INSTRUCTIONS,
  toolsList,
  callTool
};
