// ─── State ──────────────────────────────────────────────────────
const state = {
  elements: [],
  selectedId: null,
  activeTool: 'select',
  zoom: 1,
  panX: 0,
  panY: 0,
  gridVisible: false,
  clipboard: null,
  history: [],
  historyIndex: -1,
  maxHistory: 50,
  idCounter: 0,
};
let updatingProps = false;

// ─── Shapes tools data ──────────────────────────────────────────
const SHAPE_TOOLS = [
  { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: '<rect x="3" y="3" width="12" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'line', label: 'Line', shortcut: 'L', icon: '<line x1="3" y1="15" x2="15" y2="3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { id: 'arrow', label: 'Arrow', shortcut: 'Shift L', icon: '<line x1="3" y1="15" x2="15" y2="3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><polyline points="12,5 16,3 14,7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: '<ellipse cx="9" cy="9" rx="7" ry="6" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'polygon', label: 'Polygon', shortcut: '', icon: '<polygon points="9,2 16,16 2,16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' },
  { id: 'star', label: 'Star', shortcut: '', icon: '<polygon points="9,2 11,7 16,7 12,10 13,16 9,12 5,16 6,10 2,7 7,7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' },
];

const SHAPE_ICONS = {
  rectangle: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>`,
  line: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="20" x2="20" y2="4"/></svg>`,
  arrow: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="20" x2="20" y2="4"/><polyline points="14 7 20 4 17 10"/></svg>`,
  ellipse: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="10" ry="8"/></svg>`,
  polygon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 22 18 2 18"/></svg>`,
  star: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 15 9 22 9 16 14 18 22 12 17 6 22 8 14 2 9 9 9"/></svg>`,
};

// ─── DOM refs ───────────────────────────────────────────────────
const canvas = document.getElementById('canvas');
const world = document.getElementById('world');
const canvasContainer = document.getElementById('canvas-container');
const gridPattern = document.getElementById('grid-pattern');
const dragPreview = document.getElementById('drag-preview');
const layersList = document.getElementById('layersList');

const shapesPopup = document.getElementById('shapesPopup');
const shapesPopupItems = document.getElementById('shapesPopupItems');
const shapesBtn = document.getElementById('shapesBtn');
const selInfo = document.getElementById('selInfo');
const zoomLabel = document.getElementById('zoomLabel');

const propX = document.getElementById('propX');
const propY = document.getElementById('propY');
const propW = document.getElementById('propW');
const propH = document.getElementById('propH');
const propRotation = document.getElementById('propRotation');
const propFill = document.getElementById('propFill');
const propOpacity = document.getElementById('propOpacity');
const propStroke = document.getElementById('propStroke');
const propStrokeWidth = document.getElementById('propStrokeWidth');
const propBorderRadius = document.getElementById('propBorderRadius');
const propTextContent = document.getElementById('propTextContent');
const propFontSize = document.getElementById('propFontSize');
const propFontWeight = document.getElementById('propFontWeight');
const propDeviceType = document.getElementById('propDeviceType');
const flipHBtn = document.getElementById('flipHBtn');
const flipVBtn = document.getElementById('flipVBtn');
const deleteElementBtn = document.getElementById('deleteElementBtn');
const deleteLayer = document.getElementById('deleteLayer');
const propertiesContent = document.getElementById('propertiesContent');

const exportModal = document.getElementById('export-modal');
const exportCode = document.getElementById('exportCode');
const copyExportBtn = document.getElementById('copyExportBtn');
const downloadExportBtn = document.getElementById('downloadExportBtn');

const codeModal = document.getElementById('code-modal');
const codeTextarea = document.getElementById('codeTextarea');
const insertCodeBtn = document.getElementById('insertCodeBtn');
const previewCodeBtn = document.getElementById('previewCodeBtn');
const codePreview = document.getElementById('codePreview');
const codePreviewContainer = document.getElementById('codePreviewContainer');
const codeScaling = document.getElementById('codeScaling');

const devicePicker = document.getElementById('device-picker');
const exportFrameBtn = document.getElementById('exportFrameBtn');
const exportFrameCode = document.getElementById('exportFrameCode');

const DEVICE_PRESETS = {
  desktop: { w: 1440, h: 900, label: 'Desktop 1440×900' },
  tablet:  { w: 768, h: 1024, label: 'Tablet 768×1024' },
  mobile:  { w: 375, h: 812, label: 'Mobile 375×812' },
};

// ─── Helpers ───────────────────────────────────────────────────
function uid() { return `el_${++state.idCounter}`; }

function saveHistory() {
  state.historyIndex++;
  state.history = state.history.slice(0, state.historyIndex);
  const snapshot = JSON.parse(JSON.stringify(state.elements.map(e => ({ ...e, _node: null }))));
  state.history.push(snapshot);
  if (state.history.length > state.maxHistory) {
    state.history.shift();
    state.historyIndex--;
  }
}

function restoreHistory(entries) {
  state.elements.forEach(e => e._node?.remove());
  state.elements = [];
  entries.forEach(data => {
    const el = createElementFromData(data);
    if (el) state.elements.push(el);
  });
  state.selectedId = null;
  renderLayers();
  updateSelectionUI();
  updatePropertiesUI();
}

function undo() {
  if (state.historyIndex > 0) {
    state.historyIndex--;
    restoreHistory(state.history[state.historyIndex]);
  }
}

function redo() {
  if (state.historyIndex < state.history.length - 1) {
    state.historyIndex++;
    restoreHistory(state.history[state.historyIndex]);
  }
}

function findElement(id) { return state.elements.find(e => e.id === id); }
function getSelected() { return state.selectedId ? findElement(state.selectedId) : null; }

function getFrameContentNode(frameEl) {
  return frameEl._node?.querySelector('.frame-content');
}

function getParentNode(el) {
  if (el.parentId) {
    const parent = findElement(el.parentId);
    return parent ? getFrameContentNode(parent) : world;
  }
  return world;
}

function findFrameAt(worldX, worldY) {
  for (let i = state.elements.length - 1; i >= 0; i--) {
    const e = state.elements[i];
    if (e.type === 'frame' && worldX >= e.x && worldY >= e.y && worldX <= e.x + e.w && worldY <= e.y + e.h) {
      return e;
    }
  }
  return null;
}

function getChildren(frameId) {
  return state.elements.filter(e => e.parentId === frameId);
}

function buildTransform(rotation, flipH, flipV) {
  const parts = [];
  if (flipH) parts.push('scaleX(-1)');
  if (flipV) parts.push('scaleY(-1)');
  if (rotation) parts.push(`rotate(${rotation}deg)`);
  return parts.join(' ') || 'none';
}

function updateFrameHeight(frame) {
  const children = getChildren(frame.id);
  let maxBottom = 0;
  children.forEach(child => {
    const b = child.y + child.h;
    if (b > maxBottom) maxBottom = b;
  });
  const targetH = maxBottom + 200;
  if (targetH > frame.h) {
    frame.h = targetH;
    if (frame._node) {
      frame._node.style.height = frame.h + 'px';
      const content = frame._node.querySelector('.frame-content');
      if (content) content.style.height = (frame.h - (frame.deviceType === 'mobile' ? 36 : 28)) + 'px';
    }
  }
  // Expand world to fit all frames
  let worldBottom = 0;
  state.elements.forEach(el => {
    if (el.type === 'frame' || !el.parentId) {
      const b = el.y + el.h;
      if (b > worldBottom) worldBottom = b;
    }
  });
  const worldTarget = worldBottom + 400;
  world.style.minHeight = Math.max(worldTarget, window.innerHeight * 0.5) + 'px';
}

// ─── Create DOM Node from data ─────────────────────────────────
function createElementFromData(data) {
  const div = document.createElement('div');
  div.className = 'canvas-element';
  div.dataset.id = data.id;
  div.style.left = data.x + 'px';
  div.style.top = data.y + 'px';
  div.style.width = data.w + 'px';
  div.style.height = data.h + 'px';
  div.style.transform = buildTransform(data.rotation || 0, data.flipH, data.flipV);

  if (data.type === 'frame') {
    const device = data.deviceType || 'desktop';
    div.classList.add('frame-element', device + '-frame');
    div.style.borderRadius = device === 'mobile' ? '20px' : '12px';
    const chrome = document.createElement('div');
    chrome.className = 'frame-chrome';
    if (device === 'mobile') {
      chrome.innerHTML = `<div class="frame-notch"></div>`;
    } else {
      chrome.innerHTML = `<div class="frame-dot"></div><div class="frame-dot"></div><div class="frame-dot"></div><span class="frame-title">${data.deviceLabel || DEVICE_PRESETS[device].label}</span>`;
    }
    div.appendChild(chrome);
    const content = document.createElement('div');
    content.className = 'frame-content';
    div.appendChild(content);
  }

  if (data.type === 'text') {
    div.classList.add('text-element');
    const content = document.createElement('div');
    content.className = 'text-content';
    content.contentEditable = true;
    content.textContent = data.text || 'Text';
    content.style.fontSize = (data.fontSize || 16) + 'px';
    content.style.fontWeight = data.fontWeight || 400;
    content.style.color = data.fill || '#000';
    div.appendChild(content);
    content.addEventListener('input', () => {
      const el = findElement(data.id);
      if (el) { el.text = content.textContent; markDirty(); }
    });
    content.addEventListener('mousedown', e => e.stopPropagation());
    content.addEventListener('keydown', e => e.stopPropagation());
  } else   if (data.type === 'svg') {
    div.classList.add('svg-element');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${data.w} ${data.h}`);
    let shape;
    if (data.svgType === 'ellipse') {
      shape = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      shape.setAttribute('cx', data.w / 2);
      shape.setAttribute('cy', data.h / 2);
      shape.setAttribute('rx', data.w / 2 - (data.strokeWidth || 0));
      shape.setAttribute('ry', data.h / 2 - (data.strokeWidth || 0));
    } else if (data.svgType === 'polygon') {
      shape = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      shape.setAttribute('points', `${data.w/2},2 ${data.w-2},${data.h-2} 2,${data.h-2}`);
    } else if (data.svgType === 'star') {
      shape = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      const cx = data.w / 2, cy = data.h / 2, r = Math.min(data.w, data.h) / 2 - 2, r2 = r * 0.4;
      const pts = [];
      for (let i = 0; i < 5; i++) {
        const a1 = (i * 2 * Math.PI / 5) - Math.PI / 2;
        const a2 = a1 + Math.PI / 5;
        pts.push(`${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)}`);
        pts.push(`${cx + r2 * Math.cos(a2)},${cy + r2 * Math.sin(a2)}`);
      }
      shape.setAttribute('points', pts.join(' '));
    } else {
      shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      shape.setAttribute('width', data.w - (data.strokeWidth || 0) * 2);
      shape.setAttribute('height', data.h - (data.strokeWidth || 0) * 2);
      shape.setAttribute('x', data.strokeWidth || 0);
      shape.setAttribute('y', data.strokeWidth || 0);
      if (data.borderRadius) shape.setAttribute('rx', data.borderRadius);
      if (data.borderRadius) shape.setAttribute('ry', data.borderRadius);
    }
    shape.setAttribute('fill', data.fill || '#6C5CE7');
    shape.setAttribute('opacity', data.opacity ?? 1);
    shape.setAttribute('stroke', data.stroke || 'none');
    shape.setAttribute('stroke-width', data.strokeWidth || 0);
    svg.appendChild(shape);
    div.appendChild(svg);
  } else if (data.type === 'image') {
    div.classList.add('image-element');
    const img = document.createElement('img');
    img.src = data.src || '';
    img.draggable = false;
    div.appendChild(img);
  } else if (data.type === 'code') {
    div.classList.add('code-element');
    div.style.background = '#f5f5f5';
    div.style.border = '1px solid #ddd';
    div.style.borderRadius = '4px';
    div.style.overflow = 'hidden';
    const iframe = document.createElement('iframe');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    iframe.setAttribute('sandbox', 'allow-scripts');
    div.appendChild(iframe);
    // Write code into iframe after mount
    requestAnimationFrame(() => {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      doc.open();
      doc.write(data.code || '');
      doc.close();
    });
  } else {
    // rectangle
    div.style.background = data.fill || '#6C5CE7';
    div.style.opacity = data.opacity ?? 1;
    div.style.border = (data.strokeWidth || 0) > 0 ? `${data.strokeWidth}px solid ${data.stroke || '#000'}` : 'none';
    div.style.borderRadius = (data.borderRadius || 0) + 'px';
  }

  // resize handles (skip for frame - we'll use custom resize)
  if (data.type !== 'frame') {
    ['nw','n','ne','e','se','s','sw','w'].forEach(dir => {
      const h = document.createElement('div');
      h.className = `resize-handle ${dir}`;
      div.appendChild(h);
    });
  }

  div.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (e.target.closest('.resize-handle') || e.target.closest('.text-content') || e.target.closest('.frame-chrome')) return;
    selectElement(data.id);
    startDrag(e);
  });

  div.addEventListener('dblclick', e => {
    if (data.type === 'text') {
      const tc = div.querySelector('.text-content');
      if (tc) tc.focus();
    }
  });

  const parentNode = getParentNode(data);
  parentNode.appendChild(div);
  return { ...data, _node: div };
}

// ─── Selection ─────────────────────────────────────────────────
function selectElement(id) {
  state.elements.forEach(e => e._node?.classList.remove('selected'));
  state.selectedId = id;
  const el = findElement(id);
  if (el && el._node) el._node.classList.add('selected');
  if (el && el._node) el._node.style.zIndex = Date.now();
  renderLayers();
  updateSelectionUI();
  updatePropertiesUI();
}

function deselectAll() {
  state.elements.forEach(e => e._node?.classList.remove('selected'));
  state.selectedId = null;
  renderLayers();
  updateSelectionUI();
  updatePropertiesUI();
}

function markDirty() {}

// ─── Element Creation (Figma-like click-drag) ──────────────────
function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.round((e.clientX - rect.left) / state.zoom - state.panX),
    y: Math.round((e.clientY - rect.top) / state.zoom - state.panY),
  };
}

function showDragPreview(x, y, w, h) {
  dragPreview.style.left = x + 'px';
  dragPreview.style.top = y + 'px';
  dragPreview.style.width = w + 'px';
  dragPreview.style.height = h + 'px';
  dragPreview.classList.add('visible');
}

function hideDragPreview() {
  dragPreview.classList.remove('visible');
}

let creationDrag = null;

function startCreationDrag(e) {
  const pos = getCanvasPos(e);
  const w = 0, h = 0;
  showDragPreview(pos.x, pos.y, 4, 4);
  creationDrag = {
    startX: pos.x,
    startY: pos.y,
    tool: state.activeTool,
  };
  document.addEventListener('mousemove', onCreationDrag);
  document.addEventListener('mouseup', endCreationDrag);
}

function onCreationDrag(e) {
  if (!creationDrag) return;
  const pos = getCanvasPos(e);
  const x = Math.min(creationDrag.startX, pos.x);
  const y = Math.min(creationDrag.startY, pos.y);
  const w = Math.max(4, Math.abs(pos.x - creationDrag.startX));
  const h = Math.max(4, Math.abs(pos.y - creationDrag.startY));
  creationDrag.w = w;
  creationDrag.h = h;
  creationDrag.finalX = x;
  creationDrag.finalY = y;
  showDragPreview(x, y, w, h);
}

function endCreationDrag(e) {
  document.removeEventListener('mousemove', onCreationDrag);
  document.removeEventListener('mouseup', endCreationDrag);
  if (!creationDrag) return;
  hideDragPreview();

  const pos = getCanvasPos(e);
  const dx = Math.abs(pos.x - creationDrag.startX);
  const dy = Math.abs(pos.y - creationDrag.startY);
  const wasDrag = dx > 5 || dy > 5;

  let x, y, w, h;
  if (wasDrag && creationDrag.finalX !== undefined) {
    x = creationDrag.finalX;
    y = creationDrag.finalY;
    w = Math.max(20, creationDrag.w);
    h = Math.max(20, creationDrag.h);
  } else {
    x = creationDrag.startX - 60;
    y = creationDrag.startY - 50;
    w = 120;
    h = 100;
  }

  const tool = creationDrag.tool;
  creationDrag = null;

  switch (tool) {
    case 'rectangle': addRectangle(x, y, w, h); break;
    case 'ellipse': addEllipse(x, y, w, h); break;
    case 'text': addText(x, y); break;
    case 'line': addLine(x, y, w); break;
    case 'arrow': addLine(x, y, w); break;
    case 'polygon': addElement('svg', x, y, { w: w || 100, h: h || 100, svgType: 'polygon', fill: '#6C5CE7' }); break;
    case 'star': addElement('svg', x, y, { w: w || 100, h: h || 100, svgType: 'star', fill: '#FDCB6E' }); break;
    case 'frame': showDevicePicker(x, y, w, h); break;
    case 'image': promptImage(x, y); break;
    default: break;
  }
}

// ─── Element Factory Functions ─────────────────────────────────
function addElement(type, x, y, opts = {}) {
  // Auto-parent to frame if inside one
  let parentId = opts.parentId || null;
  if (!parentId && type !== 'frame') {
    const frame = findFrameAt(x + (opts.w || 120) / 2, y + (opts.h || 100) / 2);
    if (frame) {
      parentId = frame.id;
      x -= frame.x;
      y -= frame.y;
    }
  }

  const data = {
    id: uid(),
    type,
    x, y,
    w: opts.w || 120,
    h: opts.h || 100,
    fill: opts.fill || '#6C5CE7',
    opacity: opts.opacity ?? 1,
    stroke: opts.stroke || '',
    strokeWidth: opts.strokeWidth || 0,
    borderRadius: opts.borderRadius || 0,
    rotation: opts.rotation || 0,
    flipH: opts.flipH || false,
    flipV: opts.flipV || false,
    text: opts.text || 'Text',
    fontSize: opts.fontSize || 16,
    fontWeight: opts.fontWeight || 400,
    svgType: opts.svgType || null,
    src: opts.src || '',
    code: opts.code || '',
    deviceType: opts.deviceType || null,
    deviceLabel: opts.deviceLabel || null,
    parentId,
  };
  const el = createElementFromData(data);
  if (el) {
    state.elements.push(el);
    if (parentId) {
      const parent = findElement(parentId);
      if (parent) updateFrameHeight(parent);
    }
    if (type === 'frame') updateFrameHeight(el);
    saveHistory();
    selectElement(el.id);
  }
}

function addRectangle(x, y, w, h) {
  addElement('rectangle', x, y, { w: w || 120, h: h || 100 });
}
function addEllipse(x, y, w, h) {
  addElement('svg', x, y, { w: w || 120, h: h || 100, svgType: 'ellipse', fill: '#A29BFE' });
}
function addText(x, y) {
  addElement('text', x, y, { w: 140, h: 36, fill: '#000', text: 'Edit me' });
}
function addLine(x, y, w) {
  addElement('rectangle', x, y, { w: w || 120, h: 2, fill: '#000', borderRadius: 1 });
}
function addFrame(x, y, w, h, deviceType) {
  const preset = DEVICE_PRESETS[deviceType] || DEVICE_PRESETS.desktop;
  addElement('frame', x, y, {
    w: w || preset.w,
    h: h || preset.h,
    fill: 'transparent',
    stroke: '#6C5CE7',
    strokeWidth: 2,
    borderRadius: 12,
    deviceType,
    deviceLabel: preset.label,
  });
}
function promptImage(x, y) {
  const src = prompt('Enter image URL:');
  if (src) addElement('image', x, y, { w: 200, h: 200, src });
}

// ─── Device Picker ─────────────────────────────────────────────
let pendingFrame = null;

function showDevicePicker(x, y, w, h) {
  pendingFrame = { x, y, w, h };
  const btn = document.querySelector('[data-tool="frame"]');
  const brect = btn.getBoundingClientRect();
  devicePicker.style.left = brect.left + 'px';
  devicePicker.style.top = (brect.bottom + 4) + 'px';
  devicePicker.classList.remove('hidden');
}

document.querySelectorAll('.device-option').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('.device-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    devicePicker.classList.add('hidden');
    if (pendingFrame) {
      const device = opt.dataset.device;
      const preset = DEVICE_PRESETS[device];
      const w = pendingFrame.w > 20 ? pendingFrame.w : preset.w;
      const h = pendingFrame.h > 20 ? pendingFrame.h : preset.h;
      addFrame(pendingFrame.x, pendingFrame.y, w, h, device);
      pendingFrame = null;
    }
  });
});

document.addEventListener('mousedown', e => {
  if (!devicePicker.classList.contains('hidden') && !e.target.closest('.device-option') && !e.target.closest('[data-tool="frame"]')) {
    devicePicker.classList.add('hidden');
    pendingFrame = null;
  }
});

// ─── Drag ──────────────────────────────────────────────────────
let dragState = null;

function getWorldPos(el) {
  if (el.parentId) {
    const parent = findElement(el.parentId);
    if (parent) return { x: el.x + parent.x, y: el.y + parent.y };
  }
  return { x: el.x, y: el.y };
}

function startDrag(e) {
  const el = getSelected();
  if (!el || !el._node) return;
  const worldPos = getWorldPos(el);
  dragState = {
    el, node: el._node,
    startX: e.clientX, startY: e.clientY,
    origWorldX: worldPos.x, origWorldY: worldPos.y,
    origX: el.x, origY: el.y,
    parentId: el.parentId,
    scale: state.zoom,
  };
  document.addEventListener('mousemove', onDrag);
  document.addEventListener('mouseup', endDrag);
}

function onDrag(e) {
  if (!dragState) return;
  const dx = (e.clientX - dragState.startX) / dragState.scale;
  const dy = (e.clientY - dragState.startY) / dragState.scale;
  let newWorldX = dragState.origWorldX + dx;
  let newWorldY = dragState.origWorldY + dy;

  if (dragState.parentId) {
    const parent = findElement(dragState.parentId);
    if (parent) {
      dragState.el.x = Math.round(newWorldX - parent.x);
      dragState.el.y = Math.round(newWorldY - parent.y);
    }
  } else {
    dragState.el.x = Math.round(newWorldX);
    dragState.el.y = Math.round(newWorldY);
  }
  dragState.node.style.left = dragState.el.x + 'px';
  dragState.node.style.top = dragState.el.y + 'px';
  updatePropertiesUI();
  updateSelectionUI();
}

function endDrag() {
  if (dragState) {
    if (dragState.parentId) {
      const parent = findElement(dragState.parentId);
      if (parent) updateFrameHeight(parent);
    }
    saveHistory();
  }
  dragState = null;
  document.removeEventListener('mousemove', onDrag);
  document.removeEventListener('mouseup', endDrag);
}

// ─── Resize ────────────────────────────────────────────────────
let resizeState = null;

function startResize(e, dir) {
  e.stopPropagation();
  const el = getSelected();
  if (!el || !el._node) return;
  const rect = canvas.getBoundingClientRect();
  resizeState = {
    el, node: el._node, dir,
    startX: e.clientX, startY: e.clientY,
    origX: el.x, origY: el.y,
    origW: el.w, origH: el.h,
    rect, scale: state.zoom,
  };
  document.addEventListener('mousemove', onResize);
  document.addEventListener('mouseup', endResize);
}

function onResize(e) {
  if (!resizeState) return;
  const { el, node, dir, startX, startY, origX, origY, origW, origH, scale } = resizeState;
  const dx = (e.clientX - startX) / scale;
  const dy = (e.clientY - startY) / scale;
  let newX = origX, newY = origY, newW = origW, newH = origH;
  if (dir.includes('e')) newW = Math.max(20, origW + dx);
  if (dir.includes('w')) { newW = Math.max(20, origW - dx); newX = origX + origW - newW; }
  if (dir.includes('s')) newH = Math.max(20, origH + dy);
  if (dir.includes('n')) { newH = Math.max(20, origH - dy); newY = origY + origH - newH; }
  el.x = Math.round(newX); el.y = Math.round(newY);
  el.w = Math.round(newW); el.h = Math.round(newH);
  node.style.left = el.x + 'px'; node.style.top = el.y + 'px';
  node.style.width = el.w + 'px'; node.style.height = el.h + 'px';
  const svg = node.querySelector('svg');
  if (svg) { svg.setAttribute('viewBox', `0 0 ${el.w} ${el.h}`); updateSvgShape(el); }
  updatePropertiesUI();
  updateSelectionUI();
}

function endResize() {
  if (resizeState) {
    if (resizeState.el.parentId) {
      const parent = findElement(resizeState.el.parentId);
      if (parent) updateFrameHeight(parent);
    }
    saveHistory();
  }
  resizeState = null;
  document.removeEventListener('mousemove', onResize);
  document.removeEventListener('mouseup', endResize);
}

// ─── Properties UI ─────────────────────────────────────────────
function updatePropertiesUI() {
  const el = getSelected();
  const propEmpty = propertiesContent.querySelector('.prop-empty');
  const allSections = propertiesContent.querySelectorAll('.prop-section');
  const textSection = propertiesContent.querySelector('.text-props');
  const frameSection = propertiesContent.querySelector('.frame-props');

  if (!el) {
    allSections.forEach(s => s.style.display = 'none');
    if (propEmpty) propEmpty.style.display = 'block';
    deleteElementBtn.style.display = 'none';
    return;
  }
  allSections.forEach(s => s.style.display = '');
  if (propEmpty) propEmpty.style.display = 'none';
  deleteElementBtn.style.display = '';

  if (textSection) textSection.style.display = el.type === 'text' ? '' : 'none';
  if (frameSection) frameSection.style.display = el.type === 'frame' ? '' : 'none';

  updatingProps = true;
  propX.value = el.x;
  propY.value = el.y;
  propW.value = el.w;
  propH.value = el.h;
  propRotation.value = el.rotation || 0;
  propFill.value = el.fill || '#6C5CE7';
  propOpacity.value = el.opacity ?? 1;
  propStroke.value = el.stroke || '#000000';
  propStrokeWidth.value = el.strokeWidth || 0;
  propBorderRadius.value = el.borderRadius || 0;
  propTextContent.value = el.text || '';
  propFontSize.value = el.fontSize || 16;
  propFontWeight.value = el.fontWeight || 400;
  if (el.type === 'frame') propDeviceType.value = el.deviceType || 'desktop';
  updatingProps = false;
}

function updateSelectionUI() {
  const el = getSelected();
  if (el) {
    const worldPos = getWorldPos(el);
    const parentInfo = el.parentId ? ` [in ${NAMES.frame}]` : '';
    selInfo.textContent = `${el.type.charAt(0).toUpperCase() + el.type.slice(1)} — (${el.x}, ${el.y}) ${el.w}×${el.h}${parentInfo}`;
  } else {
    selInfo.textContent = 'No selection';
  }
}

function updateSvgShape(el) {
  if (el.type !== 'svg') return;
  const svg = el._node?.querySelector('svg');
  if (!svg) return;
  if (!svg.viewBox) svg.setAttribute('viewBox', `0 0 ${el.w} ${el.h}`);
  const shape = svg.querySelector('rect,ellipse,polygon');
  if (!shape) return;
  const tag = shape.tagName.toLowerCase();
  if (tag === 'ellipse') {
    shape.setAttribute('cx', el.w / 2);
    shape.setAttribute('cy', el.h / 2);
    shape.setAttribute('rx', Math.max(0, el.w / 2 - (el.strokeWidth || 0)));
    shape.setAttribute('ry', Math.max(0, el.h / 2 - (el.strokeWidth || 0)));
  } else if (tag === 'polygon' && el.svgType === 'polygon') {
    shape.setAttribute('points', `${el.w/2},2 ${el.w-2},${el.h-2} 2,${el.h-2}`);
  } else if (tag === 'polygon' && el.svgType === 'star') {
    const cx = el.w / 2, cy = el.h / 2, r = Math.min(el.w, el.h) / 2 - 2, r2 = r * 0.4;
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI / 5) - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      pts.push(`${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)}`);
      pts.push(`${cx + r2 * Math.cos(a2)},${cy + r2 * Math.sin(a2)}`);
    }
    shape.setAttribute('points', pts.join(' '));
  } else {
    shape.setAttribute('width', Math.max(0, el.w - (el.strokeWidth || 0) * 2));
    shape.setAttribute('height', Math.max(0, el.h - (el.strokeWidth || 0) * 2));
    shape.setAttribute('rx', el.borderRadius || 0);
    shape.setAttribute('ry', el.borderRadius || 0);
  }
}

function applyStyle(el) {
  if (el.type === 'text') {
    const tc = el._node?.querySelector('.text-content');
    if (tc) tc.style.color = el.fill || '#000';
  } else if (el.type === 'svg') {
    const shape = el._node?.querySelector('rect,ellipse');
    if (shape) shape.setAttribute('fill', el.fill || '#6C5CE7');
  } else if (el.type === 'frame') {
    // frame fill is applied via border
  } else {
    el._node.style.background = el.fill || '#6C5CE7';
  }
}

function applyStroke(el) {
  if (el.type === 'svg') {
    const shape = el._node?.querySelector('rect,ellipse');
    if (shape) {
      shape.setAttribute('stroke', el.stroke || 'none');
      shape.setAttribute('stroke-width', el.strokeWidth || 0);
    }
  } else if (el.type !== 'frame') {
    el._node.style.border = (el.strokeWidth || 0) > 0
      ? `${el.strokeWidth}px solid ${el.stroke || '#000'}`
      : 'none';
  }
}

function bindProperties() {
  const fields = [
    { el: propX, key: 'x', transform: v => Math.round(Number(v)), apply: (el, v) => { el._node.style.left = v + 'px'; } },
    { el: propY, key: 'y', transform: v => Math.round(Number(v)), apply: (el, v) => { el._node.style.top = v + 'px'; } },
    { el: propW, key: 'w', transform: v => Math.max(1, Math.round(Number(v))), apply: (el, v) => { el._node.style.width = v + 'px'; updateSvgShape(el); } },
    { el: propH, key: 'h', transform: v => Math.max(1, Math.round(Number(v))), apply: (el, v) => { el._node.style.height = v + 'px'; updateSvgShape(el); } },
    { el: propRotation, key: 'rotation', transform: v => Number(v) || 0, apply: (el, v) => { el._node.style.transform = buildTransform(v, el.flipH, el.flipV); } },
    { el: propFill, key: 'fill', transform: v => v, apply: () => { const s = getSelected(); if (s) { applyStyle(s); } } },
    { el: propOpacity, key: 'opacity', transform: v => Math.max(0, Math.min(1, Number(v))), apply: (el, v) => { el._node.style.opacity = v; } },
    { el: propStroke, key: 'stroke', transform: v => v, apply: () => { const s = getSelected(); if (s) applyStroke(s); } },
    { el: propStrokeWidth, key: 'strokeWidth', transform: v => Math.max(0, Number(v)), apply: () => { const s = getSelected(); if (s) applyStroke(s); } },
    { el: propBorderRadius, key: 'borderRadius', transform: v => Math.max(0, Number(v)), apply: (el, v) => { el._node.style.borderRadius = v + 'px'; updateSvgShape(el); } },
    { el: propTextContent, key: 'text', transform: v => v, apply: (el, v) => { const tc = el._node?.querySelector('.text-content'); if (tc) tc.textContent = v; } },
    { el: propFontSize, key: 'fontSize', transform: v => Math.max(8, Number(v)), apply: (el, v) => { const tc = el._node?.querySelector('.text-content'); if (tc) tc.style.fontSize = v + 'px'; } },
    { el: propFontWeight, key: 'fontWeight', transform: v => v, apply: (el, v) => { const tc = el._node?.querySelector('.text-content'); if (tc) tc.style.fontWeight = v; } },
    { el: propDeviceType, key: 'deviceType', transform: v => v, apply: (el, v) => { updateFrameDevice(el, v); } },
  ];

  fields.forEach(({ el: fieldEl, key, transform, apply }) => {
    fieldEl.addEventListener('input', () => {
      if (updatingProps) return;
      const sel = getSelected();
      if (!sel) return;
      const val = transform(fieldEl.value);
      sel[key] = val;
      apply(sel, val);
      updateSelectionUI();
    });
    fieldEl.addEventListener('change', () => {
      if (updatingProps) return;
      const sel = getSelected();
      if (sel && sel.parentId) {
        const parent = findElement(sel.parentId);
        if (parent) updateFrameHeight(parent);
      }
      saveHistory();
    });
  });
}

function updateFrameDevice(el, deviceType) {
  if (el.type !== 'frame') return;
  const preset = DEVICE_PRESETS[deviceType] || DEVICE_PRESETS.desktop;
  el.deviceType = deviceType;
  el.deviceLabel = preset.label;
  el.w = preset.w;
  el.h = preset.h;
  const node = el._node;
  if (!node) return;
  node.style.width = preset.w + 'px';
  node.style.height = preset.h + 'px';
  node.className = 'canvas-element frame-element ' + deviceType + '-frame';
  node.style.borderRadius = deviceType === 'mobile' ? '20px' : '12px';
  const chrome = node.querySelector('.frame-chrome');
  if (chrome) {
    if (deviceType === 'mobile') {
      chrome.innerHTML = `<div class="frame-notch"></div>`;
    } else {
      chrome.innerHTML = `<div class="frame-dot"></div><div class="frame-dot"></div><div class="frame-dot"></div><span class="frame-title">${preset.label}</span>`;
    }
  }
  updateFrameHeight(el);
  updatePropertiesUI();
}

// ─── Layers ────────────────────────────────────────────────────
const ICONS = {
  frame: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>`,
  rectangle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>`,
  svg: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="12" cy="12" rx="10" ry="8"/></svg>`,
  text: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
  image: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
  code: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
};
const NAMES = { frame: 'Frame', rectangle: 'Rectangle', svg: 'Ellipse', text: 'Text', image: 'Image', code: 'Code' };

