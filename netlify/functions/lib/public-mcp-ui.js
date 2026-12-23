'use strict';

/**
 * MCP Apps UI — mapa de ubicación (punto / polígono) para ChatGPT.
 * Aditivo: no modifica set_my_project_location; el widget puede llamarlo después.
 */

const fs = require('fs');
const path = require('path');
const mcpAppsBridge = require('./mcp-apps-bridge.js');

/**
 * Las pantallas del chat se quedan guardadas.
 * false: ChatGPT no las abre. El dato sigue saliendo en la herramienta show_.
 * true: se vuelven a mostrar, sin rehacerlas.
 */
const CHAT_SCREENS_VISIBLE = false;

const FIELD_LOCATION_MAP_URI = 'ui://widget/field-location-map.html';
const RADAR_IMAGE_VIEW_URI = 'ui://widget/radar-image-view.html';
const LECTURA_VIEW_URI = 'ui://widget/lectura-satelital-view.html';
const EDAFICO_VIEW_URI = 'ui://widget/radar-edafico-view.html';
const VPD_VIEW_URI = 'ui://widget/vpd-ambiental-view.html';
const VPD_RANGE_VIEW_URI = 'ui://widget/vpd-range-view.html';
const RAIN_ET0_VIEW_URI = 'ui://widget/rain-et0-view.html';
const WATER_BALANCE_VIEW_URI = 'ui://widget/water-balance-view.html';
const ISH_VIEW_URI = 'ui://widget/ish-view.html';
const THERMAL_VIEW_URI = 'ui://widget/thermal-view.html';
const LIVE_WEATHER_VIEW_URI = 'ui://widget/live-weather-view.html';
const BASE_BALANCE_VIEW_URI = 'ui://widget/base-balance-view.html';
const GRANULAR_REQ_VIEW_URI = 'ui://widget/granular-requirement-view.html';
const GRANULAR_PROGRAM_VIEW_URI = 'ui://widget/granular-program-view.html';
const FERTIRRIEGO_REQ_VIEW_URI = 'ui://widget/fertirriego-requirement-view.html';
const FERTIRRIEGO_DIST_VIEW_URI = 'ui://widget/fertirriego-distribution-view.html';
const FERTIRRIEGO_PROGRAM_VIEW_URI = 'ui://widget/fertirriego-program-view.html';
const FERTIRRIEGO_DYNAMICS_VIEW_URI = 'ui://widget/fertirriego-dynamics-view.html';
const HYDRO_CYCLE_VIEW_URI = 'ui://widget/hydro-cycle-program-view.html';
const HYDRO_SOLUTION_VIEW_URI = 'ui://widget/hydro-solution-view.html';
const HYDRO_FERTILIZER_VIEW_URI = 'ui://widget/hydro-fertilizer-view.html';
const SOIL_ANALYSIS_VIEW_URI = 'ui://widget/soil-analysis-view.html';
const FLUID_ANALYSIS_VIEW_URI = 'ui://widget/fluid-analysis-view.html';
const WATER_ANALYSIS_VIEW_URI = 'ui://widget/water-analysis-view.html';
const FOLIAR_ANALYSIS_VIEW_URI = 'ui://widget/foliar-analysis-view.html';
const FRUTA_ANALYSIS_VIEW_URI = 'ui://widget/fruta-analysis-view.html';
const FIELD_LOCATION_MAP_MIME = 'text/html;profile=mcp-app';

let cachedHtml = null;
let cachedRadarHtml = null;
let cachedLecturaHtml = null;
let cachedEdaficoHtml = null;
let cachedVpdHtml = null;
let cachedVpdRangeHtml = null;
let cachedRainEt0Html = null;
let cachedWaterBalanceHtml = null;
let cachedIshHtml = null;
let cachedThermalHtml = null;
let cachedLiveWeatherHtml = null;
let cachedBaseBalanceHtml = null;
let cachedGranularReqHtml = null;
let cachedGranularProgramHtml = null;
let cachedFertirriegoReqHtml = null;
let cachedFertirriegoDistHtml = null;
let cachedFertirriegoProgramHtml = null;
let cachedFertirriegoDynamicsHtml = null;
let cachedHydroCycleHtml = null;
let cachedHydroSolutionHtml = null;
let cachedHydroFertilizerHtml = null;
let cachedSoilAnalysisHtml = null;
let cachedFluidAnalysisHtml = null;
let cachedWaterAnalysisHtml = null;
let cachedFoliarAnalysisHtml = null;
let cachedFrutaAnalysisHtml = null;

