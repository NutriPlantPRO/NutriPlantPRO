'use strict';

const fs = require('fs');
const path = require('path');

const MAP_FILE = path.join(__dirname, 'nutriplant-placement-map.md');

const SECTION_HELP = [
  ['contestar', 'cómo contestar siempre'],
  ['nombres', 'botón de pantalla y llave donde se guarda'],
  ['regla', 'regla madre: un dato, una carpeta'],
  ['herramientas', 'qué puede leer y guardar este complemento'],
  ['guardar_nombres', 'nombres internos al guardar'],
  ['fertilizante_id', 'id del fertilizante'],
  ['casillas_requerimiento', 'casillas de la tabla de requerimiento'],
  ['casillas_bases', 'casillas de Balance de Bases'],
  ['casillas_fertirriego', 'casillas de agua, base y dosis de fertirriego'],
  ['casillas_granular', 'casillas del programa granular'],
  ['casillas_curva', 'casillas de la curva de %'],
  ['casillas_labs', 'casillas de los análisis'],
  ['casillas_hidro', 'casillas de hidroponía'],
  ['casillas_catalogo', 'casillas de cultivo personalizado y alta de fertilizante'],
  ['lectura', 'la lectura no se pega tal cual al guardar'],
  ['suelo', 'traer el lab de suelo al requerimiento'],
  ['unidades', 'unidades, para no pegar el número en otra casilla'],
  ['tarjeta', 'tarjeta del proyecto'],
  ['radar', 'Radar Satelital'],
  ['clima', 'Clima, VPD, lluvia, ISH y riesgo térmico'],
  ['bases', 'Balance de Bases'],
  ['granular', 'Nutrición Granular'],
  ['fertirriego', 'Fertirriego: requerimiento, programa y dinámica'],
  ['curva', 'curva de distribución por etapa'],
  ['hidro', 'Solución Nutritiva, módulo de hidroponía'],
  ['labs', 'Análisis: suelo, agua, pasta, solución, foliar y fruta'],
  ['cultivos', 'cultivos personalizados'],
  ['fertilizantes', 'usar, dar de alta o cambiar el precio de un fertilizante'],
  ['orden_fertirriego', 'orden cuando piden un programa de fertirriego'],
  ['no_hacer', 'qué no hacer'],
  ['cerrar', 'cómo cerrar'],
  ['guiones', 'guiones cortos']
];

const ALIASES = {
  ruta: '',
  indice: '',
  index: '',
  contestar: 'contestar',
  nombres: 'nombres',
  regla: 'regla',
  herramientas: 'herramientas',
  guardar_nombres: 'guardar_nombres',
  fertilizante_id: 'fertilizante_id',
  casillas_requerimiento: 'casillas_requerimiento',
  casillas_bases: 'casillas_bases',
  casillas_fertirriego: 'casillas_fertirriego',
  casillas_granular: 'casillas_granular',
  casillas_curva: 'casillas_curva',
  casillas_labs: 'casillas_labs',
  casillas_hidro: 'casillas_hidro',
  casillas_catalogo: 'casillas_catalogo',
  lectura: 'lectura',
  suelo: 'suelo',
  traer_suelo: 'suelo',
  unidades: 'unidades',
  tarjeta: 'tarjeta',
  radar: 'radar',
  lectura_satelital: 'radar',
  historico_satelital: 'radar',
  clima: 'clima',
  vpd: 'clima',
  bases: 'bases',
  enmiendas: 'bases',
  balance: 'bases',
  granular: 'granular',
  fertirriego: 'fertirriego',
  ferti: 'fertirriego',
  curva: 'curva',
  extraccion: 'curva',
  distribucion: 'curva',
  hidro: 'hidro',
  hidroponia: 'hidro',
  solucion: 'hidro',
  labs: 'labs',
  lab: 'labs',
  analisis: 'labs',
  agua: 'labs',
  foliar: 'labs',
  fruta: 'labs',
  pasta: 'labs',
  cultivos: 'cultivos',
  fertilizantes: 'fertilizantes',
  orden_fertirriego: 'orden_fertirriego',
  orden: 'orden_fertirriego',
  no_hacer: 'no_hacer',
  cerrar: 'cerrar',
  guiones: 'guiones'
};

