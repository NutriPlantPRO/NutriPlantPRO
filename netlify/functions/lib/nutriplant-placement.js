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
    '- Tarjeta, cultivo o t/ha de identidad: tarjeta.',
    '- Radar o polígono: radar.',
    '- Clima, VPD, lluvia, ISH o riesgo térmico: clima.',
    '- Balance de Bases, yeso, cal o CIC: bases. Si vas a guardar casillas: casillas_bases.',
    '- Nutrición granular: granular. Si vas a guardar dosis: casillas_granular y casillas_requerimiento.',
    '- Fertirriego: fertirriego. Si vas a guardar: casillas_requerimiento, casillas_fertirriego y orden_fertirriego.',
    '- Curva de %, distribución o semanas: curva. Si vas a guardar la curva: casillas_curva.',
    '- Solución nutritiva: pregunta si es el módulo de hidroponía o el laboratorio. Hidroponía: hidro y casillas_hidro. Laboratorio: labs y casillas_labs.',
    '- Análisis de suelo, agua, pasta, foliar o fruta: labs y casillas_labs.',
    '- Traer suelo al requerimiento: suelo.',
    '- Alta o precio de fertilizante: fertilizantes y casillas_catalogo.',
    '- Cultivo que no está en la lista: cultivos.',
    '- Antes de guardar cualquier carpeta: regla, nombres, lectura y guardar_nombres.',
    '- Unidades dudosas: unidades.',
    '- Al terminar: cerrar. Si algo no cuadra: no_hacer.'
  ].join('\n');
}

function buildIndex(parts) {
  return [
    'Mapa de colocación, entregado por partes.',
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