function fieldLocationMapHtml() {
  if (cachedHtml) return cachedHtml;
  const file = path.join(__dirname, 'mcp-ui', 'field-location-map.html');
  cachedHtml = fs.readFileSync(file, 'utf8');
  return cachedHtml;
}

function radarImageViewHtml() {
  if (cachedRadarHtml) return cachedRadarHtml;
  const file = path.join(__dirname, 'mcp-ui', 'radar-image-view.html');
  cachedRadarHtml = fs.readFileSync(file, 'utf8');
  return cachedRadarHtml;
}

function lecturaViewHtml() {
  if (cachedLecturaHtml) return cachedLecturaHtml;
  const file = path.join(__dirname, 'mcp-ui', 'lectura-satelital-view.html');
  cachedLecturaHtml = fs.readFileSync(file, 'utf8');
  return cachedLecturaHtml;
}

function edaficoViewHtml() {
  if (cachedEdaficoHtml) return cachedEdaficoHtml;
  const file = path.join(__dirname, 'mcp-ui', 'radar-edafico-view.html');
  const vizFile = path.join(__dirname, '..', '..', '..', 'assets', 'np-edafico-viz.js');
  let html = fs.readFileSync(file, 'utf8');
  let viz = '';
  try {
    viz = fs.readFileSync(vizFile, 'utf8');
  } catch (e) {
    viz = '';
  }
  cachedEdaficoHtml = html.replace('/*EDAFICO_VIZ*/', viz);
  return cachedEdaficoHtml;
}

function vpdViewHtml() {
  if (cachedVpdHtml) return cachedVpdHtml;
  const file = path.join(__dirname, 'mcp-ui', 'vpd-ambiental-view.html');
  cachedVpdHtml = fs.readFileSync(file, 'utf8');
  return cachedVpdHtml;
}

function vpdRangeViewHtml() {
  if (cachedVpdRangeHtml) return cachedVpdRangeHtml;
  const file = path.join(__dirname, 'mcp-ui', 'vpd-range-view.html');
  cachedVpdRangeHtml = fs.readFileSync(file, 'utf8');
  return cachedVpdRangeHtml;
}

function rainEt0ViewHtml() {
  if (cachedRainEt0Html) return cachedRainEt0Html;
  const file = path.join(__dirname, 'mcp-ui', 'rain-et0-view.html');
  cachedRainEt0Html = fs.readFileSync(file, 'utf8');
  return cachedRainEt0Html;
}

function waterBalanceViewHtml() {
  if (cachedWaterBalanceHtml) return cachedWaterBalanceHtml;
  const file = path.join(__dirname, 'mcp-ui', 'water-balance-view.html');
  cachedWaterBalanceHtml = fs.readFileSync(file, 'utf8');
  return cachedWaterBalanceHtml;
}

function ishViewHtml() {
  if (cachedIshHtml) return cachedIshHtml;
  const file = path.join(__dirname, 'mcp-ui', 'ish-view.html');
  cachedIshHtml = fs.readFileSync(file, 'utf8');
  return cachedIshHtml;
}

function thermalViewHtml() {
  if (cachedThermalHtml) return cachedThermalHtml;
  const file = path.join(__dirname, 'mcp-ui', 'thermal-view.html');
  cachedThermalHtml = fs.readFileSync(file, 'utf8');
  return cachedThermalHtml;
}

function liveWeatherViewHtml() {
  if (cachedLiveWeatherHtml) return cachedLiveWeatherHtml;
  const file = path.join(__dirname, 'mcp-ui', 'live-weather-view.html');
  cachedLiveWeatherHtml = fs.readFileSync(file, 'utf8');
  return cachedLiveWeatherHtml;
}

function baseBalanceViewHtml() {
  if (cachedBaseBalanceHtml) return cachedBaseBalanceHtml;
  const file = path.join(__dirname, 'mcp-ui', 'base-balance-view.html');
  cachedBaseBalanceHtml = fs.readFileSync(file, 'utf8');
  return cachedBaseBalanceHtml;
}

