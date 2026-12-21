'use strict';

/**
 * MCP Apps UI — mapa de ubicación (punto / polígono) para ChatGPT.
 * Aditivo: no modifica set_my_project_location; el widget puede llamarlo después.
 */

const fs = require('fs');
const path = require('path');

const FIELD_LOCATION_MAP_URI = 'ui://widget/field-location-map.html';
const FIELD_LOCATION_MAP_MIME = 'text/html;profile=mcp-app';

let cachedHtml = null;

function fieldLocationMapHtml() {
  if (cachedHtml) return cachedHtml;
  const file = path.join(__dirname, 'mcp-ui', 'field-location-map.html');
  cachedHtml = fs.readFileSync(file, 'utf8');
  return cachedHtml;
}

function resourcesList() {
  return [
    {
      uri: FIELD_LOCATION_MAP_URI,
      name: 'field_location_map',
      description: 'Mapa interactivo NutriPlant: buscar lugar, GPS, coords, punto o polígono.',
      mimeType: FIELD_LOCATION_MAP_MIME
    }
  ];
}

function resourceRead(uri) {
  const u = String(uri || '');
  if (u !== FIELD_LOCATION_MAP_URI) return null;
  return {
    contents: [
      {
        uri: FIELD_LOCATION_MAP_URI,
        mimeType: FIELD_LOCATION_MAP_MIME,
        text: fieldLocationMapHtml(),
        _meta: {
          ui: {
            prefersBorder: true,
            domain: 'nutriplantpro.com'
          }
        }
      }
    ]
  };
}

/**
 * Tool de render: abre el widget. La escritura del polígono sigue en set_my_project_location.
 */
function showFieldLocationMap(params) {
  const p = params && typeof params === 'object' ? params : {};
  const mode = p.mode === 'point' ? 'point' : 'polygon';
  const projectId = p.project_id ? String(p.project_id).trim() : '';
  const lang = p.lang === 'en' || p.language === 'en' ? 'en' : 'es';
  let center = null;
  if (p.center && p.center.lat != null && p.center.lng != null) {
    center = { lat: Number(p.center.lat), lng: Number(p.center.lng) };
  } else if (p.lat != null && p.lng != null) {
    center = { lat: Number(p.lat), lng: Number(p.lng) };
  }
  let existing = null;
  if (Array.isArray(p.existing_polygon) && p.existing_polygon.length >= 3) {
    existing = p.existing_polygon;
  }

  const input = {
    mode: mode,
    project_id: projectId || null,
    center: center,
    existing_polygon: existing,
    lang: lang
  };

  const messageEs =
    mode === 'point'
      ? 'Mapa en modo punto (consulta). Para Clima PRO / radar del proyecto usa modo polígono ≥3 vértices y set_my_project_location.'
      : projectId
        ? 'Mapa en modo polígono para el proyecto ' +
          projectId +
          '. Al confirmar, el widget puede guardar con set_my_project_location.'
        : 'Mapa en modo polígono. Pasa project_id para guardar en NutriPlant al confirmar; si no, la selección vuelve al chat.';

  const messageEn =
    mode === 'point'
      ? 'Map in point mode (lookup). For project PRO climate/radar use polygon mode (≥3 vertices) and set_my_project_location.'
      : projectId
        ? 'Map in polygon mode for project ' +
          projectId +
          '. On confirm, the widget can save via set_my_project_location.'
        : 'Map in polygon mode. Pass project_id to save into NutriPlant on confirm; otherwise the selection returns to chat.';

  return {
    ok: true,
    widget: 'field_location_map',
    input: input,
    message: lang === 'en' ? messageEn : messageEs,
    how_to:
      lang === 'en'
        ? [
            'Search place, Use my location, or enter lat/lng.',
            'Point = free lookup (VPD etc.). Polygon ≥3 = project location for PRO climate/radar.',
            'Confirm sends selection to chat and, with project_id + polygon, can call set_my_project_location.'
          ]
        : [
            'Busca lugar, Ubicar donde estoy, o ingresa lat/lng.',
            'Punto = consulta free (VPD etc.). Polígono ≥3 = ubicación del proyecto para Clima/Radar PRO.',
            'Usar selección manda al chat y, con project_id + polígono, puede llamar set_my_project_location.'
          ],
    _uiResourceUri: FIELD_LOCATION_MAP_URI
  };
}

module.exports = {
  FIELD_LOCATION_MAP_URI,
  FIELD_LOCATION_MAP_MIME,
  resourcesList,
  resourceRead,
  showFieldLocationMap
};