function renderLayerItem(e, depth = 0) {
  const item = document.createElement('div');
  item.className = 'layer-item' + (e.id === state.selectedId ? ' active' : '');
  item.dataset.id = e.id;
  item.style.paddingLeft = (10 + depth * 16) + 'px';
  const label = e.text ? e.text.slice(0, 18) + (e.text.length > 18 ? '…' : '') : (NAMES[e.type] || e.type);
  const expandIcon = e.type === 'frame' && getChildren(e.id).length > 0
    ? '<span style="margin-right:2px;font-size:10px;opacity:0.5">▾</span>'
    : '';
  item.innerHTML = `<span class="layer-icon">${ICONS[e.type] || ''}</span>${expandIcon}<span>${label}</span>`;
  item.addEventListener('mousedown', e2 => { e2.stopPropagation(); selectElement(e.id); });
  return item;
}

function renderLayers() {
  layersList.innerHTML = '';
  const top = state.elements.filter(e => !e.parentId);
  if (top.length === 0) {
    layersList.innerHTML = '<div class="layer-empty">No layers yet</div>';
    return;
  }
  for (let i = top.length - 1; i >= 0; i--) {
    const e = top[i];
    layersList.appendChild(renderLayerItem(e, 0));
    if (e.type === 'frame') {
      const children = getChildren(e.id);
      for (let j = children.length - 1; j >= 0; j--) {
        layersList.appendChild(renderLayerItem(children[j], 1));
      }
    }
  }
}