function granularReqViewHtml() {
  if (cachedGranularReqHtml) return cachedGranularReqHtml;
  const file = path.join(__dirname, 'mcp-ui', 'granular-requirement-view.html');
  cachedGranularReqHtml = fs.readFileSync(file, 'utf8');
  return cachedGranularReqHtml;
}

function granularProgramViewHtml() {
  if (cachedGranularProgramHtml) return cachedGranularProgramHtml;
  const file = path.join(__dirname, 'mcp-ui', 'granular-program-view.html');
  cachedGranularProgramHtml = fs.readFileSync(file, 'utf8');
  return cachedGranularProgramHtml;
}

function fertirriegoReqViewHtml() {
  if (cachedFertirriegoReqHtml) return cachedFertirriegoReqHtml;
  const file = path.join(__dirname, 'mcp-ui', 'fertirriego-requirement-view.html');
  cachedFertirriegoReqHtml = fs.readFileSync(file, 'utf8');
  return cachedFertirriegoReqHtml;
}

function fertirriegoDistViewHtml() {
  if (cachedFertirriegoDistHtml) return cachedFertirriegoDistHtml;
  const file = path.join(__dirname, 'mcp-ui', 'fertirriego-distribution-view.html');
  cachedFertirriegoDistHtml = fs.readFileSync(file, 'utf8');
  return cachedFertirriegoDistHtml;
}

function fertirriegoProgramViewHtml() {
  if (cachedFertirriegoProgramHtml) return cachedFertirriegoProgramHtml;
  const file = path.join(__dirname, 'mcp-ui', 'fertirriego-program-view.html');
  cachedFertirriegoProgramHtml = fs.readFileSync(file, 'utf8');
  return cachedFertirriegoProgramHtml;
}

function fertirriegoDynamicsViewHtml() {
  if (cachedFertirriegoDynamicsHtml) return cachedFertirriegoDynamicsHtml;
  const file = path.join(__dirname, 'mcp-ui', 'fertirriego-dynamics-view.html');
  cachedFertirriegoDynamicsHtml = fs.readFileSync(file, 'utf8');
  return cachedFertirriegoDynamicsHtml;
}

function hydroCycleViewHtml() {
  if (cachedHydroCycleHtml) return cachedHydroCycleHtml;
  const file = path.join(__dirname, 'mcp-ui', 'hydro-cycle-program-view.html');
  cachedHydroCycleHtml = fs.readFileSync(file, 'utf8');
  return cachedHydroCycleHtml;
}

function hydroSolutionViewHtml() {
  if (cachedHydroSolutionHtml) return cachedHydroSolutionHtml;
  const file = path.join(__dirname, 'mcp-ui', 'hydro-solution-view.html');
  cachedHydroSolutionHtml = fs.readFileSync(file, 'utf8');
  return cachedHydroSolutionHtml;
}

function hydroFertilizerViewHtml() {
  if (cachedHydroFertilizerHtml) return cachedHydroFertilizerHtml;
  const file = path.join(__dirname, 'mcp-ui', 'hydro-fertilizer-view.html');
  cachedHydroFertilizerHtml = fs.readFileSync(file, 'utf8');
  return cachedHydroFertilizerHtml;
}

function soilAnalysisViewHtml() {
  if (cachedSoilAnalysisHtml) return cachedSoilAnalysisHtml;
  const file = path.join(__dirname, 'mcp-ui', 'soil-analysis-view.html');
  cachedSoilAnalysisHtml = fs.readFileSync(file, 'utf8');
  return cachedSoilAnalysisHtml;
}

function fluidAnalysisViewHtml() {
  if (cachedFluidAnalysisHtml) return cachedFluidAnalysisHtml;
  const file = path.join(__dirname, 'mcp-ui', 'fluid-analysis-view.html');
  cachedFluidAnalysisHtml = fs.readFileSync(file, 'utf8');
  return cachedFluidAnalysisHtml;
}

function waterAnalysisViewHtml() {
  if (cachedWaterAnalysisHtml) return cachedWaterAnalysisHtml;
  const file = path.join(__dirname, 'mcp-ui', 'water-analysis-view.html');
  cachedWaterAnalysisHtml = fs.readFileSync(file, 'utf8');
  return cachedWaterAnalysisHtml;
}