function norm(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function sliceBetween(lines, start, end) {
  return lines.slice(start, end).join('\n').trim();
}

function findHeading(lines, prefix) {
  return lines.findIndex((line) => line.indexOf(prefix) === 0);
}

function splitMap(text) {
  const lines = String(text || '').split('\n');
  const h2 = [];
  lines.forEach((line, i) => {
    if (line.indexOf('## ') === 0) h2.push(i);
  });
  function h2Block(titleStart) {
    const start = findHeading(lines, titleStart);
    if (start < 0) return '';
    const next = h2.find((i) => i > start);
    return sliceBetween(lines, start, next == null ? lines.length : next);
  }
  function h3Block(titleStart, stopAt) {
    const start = findHeading(lines, titleStart);
    if (start < 0) return '';
    let end = stopAt;
    for (let i = start + 1; i < stopAt; i += 1) {
      if (lines[i].indexOf('### ') === 0 || lines[i].indexOf('## ') === 0) {
        end = i;
        break;
      }
    }
    return sliceBetween(lines, start, end);
  }
  function h4Blocks(from, to, titles) {
    const starts = [];
    for (let i = from; i < to; i += 1) {
      if (lines[i].indexOf('#### ') === 0) starts.push(i);
    }
    const wanted = [];
    starts.forEach((start, idx) => {
      const title = lines[start];
      if (!titles.some((t) => title.indexOf(t) >= 0)) return;
      const end = idx + 1 < starts.length ? starts[idx + 1] : to;
      wanted.push(sliceBetween(lines, start, end));
    });
    return wanted.join('\n\n');
  }

  const sec3 = findHeading(lines, '## 3.');
  const sec4 = findHeading(lines, '## 4.');
  const casillas = findHeading(lines, '### 3.3 ');
  const lectura = findHeading(lines, '### 3.4 ');

  const parts = {
    ruta: h2Block('## Ruta'),
    contestar: h2Block('## 0.'),
    nombres: h2Block('## 1.'),
    regla: h2Block('## 2.'),
    herramientas: h3Block('## 3.', sec4),
    guardar_nombres: h3Block('### 3.1 ', sec4),
    fertilizante_id: h3Block('### 3.2 ', sec4),
    casillas_requerimiento: h4Blocks(casillas, lectura, ['Tabla de requerimiento']),
    casillas_bases: h4Blocks(casillas, lectura, ['Enmienda elegida', 'Balance de Bases']),
    casillas_fertirriego: h4Blocks(casillas, lectura, ['Aporte por agua', 'Aporte de fertilización de base', 'Dosis del programa de fertirriego']),
    casillas_granular: h4Blocks(casillas, lectura, ['Programa granular']),
    casillas_curva: h4Blocks(casillas, lectura, ['Curva de fertirriego']),
    casillas_labs: h4Blocks(casillas, lectura, ['Lab de suelo', 'Labs de agua', 'Foliar y fruta']),
    casillas_hidro: h4Blocks(casillas, lectura, ['Hidroponía']),
    casillas_catalogo: h4Blocks(casillas, lectura, ['Cultivo personalizado', 'Alta granular', 'Alta soluble', 'Alta desde hidroponía']),
    lectura: h3Block('### 3.4 ', sec4),
    suelo: h3Block('### 3.5 ', sec4),
    unidades: h2Block('## 4.'),
    tarjeta: h2Block('## 5.'),
    radar: h2Block('## 6.'),
    clima: h2Block('## 7.'),
    bases: h2Block('## 8.'),
    granular: h2Block('## 9.'),
    fertirriego: h2Block('## 10.'),
    curva: h3Block('### 10.2 ', findHeading(lines, '## 11.')),
    hidro: h2Block('## 11.'),
    labs: h2Block('## 12.'),
    cultivos: h2Block('## 13.'),
    fertilizantes: h2Block('## 14.'),
    orden_fertirriego: h2Block('## 15.'),
    no_hacer: h2Block('## 16.'),
    cerrar: h2Block('## 17.'),
    guiones: h2Block('## 18.')
  };
  parts.casillas_requerimiento = ['### 3.3 Cada casilla, un valor', '', 'Una fórmula junta no se pega en una sola casilla. Cada nutriente tiene su celda.', '', parts.casillas_requerimiento].join('\n');
  return parts;
}

function readMapText() {
  const text = fs.readFileSync(MAP_FILE, 'utf8');
  if (!text || text.indexOf('## Ruta') < 0) return '';
  return text;
}

function lookupTable() {
  return [
    'Cómo elegir la parte, según lo que se va a consultar o guardar:',
    '- Abrir o entender el proyecto: pide nombres y regla.',
    '- Tarjeta, cultivo o t/ha de identidad: tarjeta. El cultivo de la tarjeta no elige el cultivo del Requerimiento. La t/ha de la tarjeta no llena el Rendimiento Objetivo.',
    '- Radar, polígono, Lectura Satelital o Radar Edáfico: radar. Guardar Predio guarda solo el polígono. La imagen, el relieve y el histórico se generan con sus herramientas, después de confirmar créditos cuando aplique. El suelo se consulta con generate_my_radar_edafico. El histórico leído viene en lectura_satelital.',
    '- Clima, VPD, lluvia, ISH o riesgo térmico: clima. El estimador ambiental simple se calcula a mano con temperatura y humedad, o se obtiene del clima del polígono. La serie de VPD se descarga con vista y fechas. El estimador avanzado es manual: hoja medida o radiación. Lluvia y ET₀ se obtienen del centro del polígono, hasta 4 años, y se ven en tabla o gráfica. El Kc de la gráfica se pone a mano. La calculadora de balance hídrico usa periodo de 1, 7 o 30 días, ETo y lluvia, cultivo y Kc, riego en m³, superficie regada, almacén de suelo y raíces en superficie. Rendimiento hídrico usa fechas del ciclo, lluvia y ET₀, Kc y calcula el ISH. Riesgo térmico usa vista, fecha inicio y fecha fin, descarga la serie y muestra helada, suelo y radiación. Tiempo actual obtiene la lectura del centro del polígono: temperatura, humedad, radiación, UV, rocío, viento, nubes, lluvia acumulada de hoy y ET₀ de hoy. Balance de Bases se llena con update_my_base_balance: meq, densidad, profundidad, pH, enmienda y cálculo.',
    '- Balance de Bases, yeso, cal o CIC: bases. Si vas a guardar casillas: casillas_bases.',
    '- Nutrición granular: granular. El requerimiento se arma con update_my_granular_requirement: cultivo, rendimiento de este módulo, extracción, traer suelo, ajuste y eficiencia. Si hay análisis de suelo guardado, se trae antes del programa. Con un solo análisis, la herramienta lo trae. No se copia de la tarjeta. El cultivo personalizado granular se guarda con upsert_my_granular_crop. El programa usa list_my_granular_fertilizers, upsert_my_granular_fertilizer, suggest_my_granular_blend y update_my_granular_program. El catálogo trae materias primas y complejos. La mezcla física empieza por fósforo, luego potasio, luego nitrógeno y micros. Los % suman 100 y la dosis sale del requerimiento. La etapa se pregunta. En maíz y caña, el fósforo y el potasio van en la siembra y después se reabona solo nitrógeno. Si vas a guardar dosis: casillas_granular y casillas_requerimiento.',
    '- Fertirriego: fertirriego. El requerimiento se arma con update_my_fertirriego_requirement: cultivo, rendimiento de este módulo, extracción, traer suelo, ajuste y eficiencia. Si hay análisis de suelo guardado, se trae antes de la curva y del programa. Con un solo análisis, la herramienta lo trae. No se copia de la tarjeta. Sin análisis de suelo, Req. ajustado queda igual a la extracción total. El cultivo personalizado de fertirriego se guarda con upsert_my_fertirriego_crop. En el programa, Traer de análisis carga los kg/ha del agua con la suma de la lámina por etapa. Esa lámina se lee en get_my_project, sección fertirriego. Traer de programa granular se hace con update_my_fertirriego_program, solo si el usuario lo pide. La propuesta automática del programa también va en esa herramienta. Si el usuario no nombra fertilizante, usa la lógica del botón y list_my_fertirriego_fertilizers. Después el programa se edita a mano con la misma herramienta. Si vas a guardar: casillas_requerimiento, casillas_fertirriego y orden_fertirriego.',
    '- Curva de %, distribución o semanas: curva. Pregunta semana o mes, y la etapa de cada periodo. Sugerir % usa esas etapas. Se guarda con update_my_fertirriego_distribution. Si vas a guardar la curva: casillas_curva.',
    '- Solución nutritiva: pregunta si es el módulo de hidroponía o el laboratorio. Hidroponía: hidro y casillas_hidro. Laboratorio: labs y casillas_labs.',
    '- Análisis de suelo, agua, pasta, foliar o fruta: labs y casillas_labs. Agua, con kg, ácido y gráficas de línea de los reportes del proyecto: show_my_water_analysis. Suelo, con la diferencia considerada del ciclo que traen granular y fertirriego: show_my_soil_analysis. Solución nutritiva y extracto de pasta, cada uno en su lista: show_my_fluid_analysis. Foliar, con DOP, relaciones y velas de los reportes del proyecto: show_my_foliar_analysis. Fruta, con ICC, calidad, calcio y gráficas de los reportes del proyecto: show_my_fruta_analysis.',
    '- Traer suelo al requerimiento: suelo. Si el proyecto tiene análisis de suelo, granular y fertirriego lo traen antes del programa. Si la cuenta baja del 25 % de la extracción total, granular y fertirriego dejan ese 25 % y lo avisan. Si el usuario pide otro valor, se guarda ese valor.',
    '- Alta o precio de fertilizante: fertilizantes y casillas_catalogo. En granular, el personalizado se guarda con upsert_my_granular_fertilizer. En fertirriego, el catálogo se lee con list_my_fertirriego_fertilizers y se guarda con upsert_my_fertirriego_fertilizer.',
    '- Elegir cultivo o ver su extracción: pide list_my_crop_catalog. Granular y fertirriego son listas distintas. Esa tool trae los de la plataforma y los de la cuenta.',
    '- Cultivo que no está en la lista: cultivos. En granular se guarda con upsert_my_granular_crop. En fertirriego se guarda con upsert_my_fertirriego_crop.',
    '- Antes de guardar cualquier carpeta: regla, nombres, lectura y guardar_nombres.',
    '- Unidades dudosas: unidades.',
    '- Al terminar: cerrar. Si algo no cuadra: no_hacer.'
  ].join('\n');
}

function buildIndex(parts) {
  return [
    'Mapa de colocación, entregado por partes.',
    'Las pantallas del chat están omitidas. Siguen guardadas. show_ lee el mismo resultado y ChatGPT escribe la tabla. No digas que se abrió una pantalla. El predio se marca con coordenadas escritas.',
    'Lee esta respuesta completa. No la recortes.',
    'Esta primera llamada trae la ruta y dice qué parte pedir después.',
    'Vuelve a llamar la misma herramienta con section igual al nombre de la parte.',
    'Pide solo las partes de lo que vas a consultar o guardar. Cada parte se lee completa.',
    '',
    parts.ruta,
    '',
    lookupTable(),
    '',
    'Partes disponibles: ' + SECTION_HELP.map((row) => row[0]).join(', ') + '.'
  ].join('\n');
}

function deliverPlacement(params) {
  let text = '';
  try {
    text = readMapText();
  } catch (err) {
    return { ok: false, error: 'El mapa de colocación no está disponible.' };
  }
  if (!text) return { ok: false, error: 'El mapa de colocación no está disponible.' };

  const parts = splitMap(text);
  const raw = params && (params.section || params.parte || params.part);
  const key = norm(raw);
  if (!key) {
    const index = buildIndex(parts);
    return {
      ok: true,
      section: null,
      next: 'Vuelve a llamar con section. La ruta de arriba dice qué parte pedir.',
      sections: SECTION_HELP.map((row) => ({ id: row[0], use: row[1] })),
      map: index
    };
  }
  const id = Object.prototype.hasOwnProperty.call(ALIASES, key) ? ALIASES[key] : '';
  if (!id || !parts[id]) {
    return {
      ok: false,
      error: 'No hay una parte del mapa con ese nombre.',
      sections: SECTION_HELP.map((row) => row[0])
    };
  }
  const body = [
    'Parte del mapa: ' + id + '.',
    'Lee esta parte completa. No la recortes.',
    'Si para guardar falta otra parte, pídela con section.',
    '',
    parts[id]
  ].join('\n');
  return { ok: true, section: id, map: body };
}

module.exports = {
  deliverPlacement,
  splitMap,
  SECTION_HELP
};