// ─── Delete ────────────────────────────────────────────────────
function deleteSelected() {
  const el = getSelected();
  if (!el) return;
  // Delete children if frame
  if (el.type === 'frame') {
    getChildren(el.id).forEach(child => {
      child._node?.remove();
      state.elements = state.elements.filter(e => e.id !== child.id);
    });
  }
  el._node?.remove();
  state.elements = state.elements.filter(e => e.id !== el.id);
  state.selectedId = null;
  // Recalculate world size after deletion
  state.elements.forEach(e => { if (e.type === 'frame') updateFrameHeight(e); });
  saveHistory();
  renderLayers();
  updateSelectionUI();
  updatePropertiesUI();
}

// ─── Export ────────────────────────────────────────────────────
function escapeXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getExportElements(scope) {
  if (scope === 'selected' && state.selectedId) {
    const el = getSelected();
    return el ? [el] : [];
  }
  if (scope === 'frame') {
    const sel = getSelected();
    const frame = (sel && sel.type === 'frame') ? sel : state.elements.find(e => e.type === 'frame');
    if (!frame) return [];
    const children = getChildren(frame.id);
    return [frame, ...children];
  }
  return state.elements;
}

function getExportX(el, refX) { return el.parentId ? el.x : el.x - refX; }
function getExportY(el, refY) { return el.parentId ? el.y : el.y - refY; }