function foliarAnalysisViewHtml() {
  if (cachedFoliarAnalysisHtml) return cachedFoliarAnalysisHtml;
  const file = path.join(__dirname, 'mcp-ui', 'foliar-analysis-view.html');
  cachedFoliarAnalysisHtml = fs.readFileSync(file, 'utf8');
  return cachedFoliarAnalysisHtml;
}

function frutaAnalysisViewHtml() {
  if (cachedFrutaAnalysisHtml) return cachedFrutaAnalysisHtml;
  const file = path.join(__dirname, 'mcp-ui', 'fruta-analysis-view.html');
  cachedFrutaAnalysisHtml = fs.readFileSync(file, 'utf8');
  return cachedFrutaAnalysisHtml;
}

function radarImageResourceDomains() {
  const fallback = 'https://grbxhxydgaxhpoedbltd.supabase.co';
  const raw = String(process.env.SUPABASE_URL || '').trim();
  if (!raw) return [fallback];
  try {
    return [new URL(raw).origin];
  } catch (e) {
    return [fallback];
  }
}

function resourcesList() {
  return [
    {
      uri: FIELD_LOCATION_MAP_URI,
      name: 'field_location_map',
      description: 'Mapa interactivo NutriPlant: buscar lugar, GPS, coords, punto o polígono.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: RADAR_IMAGE_VIEW_URI,
      name: 'radar_image_view',
      description: 'Muestra en el chat la imagen Radar: NDVI, NDMI, NDRE, RGB, pendiente o altura.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: LECTURA_VIEW_URI,
      name: 'lectura_satelital_view',
      description: 'Muestra en el chat la tabla y la gráfica de Lectura Satelital.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: EDAFICO_VIEW_URI,
      name: 'radar_edafico_view',
      description: 'Muestra en el chat el Radar Edáfico: tarjetas, triángulo de textura y barra hídrica.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: VPD_VIEW_URI,
      name: 'vpd_ambiental_view',
      description: 'Muestra en el chat el estimador ambiental simple: VPD, déficit de humedad y barra de referencia.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: VPD_RANGE_VIEW_URI,
      name: 'vpd_range_view',
      description: 'Muestra en el chat la serie de VPD por rango: tabla, gráfica y detalle de horas.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: RAIN_ET0_VIEW_URI,
      name: 'rain_et0_view',
      description: 'Muestra en el chat la lluvia y la ET₀: tabla de hasta 4 años y gráfica con Kc.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: WATER_BALANCE_VIEW_URI,
      name: 'water_balance_view',
      description: 'Muestra en el chat la calculadora de balance hídrico: periodo, ETo, lluvia, cultivo, Kc y tabla FAO.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: ISH_VIEW_URI,
      name: 'ish_view',
      description: 'Muestra en el chat el rendimiento hídrico: ISH, tabla semanal y curva de rendimiento.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: THERMAL_VIEW_URI,
      name: 'thermal_view',
      description: 'Muestra en el chat el riesgo térmico: suelo, helada y calor con radiación.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: LIVE_WEATHER_VIEW_URI,
      name: 'live_weather_view',
      description: 'Muestra en el chat el tiempo actual del predio: temperatura, humedad, radiación, lluvia y ET₀ de hoy.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: BASE_BALANCE_VIEW_URI,
      name: 'base_balance_view',
      description: 'Muestra en el chat el Balance de Bases: meq, ajustes, enmiendas y el cálculo.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: GRANULAR_REQ_VIEW_URI,
      name: 'granular_requirement_view',
      description: 'Muestra en el chat el requerimiento granular: cultivo, rendimiento objetivo y extracción.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: GRANULAR_PROGRAM_VIEW_URI,
      name: 'granular_program_view',
      description: 'Muestra en el chat el programa granular: aplicaciones, mezcla, dosis y diferencia contra el requerimiento.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FERTIRRIEGO_REQ_VIEW_URI,
      name: 'fertirriego_requirement_view',
      description: 'Muestra en el chat el requerimiento de fertirriego: cultivo, rendimiento objetivo y extracción.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FERTIRRIEGO_DIST_VIEW_URI,
      name: 'fertirriego_distribution_view',
      description: 'Muestra en el chat la distribución objetivo de fertirriego: semana o mes, etapa y % de cada nutriente.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FERTIRRIEGO_PROGRAM_VIEW_URI,
      name: 'fertirriego_program_view',
      description: 'Muestra en el chat el programa de fertirriego: agua, lámina y aporte de base granular.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FERTIRRIEGO_DYNAMICS_VIEW_URI,
      name: 'fertirriego_dynamics_view',
      description: 'Muestra en el chat la dinámica nutricional: curvas, fertirriego contra granular, etapa, lámina, meq, triángulo y micros.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: HYDRO_CYCLE_VIEW_URI,
      name: 'hydro_cycle_program_view',
      description: 'Muestra en el chat el programa del ciclo: etapas, meq, micros, curvas, perfil y triángulo de la etapa elegida.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: HYDRO_SOLUTION_VIEW_URI,
      name: 'hydro_solution_view',
      description: 'Muestra en el chat la solución nutritiva: meq, %, ppm, triángulo y perfil.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: HYDRO_FERTILIZER_VIEW_URI,
      name: 'hydro_fertilizer_view',
      description: 'Muestra en el chat el cálculo de fertilizantes: objetivo, agua, requerimiento y fuentes.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: SOIL_ANALYSIS_VIEW_URI,
      name: 'soil_analysis_view',
      description: 'Muestra en el chat el análisis de suelo: relaciones de cationes, tabla y gráficas de los reportes del proyecto.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FLUID_ANALYSIS_VIEW_URI,
      name: 'fluid_analysis_view',
      description: 'Muestra en el chat el laboratorio de solución nutritiva o de extracto de pasta, cada lista por separado.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: WATER_ANALYSIS_VIEW_URI,
      name: 'water_analysis_view',
      description: 'Muestra en el chat el análisis de agua: volumen, iones, kg y dosis de ácido.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FOLIAR_ANALYSIS_VIEW_URI,
      name: 'foliar_analysis_view',
      description: 'Muestra en el chat el análisis foliar: DOP, relaciones y velas de los reportes del proyecto.',
      mimeType: FIELD_LOCATION_MAP_MIME
    },
    {
      uri: FRUTA_ANALYSIS_VIEW_URI,
      name: 'fruta_analysis_view',
      description: 'Muestra en el chat el análisis de fruta: ICC, calidad, calcio y comparación de los reportes del proyecto.',
      mimeType: FIELD_LOCATION_MAP_MIME
    }
  ];
}

