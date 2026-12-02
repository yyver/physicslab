/* Общий чёрно-белый режим сцен: белый лист и минималистичные линии. */

(function () {
  'use strict';

  function isSchematic() {
    return document.documentElement.getAttribute('data-view') === 'schematic';
  }

  function makeSchematic(base) {
    var p = {};
    Object.keys(base || {}).forEach(function (k) { p[k] = '#ffffff'; });
    p.bgTop = '#ffffff';
    p.bgBot = '#ffffff';
    p.sceneTop = '#ffffff';
    p.sceneBot = '#ffffff';
    p.table = '#ffffff';
    p.board = '#ffffff';
    p.paper = '#ffffff';
    p.screen = '#ffffff';
    p.comp = '#ffffff';
    p.tagBg = '#ffffff';
    p.instBg = '#ffffff';
    p.grid = 'rgba(0,0,0,.09)';
    p.axis = 'rgba(0,0,0,.28)';
    p.water = 'rgba(0,0,0,.08)';
    p.waterCold = 'rgba(0,0,0,.08)';
    p.waterHot = 'rgba(0,0,0,.12)';
    p.waterBack = 'rgba(0,0,0,.07)';
    p.waterTop = 'rgba(0,0,0,.12)';
    p.waterSide = 'rgba(0,0,0,.08)';
    p.waterLine = '#111111';
    p.instWater = 'rgba(0,0,0,.10)';
    [
      'ink', 'mute', 'pointer', 'red', 'blue', 'green', 'warn', 'selected',
      'line', 'lineStrong', 'metalEdge', 'tableEdge', 'woodEdge', 'benchEdge',
      'blockEdge', 'weightEdge', 'glassEdge', 'screenEdge', 'compEdge',
      'instEdge', 'edge', 'rail', 'wire', 'wireGlow', 'copper', 'ray', 'ray2',
      'object', 'image', 'string', 'rope', 'bob', 'bodyEdge', 'tankEdge', 'tankEdge2', 'dash'
    ].forEach(function (k) { if (k in p) p[k] = '#111111'; });
    p.screen = '#ffffff';
    p.comp = '#f6f6f6';
    p.source = '#f4f4f4';
    p.resistor = '#ededed';
    p.meter = '#f8f8f8';
    p.switch = '#f1f1f1';
    p.rheo = '#eeeeee';
    p.board = '#ffffff';
    p.glass = '#f8f8f8';
    p.block = '#ececec';
    p.weight = '#dedede';
    p.wood = '#eeeeee';
    p.table = '#f5f5f5';
    p.bench = '#f0f0f0';
    p.metal = '#e2e2e2';
    p.metalDark = '#c8c8c8';
    p.spring = '#111111';
    p.object = '#111111';
    p.image = '#111111';
    p.bob = '#111111';
    p.wireGlow = '#ffffff';
    p.string = '#000000';
    p.rope = '#000000';
    p.mute = '#444444';
    return p;
  }

  window.isSchematic = isSchematic;
  window.schematicPalette = makeSchematic;
})();