function exportToSVG(elements) {
  if (elements.length === 0) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>';
  const frame = elements.find(e => e.type === 'frame');
  const refX = frame ? frame.x : 0;
  const refY = frame ? frame.y : 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  elements.forEach(el => {
    if (el.type === 'frame') return;
    const ex = getExportX(el, refX);
    const ey = getExportY(el, refY);
    minX = Math.min(minX, ex);
    minY = Math.min(minY, ey);
    maxX = Math.max(maxX, ex + el.w);
    maxY = Math.max(maxY, ey + el.h);
  });
  let svgContent = elements.map(el => {
    if (el.type === 'frame') return '';
    const ex = getExportX(el, refX);
    const ey = getExportY(el, refY);
    const rot = el.rotation ? ` transform="rotate(${el.rotation} ${ex + el.w/2} ${ey + el.h/2})"` : '';
    if (el.type === 'text') {
      return `<text x="${ex}" y="${ey + (el.fontSize || 16)}" font-family="system-ui, sans-serif" font-size="${el.fontSize || 16}" font-weight="${el.fontWeight || 400}" fill="${el.fill || '#000'}"${rot}>${escapeXml(el.text || '')}</text>`;
    }
    if (el.type === 'svg') {
      return `<ellipse cx="${ex + el.w/2}" cy="${ey + el.h/2}" rx="${el.w/2 - (el.strokeWidth||0)}" ry="${el.h/2 - (el.strokeWidth||0)}" fill="${el.fill || '#6C5CE7'}" opacity="${el.opacity ?? 1}"${el.stroke ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth||0}"` : ''}${rot} />`;
    }
    if (el.type === 'image') {
      return `<image x="${ex}" y="${ey}" width="${el.w}" height="${el.h}" href="${el.src || ''}"${rot} />`;
    }
    return `<rect x="${ex + (el.strokeWidth||0)}" y="${ey + (el.strokeWidth||0)}" width="${el.w - (el.strokeWidth||0)*2}" height="${el.h - (el.strokeWidth||0)*2}" rx="${el.borderRadius||0}" fill="${el.fill || '#6C5CE7'}" opacity="${el.opacity ?? 1}"${el.stroke ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth||0}"` : ''}${rot} />`;
  }).filter(Boolean).join('\n    ');
  const pad = 20;
  const vw = Math.ceil(maxX - minX + pad * 2);
  const vh = Math.ceil(maxY - minY + pad * 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${Math.floor(minX - pad)} ${Math.floor(minY - pad)} ${vw} ${vh}" width="${vw}" height="${vh}">\n  <g>\n    ${svgContent}\n  </g>\n</svg>`;
}

function exportToHTML(elements) {
  if (elements.length === 0) return '<!DOCTYPE html><html><body></body></html>';
  const frame = elements.find(e => e.type === 'frame');
  let css = '', body = '';
  let idx = 0;
  const refX = frame ? frame.x : 0;
  const refY = frame ? frame.y : 0;

  elements.forEach(el => {
    if (el.type === 'frame') return;
    const cls = `e${idx++}`;
    const rx = getExportX(el, refX);
    const ry = getExportY(el, refY);
    const rot = el.rotation ? ` transform: rotate(${el.rotation}deg);` : '';
    if (el.type === 'text') {
      css += `.${cls}{position:absolute;left:${rx}px;top:${ry}px;font-family:system-ui,sans-serif;font-size:${el.fontSize||16}px;font-weight:${el.fontWeight||400};color:${el.fill||'#000'};${rot}}\n`;
      body += `  <div class="${cls}">${escapeXml(el.text||'')}</div>\n`;
    } else if (el.type === 'svg') {
      css += `.${cls}{position:absolute;left:${rx}px;top:${ry}px;width:${el.w}px;height:${el.h}px;opacity:${el.opacity??1};${rot}}\n`;
      const shape = el._node?.querySelector('svg');
      body += `  <div class="${cls}">${shape ? shape.outerHTML : ''}</div>\n`;
    } else if (el.type === 'image') {
      css += `.${cls}{position:absolute;left:${rx}px;top:${ry}px;width:${el.w}px;height:${el.h}px;${rot}}\n.${cls} img{width:100%;height:100%;object-fit:cover;}\n`;
      body += `  <div class="${cls}"><img src="${el.src||''}" alt=""></div>\n`;
    } else {
      const bg = el.fill && el.fill !== 'transparent' ? `background:${el.fill};` : '';
      css += `.${cls}{position:absolute;left:${rx}px;top:${ry}px;width:${el.w}px;height:${el.h}px;border-radius:${el.borderRadius||0}px;opacity:${el.opacity??1};${bg}${el.stroke?`border:${el.strokeWidth}px solid ${el.stroke};`:''}${rot}}\n`;
      body += `  <div class="${cls}"></div>\n`;
    }
  });

  const viewW = frame ? frame.w : 1200;
  const viewH = frame ? frame.h : 800;
  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>EzWeb Export</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{width:${viewW}px;height:${viewH}px;overflow:hidden;position:relative;}
${css}
  </style>
</head>
<body>
${body}</body>
</html>`;
}

function exportToReact(elements) {
  if (elements.length === 0) return '// No elements';
  let comps = [];
  elements.forEach(el => {
    if (el.type === 'frame') return;
    const style = { position:'absolute', left:`${el.x}px`, top:`${el.y}px`, width:`${el.w}px`, height:`${el.h}px`, opacity:el.opacity??1 };
    if (el.rotation) style.transform = `rotate(${el.rotation}deg)`;
    if (el.type === 'text') {
      style.fontFamily = 'system-ui,sans-serif';
      style.fontSize = `${el.fontSize||16}px`;
      style.fontWeight = el.fontWeight||400;
      style.color = el.fill||'#000';
      comps.push(`      <div style={${JSON.stringify(style).replace(/"(\w+)":/g,'$1:')}}>${(el.text||'').replace(/"/g,'\\"')}</div>`);
    } else if (el.type === 'svg') {
      comps.push(`      <div style={${JSON.stringify(style).replace(/"(\w+)":/g,'$1:')}} dangerouslySetInnerHTML={{__html:'<svg viewBox="0 0 ${el.w} ${el.h}"><${el.svgType==='ellipse'?'ellipse':'rect'} ... /></svg>'}} />`);
    } else if (el.type === 'image') {
      comps.push(`      <div style={${JSON.stringify(style).replace(/"(\w+)":/g,'$1:')}}><img src="${el.src||''}" alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} /></div>`);
    } else {
      if (el.fill && el.fill !== 'transparent') style.background = el.fill;
      if (el.borderRadius) style.borderRadius = `${el.borderRadius}px`;
      if (el.stroke) style.border = `${el.strokeWidth}px solid ${el.stroke}`;
      comps.push(`      <div style={${JSON.stringify(style).replace(/"(\w+)":/g,'$1:')}} />`);
    }
  });
  return `import React from 'react';\n\nexport default function Design() {\n  return (\n    <div style={{position:'relative',width:'100vw',height:'100vh',overflow:'hidden'}}>\n${comps.join('\n')}\n    </div>\n  );\n}`;
}