function resourceRead(uri) {
  const resource = readWidgetResource(uri);
  if (!resource || !resource.contents || !resource.contents[0] || !resource.contents[0].text) return resource;
  resource.contents[0].text = mcpAppsBridge.withBridge(resource.contents[0].text);
  return resource;
}

function readWidgetResource(uri) {
  const u = String(uri || '');
  if (u === FIELD_LOCATION_MAP_URI) {
    return {
      contents: [
        {
          uri: FIELD_LOCATION_MAP_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: fieldLocationMapHtml(),
          _meta: {
            ui: {
              prefersBorder: true,
              domain: 'nutriplantpro.com',
              csp: {
                resourceDomains: [
                  'https://cdn.jsdelivr.net',
                  'https://tile.openstreetmap.org',
                  'https://a.tile.openstreetmap.org',
                  'https://b.tile.openstreetmap.org',
                  'https://c.tile.openstreetmap.org'
                ],
                connectDomains: ['https://photon.komoot.io']
              }
            }
          }
        }
      ]
    };
  }
  if (u === RADAR_IMAGE_VIEW_URI) {
    return {
      contents: [
        {
          uri: RADAR_IMAGE_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: radarImageViewHtml(),
          _meta: {
            ui: {
              prefersBorder: true,
              domain: 'nutriplantpro.com',
              csp: {
                resourceDomains: radarImageResourceDomains()
              }
            }
          }
        }
      ]
    };
  }
  if (u === VPD_RANGE_VIEW_URI) {
    return {
      contents: [
        {
          uri: VPD_RANGE_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: vpdRangeViewHtml(),
          _meta: {
            ui: {
              prefersBorder: true,
              domain: 'nutriplantpro.com',
              csp: {
                resourceDomains: ['https://cdn.jsdelivr.net']
              }
            }
          }
        }
      ]
    };
  }
  if (u === VPD_VIEW_URI) {
    return {
      contents: [
        {
          uri: VPD_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: vpdViewHtml(),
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
  if (u === LIVE_WEATHER_VIEW_URI) {
    return {
      contents: [
        {
          uri: LIVE_WEATHER_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: liveWeatherViewHtml(),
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
  if (u === BASE_BALANCE_VIEW_URI) {
    return {
      contents: [
        {
          uri: BASE_BALANCE_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: baseBalanceViewHtml(),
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
  if (u === GRANULAR_REQ_VIEW_URI) {
    return {
      contents: [
        {
          uri: GRANULAR_REQ_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: granularReqViewHtml(),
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
  if (u === GRANULAR_PROGRAM_VIEW_URI) {
    return {
      contents: [
        {
          uri: GRANULAR_PROGRAM_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: granularProgramViewHtml(),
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
  if (u === FERTIRRIEGO_REQ_VIEW_URI) {
    return {
      contents: [
        {
          uri: FERTIRRIEGO_REQ_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: fertirriegoReqViewHtml(),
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
  if (u === FERTIRRIEGO_DIST_VIEW_URI) {
    return {
      contents: [
        {
          uri: FERTIRRIEGO_DIST_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: fertirriegoDistViewHtml(),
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
  if (u === FERTIRRIEGO_PROGRAM_VIEW_URI) {
    return {
      contents: [
        {
          uri: FERTIRRIEGO_PROGRAM_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: fertirriegoProgramViewHtml(),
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
  if (u === FERTIRRIEGO_DYNAMICS_VIEW_URI) {
    return {
      contents: [
        {
          uri: FERTIRRIEGO_DYNAMICS_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: fertirriegoDynamicsViewHtml(),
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
  if (u === HYDRO_FERTILIZER_VIEW_URI) {
    return {
      contents: [
        {
          uri: HYDRO_FERTILIZER_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: hydroFertilizerViewHtml(),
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
  if (u === HYDRO_SOLUTION_VIEW_URI) {
    return {
      contents: [
        {
          uri: HYDRO_SOLUTION_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: hydroSolutionViewHtml(),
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
  if (u === HYDRO_CYCLE_VIEW_URI) {
    return {
      contents: [
        {
          uri: HYDRO_CYCLE_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: hydroCycleViewHtml(),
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
  if (u === THERMAL_VIEW_URI) {
    return {
      contents: [
        {
          uri: THERMAL_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: thermalViewHtml(),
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
  if (u === ISH_VIEW_URI) {
    return {
      contents: [
        {
          uri: ISH_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: ishViewHtml(),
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
  if (u === WATER_BALANCE_VIEW_URI) {
    return {
      contents: [
        {
          uri: WATER_BALANCE_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: waterBalanceViewHtml(),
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
  if (u === RAIN_ET0_VIEW_URI) {
    return {
      contents: [
        {
          uri: RAIN_ET0_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: rainEt0ViewHtml(),
          _meta: {
            ui: {
              prefersBorder: true,
              domain: 'nutriplantpro.com',
              csp: {
                resourceDomains: ['https://cdn.jsdelivr.net']
              }
            }
          }
        }
      ]
    };
  }
  if (u === EDAFICO_VIEW_URI) {
    return {
      contents: [
        {
          uri: EDAFICO_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: edaficoViewHtml(),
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
  if (u === FRUTA_ANALYSIS_VIEW_URI) {
    return {
      contents: [
        {
          uri: FRUTA_ANALYSIS_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: frutaAnalysisViewHtml(),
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
  if (u === FOLIAR_ANALYSIS_VIEW_URI) {
    return {
      contents: [
        {
          uri: FOLIAR_ANALYSIS_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: foliarAnalysisViewHtml(),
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
  if (u === WATER_ANALYSIS_VIEW_URI) {
    return {
      contents: [
        {
          uri: WATER_ANALYSIS_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: waterAnalysisViewHtml(),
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
  if (u === FLUID_ANALYSIS_VIEW_URI) {
    return {
      contents: [
        {
          uri: FLUID_ANALYSIS_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: fluidAnalysisViewHtml(),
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
  if (u === SOIL_ANALYSIS_VIEW_URI) {
    return {
      contents: [
        {
          uri: SOIL_ANALYSIS_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: soilAnalysisViewHtml(),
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
  if (u === LECTURA_VIEW_URI) {
    return {
      contents: [
        {
          uri: LECTURA_VIEW_URI,
          mimeType: FIELD_LOCATION_MAP_MIME,
          text: lecturaViewHtml(),
          _meta: {
            ui: {
              prefersBorder: true,
              domain: 'nutriplantpro.com',
              csp: {
                resourceDomains: ['https://cdn.jsdelivr.net'].concat(radarImageResourceDomains())
              }
            }
          }
        }
      ]
    };
  }
  return null;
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
      ? 'Datos del mapa en modo punto. El mapa no se abre en el chat. Para Clima PRO / radar del proyecto usa modo polígono ≥3 vértices y set_my_project_location.'
      : projectId
        ? 'Datos del mapa en modo polígono para el proyecto ' +
          projectId +
          '. El mapa no se abre en el chat. El predio se guarda con las coordenadas que escribe el usuario y set_my_project_location.'
        : 'Datos del mapa en modo polígono. El mapa no se abre en el chat. Pasa project_id y las coordenadas escritas para guardar con set_my_project_location.';

  const messageEn =
    mode === 'point'
      ? 'Map data in point mode. The map does not open in the chat. For project PRO climate/radar use polygon mode (≥3 vertices) and set_my_project_location.'
      : projectId
        ? 'Map data in polygon mode for project ' +
          projectId +
          '. The map does not open in the chat. Save the field with the coordinates the user writes and set_my_project_location.'
        : 'Map data in polygon mode. The map does not open in the chat. Pass project_id and the written coordinates to save with set_my_project_location.';

  return {
    ok: true,
    widget: 'field_location_map',
    input: input,
    message: lang === 'en' ? messageEn : messageEs,
    how_to:
      lang === 'en'
        ? [
            'The map stays saved and does not open in the chat.',
            'Ask the user to write lat/lng.',
            'Point = free lookup (VPD etc.). Polygon ≥3 = project location for PRO climate/radar, saved with set_my_project_location.'
          ]
        : [
            'El mapa sigue guardado y no se abre en el chat.',
            'Pide al usuario que escriba lat/lng.',
            'Punto = consulta free (VPD etc.). Polígono ≥3 = ubicación del proyecto para Clima/Radar PRO, se guarda con set_my_project_location.'
          ],
    _uiResourceUri: FIELD_LOCATION_MAP_URI
  };
}

module.exports = {
  FIELD_LOCATION_MAP_URI,
  RADAR_IMAGE_VIEW_URI,
  LECTURA_VIEW_URI,
  EDAFICO_VIEW_URI,
  VPD_VIEW_URI,
  VPD_RANGE_VIEW_URI,
  RAIN_ET0_VIEW_URI,
  WATER_BALANCE_VIEW_URI,
  ISH_VIEW_URI,
  THERMAL_VIEW_URI,
  LIVE_WEATHER_VIEW_URI,
  BASE_BALANCE_VIEW_URI,
  GRANULAR_REQ_VIEW_URI,
  GRANULAR_PROGRAM_VIEW_URI,
  FERTIRRIEGO_REQ_VIEW_URI,
  FERTIRRIEGO_DIST_VIEW_URI,
  FERTIRRIEGO_PROGRAM_VIEW_URI,
  FERTIRRIEGO_DYNAMICS_VIEW_URI,
  HYDRO_CYCLE_VIEW_URI,
  HYDRO_SOLUTION_VIEW_URI,
  HYDRO_FERTILIZER_VIEW_URI,
  SOIL_ANALYSIS_VIEW_URI,
  FLUID_ANALYSIS_VIEW_URI,
  WATER_ANALYSIS_VIEW_URI,
  FOLIAR_ANALYSIS_VIEW_URI,
  FRUTA_ANALYSIS_VIEW_URI,
  FIELD_LOCATION_MAP_MIME,
  CHAT_SCREENS_VISIBLE,
  resourcesList,
  resourceRead,
  showFieldLocationMap
};