function exportToJSX(elements) {
  // similar to React but for JSX
  return exportToReact(elements).replace('import React from \'react\';\n\n', '/** @jsx h */\nimport { h } from \'preact\';\n\n');
}

// ─── Code Insertion ─────────────────────────────────────────────
let currentCodeType = 'html';
let codeInsertPending = false;

function openCodeModal() {
  codeTextarea.value = '';
  codePreviewContainer.classList.add('hidden');
  codeInsertPending = true;
  document.querySelectorAll('.code-tab').forEach((t,i) => {
    t.classList.toggle('active', i === 0);
  });
  currentCodeType = 'html';
  codeModal.classList.remove('hidden');
}

function insertCode() {
  const code = codeTextarea.value.trim();
  if (!code) return;
  const centerX = Math.round(600 - 150);
  const centerY = Math.round(400 - 150);
  const responsive = codeScaling.checked;
  addElement('code', centerX, centerY, {
    w: 400,
    h: 400,
    code,
    fill: '#f5f5f5',
    responsive,
  });
  codeModal.classList.add('hidden');
}

// ─── Init ───────────────────────────────────────────────────────
function init() {
  // Tool buttons
  document.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tool === 'code') {
        openCodeModal();
        return;
      }
      document.querySelectorAll('[data-tool]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeTool = btn.dataset.tool;
      canvas.style.cursor = state.activeTool === 'select' ? 'default' : 'crosshair';
    });
  });

  // Shapes popup
  function renderShapesPopup() {
    shapesPopupItems.innerHTML = '';
    SHAPE_TOOLS.forEach((tool, i) => {
      if (tool.id === 'image') return; // handled separately
      const item = document.createElement('div');
      item.className = 'popup-item' + (state.activeTool === tool.id ? ' active' : '');
      item.dataset.tool = tool.id;
      item.innerHTML = `
        <span class="popup-check">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </span>
        <span class="popup-icon">${SHAPE_ICONS[tool.id] || ''}</span>
        <span class="popup-label">${tool.label}</span>
        ${tool.shortcut ? `<span class="popup-shortcut">${tool.shortcut}</span>` : ''}
      `;
      item.addEventListener('click', () => {
        selectShapeTool(tool.id);
      });
      shapesPopupItems.appendChild(item);
      // Divider after Star (before Image)
      if (tool.id === 'star') {
        const div = document.createElement('div');
        div.className = 'popup-divider';
        shapesPopupItems.appendChild(div);
        // Image item
        const imgItem = document.createElement('div');
        imgItem.className = 'popup-item' + (state.activeTool === 'image' ? ' active' : '');
        imgItem.dataset.tool = 'image';
        imgItem.innerHTML = `
          <span class="popup-check">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
          <span class="popup-icon">${SHAPE_ICONS.image || ''}</span>
          <span class="popup-label">Image / Video...</span>
          <span class="popup-shortcut">Ctrl+Shift+K</span>
        `;
        imgItem.addEventListener('click', () => {
          selectShapeTool('image');
        });
        shapesPopupItems.appendChild(imgItem);
      }
    });
  }

  function selectShapeTool(toolId) {
    hideShapesPopup();
    state.activeTool = toolId;
    canvas.style.cursor = 'crosshair';
    // Remove active from data-tool buttons
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.remove('active'));
  }

  function showShapesPopup() {
    renderShapesPopup();
    const rect = shapesBtn.getBoundingClientRect();
    shapesPopup.style.left = rect.left + 'px';
    shapesPopup.style.top = (rect.bottom + 4) + 'px';
    shapesPopup.classList.remove('hidden');
  }

  function hideShapesPopup() {
    shapesPopup.classList.add('hidden');
  }

  shapesBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (shapesPopup.classList.contains('hidden')) {
      showShapesPopup();
    } else {
      hideShapesPopup();
    }
  });

  document.addEventListener('mousedown', e => {
    if (!shapesPopup.classList.contains('hidden') && !e.target.closest('#shapesPopup') && e.target !== shapesBtn) {
      hideShapesPopup();
    }
  });

  // Right-click pan
  let panState = null;

  function updateWorldTransform() {
    world.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
  }

  canvasContainer.addEventListener('mousedown', e => {
    if (e.button === 2) {
      e.preventDefault();
      panState = { startX: e.clientX, startY: e.clientY, panX: state.panX, panY: state.panY };
      canvasContainer.classList.add('panning');
      document.addEventListener('mousemove', onPan);
      document.addEventListener('mouseup', endPan);
    }
  });

  canvasContainer.addEventListener('contextmenu', e => e.preventDefault());

  function onPan(e) {
    if (!panState) return;
    state.panX = panState.panX + (e.clientX - panState.startX) / state.zoom;
    state.panY = panState.panY + (e.clientY - panState.startY) / state.zoom;
    updateWorldTransform();
  }

  function endPan() {
    panState = null;
    canvasContainer.classList.remove('panning');
    document.removeEventListener('mousemove', onPan);
    document.removeEventListener('mouseup', endPan);
  }

  // Canvas left-click for creation/selection
  canvas.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (e.target !== canvas && e.target !== world && !e.target.closest('#grid-pattern') && !e.target.closest('#drag-preview')) return;
    if (state.activeTool === 'select') { deselectAll(); return; }
    startCreationDrag(e);
  });

  // Resize handles
  document.addEventListener('mousedown', e => {
    const handle = e.target.closest('.resize-handle');
    if (handle) {
      const el = getSelected();
      if (el) startResize(e, handle.className.split(' ')[1]);
    }
  });

  // Delete
  deleteElementBtn.addEventListener('click', deleteSelected);
  deleteLayer.addEventListener('click', deleteSelected);

  // Flip
  function applyFlip(el, axis) {
    if (!el) return;
    if (axis === 'h') el.flipH = !el.flipH;
    if (axis === 'v') el.flipV = !el.flipV;
    el._node.style.transform = buildTransform(el.rotation || 0, el.flipH, el.flipV);
    saveHistory();
  }

  flipHBtn.addEventListener('click', () => applyFlip(getSelected(), 'h'));
  flipVBtn.addEventListener('click', () => applyFlip(getSelected(), 'v'));

  // Grid
  document.getElementById('toggleGrid').addEventListener('click', () => {
    state.gridVisible = !state.gridVisible;
    gridPattern.classList.toggle('visible', state.gridVisible);
  });

  // Export modal
  document.getElementById('exportBtn').addEventListener('click', () => {
    exportModal.classList.remove('hidden');
    updateExportPreview();
  });
  exportModal.querySelector('.modal-close').addEventListener('click', () => exportModal.classList.add('hidden'));
  exportModal.querySelector('.modal-backdrop').addEventListener('click', () => exportModal.classList.add('hidden'));

  document.querySelectorAll('.export-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.export-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentExportFormat = tab.dataset.format;
      updateExportPreview();
    });
  });

  document.querySelectorAll('input[name="exportScope"]').forEach(radio => {
    radio.addEventListener('change', updateExportPreview);
  });

  copyExportBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportCode.textContent);
      copyExportBtn.textContent = 'Copied!';
      setTimeout(() => { copyExportBtn.textContent = 'Copy'; }, 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = exportCode.textContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      copyExportBtn.textContent = 'Copied!';
      setTimeout(() => { copyExportBtn.textContent = 'Copy'; }, 2000);
    }
  });

  downloadExportBtn.addEventListener('click', () => {
    const code = exportCode.textContent;
    const format = currentExportFormat;
    const exts = { svg: 'svg', html: 'html', react: 'jsx', jsx: 'jsx' };
    const ext = exts[format] || 'txt';
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `export.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Frame export
  exportFrameBtn.addEventListener('click', () => {
    const el = getSelected();
    if (el && el.type === 'frame') {
      const html = exportToHTML([el]);
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'page.html';
      a.click();
      URL.revokeObjectURL(url);
    }
  });

  exportFrameCode.addEventListener('click', () => {
    const el = getSelected();
    if (el && el.type === 'frame') {
      const html = exportToHTML([el]);
      exportCode.textContent = html;
      exportModal.classList.remove('hidden');
      document.querySelectorAll('.export-tab').forEach(t => t.classList.remove('active'));
      document.querySelector('[data-format="html"]').classList.add('active');
      currentExportFormat = 'html';
    }
  });

  // Code modal
  codeModal.querySelector('.modal-close').addEventListener('click', () => codeModal.classList.add('hidden'));
  codeModal.querySelector('.modal-backdrop').addEventListener('click', () => codeModal.classList.add('hidden'));

  document.querySelectorAll('.code-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.code-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentCodeType = tab.dataset.codeType;
    });
  });

  insertCodeBtn.addEventListener('click', insertCode);

  previewCodeBtn.addEventListener('click', () => {
    const code = codeTextarea.value.trim();
    if (!code) return;
    codePreviewContainer.classList.remove('hidden');
    const doc = codePreview.contentDocument || codePreview.contentWindow.document;
    doc.open();
    doc.write(code);
    doc.close();
  });

  // Undo/Redo
  document.getElementById('undoBtn').addEventListener('click', undo);
  document.getElementById('redoBtn').addEventListener('click', redo);

  // Zoom
  document.getElementById('zoomIn').addEventListener('click', () => {
    state.zoom = Math.min(3, state.zoom + 0.1);
    applyZoom();
  });
  document.getElementById('zoomOut').addEventListener('click', () => {
    state.zoom = Math.max(0.1, state.zoom - 0.1);
    applyZoom();
  });
  document.getElementById('fitView').addEventListener('click', () => {
    state.zoom = 1;
    applyZoom();
  });

  function applyZoom() {
    updateWorldTransform();
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.target.closest('.text-content') || e.target.closest('input,select,textarea,iframe')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); e.preventDefault(); }
    if (e.ctrlKey && e.key === 'z' && !e.shiftKey) { undo(); e.preventDefault(); }
    if ((e.ctrlKey && e.key === 'z' && e.shiftKey) || (e.ctrlKey && e.key === 'Z') || (e.ctrlKey && e.key === 'y')) { redo(); e.preventDefault(); }
    const toolKeys = { v: 'select', r: 'rectangle', o: 'ellipse', t: 'text', l: 'line', f: 'frame', i: 'image' };
    if (toolKeys[e.key]) {
      document.querySelectorAll('[data-tool]').forEach(b => b.classList.remove('active'));
      state.activeTool = toolKeys[e.key];
      canvas.style.cursor = state.activeTool === 'select' ? 'default' : 'crosshair';
      const btn = document.querySelector(`[data-tool="${toolKeys[e.key]}"]`);
      if (btn) btn.classList.add('active');
      hideShapesPopup();
    }
  });

  // Properties
  bindProperties();

  // Initial state
  updateWorldTransform();
  saveHistory();

  // Starter elements
  addText(80, 30);
  addRectangle(80, 80);
  addEllipse(280, 80);
  deselectAll();
}

// ─── Export UI update ───────────────────────────────────────────
let currentExportFormat = 'svg';

function updateExportPreview() {
  const scope = document.querySelector('input[name="exportScope"]:checked')?.value || 'all';
  const elements = getExportElements(scope);
  let code = '';
  switch (currentExportFormat) {
    case 'svg': code = exportToSVG(elements); break;
    case 'html': code = exportToHTML(elements); break;
    case 'react': code = exportToReact(elements); break;
    case 'jsx': code = exportToJSX(elements); break;
  }
  exportCode.textContent = code;
}

// ─── Start ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
