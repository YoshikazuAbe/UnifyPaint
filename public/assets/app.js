(function () {
  const boot = window.UNIFYPAINT_BOOT || {};

  const state = {
    drawing: false,
    startX: 0,
    startY: 0,
    currentSide: 'front',
    layers: {
      front: null,
      back: null,
    },
    undoStack: [],
    redoStack: [],
    snap: true,
    grid: true,
    zoom: 1,
    lastX: 0,
    lastY: 0,
    pendingShape: null,
    shapeAction: null,
    currentTool: 'pen',
    sideNames: {
      front: '前面',
      back: '背面',
    },
  };

  const SHAPE_TOOLS = ['line', 'rect', 'circle'];

  const els = {
    canvas: document.getElementById('canvas'),
    overlay: document.getElementById('overlay'),
    canvasWrap: document.getElementById('canvasWrap'),
    toolGrid: document.getElementById('toolGrid'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn[data-tool]')),
    color: document.getElementById('color'),
    lineWidth: document.getElementById('lineWidth'),
    textInput: document.getElementById('textInput'),
    undoBtn: document.getElementById('undoBtn'),
    redoBtn: document.getElementById('redoBtn'),
    clearBtn: document.getElementById('clearBtn'),
    shapeEditRow: document.getElementById('shapeEditRow'),
    confirmShapeBtn: document.getElementById('confirmShapeBtn'),
    cancelShapeBtn: document.getElementById('cancelShapeBtn'),
    uploadLocalBtn: document.getElementById('uploadLocalBtn'),
    uploadLocalInput: document.getElementById('uploadLocalInput'),
    imageUrlInput: document.getElementById('imageUrlInput'),
    loadImageUrlBtn: document.getElementById('loadImageUrlBtn'),
    gridToggle: document.getElementById('gridToggle'),
    snapToggle: document.getElementById('snapToggle'),
    sideLayer: document.getElementById('sideLayer'),
    sideLabel: document.getElementById('sideLabel'),
    hueShift: document.getElementById('hueShift'),
    zoom: document.getElementById('zoom'),
    saveFormat: document.getElementById('saveFormat'),
    downloadBtn: document.getElementById('downloadBtn'),
    saveServerBtn: document.getElementById('saveServerBtn'),
    completeBtn: document.getElementById('completeBtn'),
    status: document.getElementById('status'),
    canvasSize: document.getElementById('canvasSize'),
  };

  const ctx = els.canvas.getContext('2d', { willReadFrequently: true });
  const overlayCtx = els.overlay.getContext('2d');

  function setStatus(message, isError) {
    els.status.textContent = message;
    els.status.style.color = isError ? '#ab2f2f' : '#0a7a5f';
  }

  function saveLayer(side) {
    state.layers[side] = els.canvas.toDataURL('image/png');
  }

  function restoreLayer(side) {
    ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
    const dataUrl = state.layers[side];
    if (!dataUrl) {
      return;
    }
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0);
    };
    img.src = dataUrl;
  }

  function pushUndo() {
    state.undoStack.push(els.canvas.toDataURL('image/png'));
    if (state.undoStack.length > 40) {
      state.undoStack.shift();
    }
    state.redoStack = [];
  }

  function restoreDataUrl(dataUrl) {
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
      ctx.drawImage(img, 0, 0);
      saveLayer(state.currentSide);
    };
    img.src = dataUrl;
  }

  function getPoint(ev, useSnap) {
    const rect = els.canvas.getBoundingClientRect();
    const rawX = (ev.clientX - rect.left) * (els.canvas.width / rect.width);
    const rawY = (ev.clientY - rect.top) * (els.canvas.height / rect.height);
    if (!useSnap) {
      return { x: rawX, y: rawY };
    }
    const g = 24;
    return {
      x: Math.round(rawX / g) * g,
      y: Math.round(rawY / g) * g,
    };
  }

  function clearOverlay() {
    overlayCtx.clearRect(0, 0, els.overlay.width, els.overlay.height);
  }

  function isShapeTool(tool) {
    return SHAPE_TOOLS.includes(tool);
  }

  function getActiveTool() {
    return state.currentTool;
  }

  function setActiveTool(nextTool) {
    state.currentTool = nextTool;
    els.toolButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tool === nextTool);
    });

    if (state.pendingShape && !isShapeTool(nextTool)) {
      clearPendingShape(true);
    }
  }

  function drawShape(targetCtx, tool, x0, y0, x1, y1, style) {
    targetCtx.strokeStyle = style.color;
    targetCtx.lineWidth = style.lineWidth;
    targetCtx.lineCap = 'round';
    if (tool === 'line') {
      targetCtx.beginPath();
      targetCtx.moveTo(x0, y0);
      targetCtx.lineTo(x1, y1);
      targetCtx.stroke();
      return;
    }
    if (tool === 'rect') {
      targetCtx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      return;
    }
    if (tool === 'circle') {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const radius = Math.sqrt(dx * dx + dy * dy);
      targetCtx.beginPath();
      targetCtx.arc(x0, y0, radius, 0, Math.PI * 2);
      targetCtx.stroke();
    }
  }

  function drawShapePreview(tool, x0, y0, x1, y1, style) {
    clearOverlay();
    drawShape(overlayCtx, tool, x0, y0, x1, y1, style || {
      color: els.color.value,
      lineWidth: Number(els.lineWidth.value),
    });
  }

  function applyShape(tool, x0, y0, x1, y1, style) {
    drawShape(ctx, tool, x0, y0, x1, y1, style || {
      color: els.color.value,
      lineWidth: Number(els.lineWidth.value),
    });
  }

  function updateShapeEditControls() {
    els.shapeEditRow.hidden = state.pendingShape === null;
  }

  function drawPendingHandles(shape) {
    const size = 7;
    overlayCtx.save();
    overlayCtx.fillStyle = '#ffffff';
    overlayCtx.strokeStyle = '#2255d9';
    overlayCtx.lineWidth = 1.5;
    [[shape.x0, shape.y0], [shape.x1, shape.y1]].forEach(([x, y]) => {
      overlayCtx.fillRect(x - size, y - size, size * 2, size * 2);
      overlayCtx.strokeRect(x - size, y - size, size * 2, size * 2);
    });
    overlayCtx.restore();
  }

  function drawPendingShape() {
    clearOverlay();
    if (!state.pendingShape) {
      return;
    }
    const shape = state.pendingShape;
    drawShape(overlayCtx, shape.tool, shape.x0, shape.y0, shape.x1, shape.y1, {
      color: shape.color,
      lineWidth: shape.lineWidth,
    });
    drawPendingHandles(shape);
  }

  function clearPendingShape(showMessage) {
    state.pendingShape = null;
    state.shapeAction = null;
    clearOverlay();
    updateShapeEditControls();
    if (showMessage) {
      setStatus('図形の仮配置をキャンセルしました。', false);
    }
  }

  function confirmPendingShape() {
    if (!state.pendingShape) {
      return;
    }
    const shape = state.pendingShape;
    pushUndo();
    applyShape(shape.tool, shape.x0, shape.y0, shape.x1, shape.y1, {
      color: shape.color,
      lineWidth: shape.lineWidth,
    });
    saveLayer(state.currentSide);
    clearPendingShape(false);
    setStatus('図形を確定しました。', false);
  }

  function pointDistance(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function distanceToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) {
      return pointDistance(px, py, x1, y1);
    }
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    const projX = x1 + t * (x2 - x1);
    const projY = y1 + t * (y2 - y1);
    return pointDistance(px, py, projX, projY);
  }

  function hitPendingShape(x, y) {
    if (!state.pendingShape) {
      return null;
    }
    const shape = state.pendingShape;
    const handleRadius = 12;
    if (pointDistance(x, y, shape.x0, shape.y0) <= handleRadius) {
      return 'start';
    }
    if (pointDistance(x, y, shape.x1, shape.y1) <= handleRadius) {
      return 'end';
    }

    if (shape.tool === 'line') {
      return distanceToSegment(x, y, shape.x0, shape.y0, shape.x1, shape.y1) <= 12 ? 'move' : null;
    }

    if (shape.tool === 'rect') {
      const minX = Math.min(shape.x0, shape.x1);
      const maxX = Math.max(shape.x0, shape.x1);
      const minY = Math.min(shape.y0, shape.y1);
      const maxY = Math.max(shape.y0, shape.y1);
      return x >= minX && x <= maxX && y >= minY && y <= maxY ? 'move' : null;
    }

    if (shape.tool === 'circle') {
      const radius = pointDistance(shape.x0, shape.y0, shape.x1, shape.y1);
      return pointDistance(x, y, shape.x0, shape.y0) <= radius ? 'move' : null;
    }

    return null;
  }

  function floodFill(startX, startY, fillColor) {
    const imageData = ctx.getImageData(0, 0, els.canvas.width, els.canvas.height);
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    const startPos = (startY * width + startX) * 4;
    const startColor = [
      data[startPos],
      data[startPos + 1],
      data[startPos + 2],
      data[startPos + 3],
    ];

    if (
      startColor[0] === fillColor[0] &&
      startColor[1] === fillColor[1] &&
      startColor[2] === fillColor[2] &&
      startColor[3] === fillColor[3]
    ) {
      return;
    }

    const stack = [[startX, startY]];

    function matchColor(pos) {
      return (
        data[pos] === startColor[0] &&
        data[pos + 1] === startColor[1] &&
        data[pos + 2] === startColor[2] &&
        data[pos + 3] === startColor[3]
      );
    }

    while (stack.length > 0) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= width || y >= height) {
        continue;
      }
      const pos = (y * width + x) * 4;
      if (!matchColor(pos)) {
        continue;
      }
      data[pos] = fillColor[0];
      data[pos + 1] = fillColor[1];
      data[pos + 2] = fillColor[2];
      data[pos + 3] = fillColor[3];

      stack.push([x + 1, y]);
      stack.push([x - 1, y]);
      stack.push([x, y + 1]);
      stack.push([x, y - 1]);
    }

    ctx.putImageData(imageData, 0, 0);
  }

  function hexToRgba(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }

  function applyHueShift() {
    const shift = Number(els.hueShift.value);
    els.canvas.style.filter = `hue-rotate(${shift}deg)`;
  }

  function applyZoom() {
    state.zoom = Number(els.zoom.value) / 100;
    els.canvas.style.width = `${els.canvas.width * state.zoom}px`;
    els.canvas.style.height = `${els.canvas.height * state.zoom}px`;
    els.overlay.style.width = `${els.overlay.width * state.zoom}px`;
    els.overlay.style.height = `${els.overlay.height * state.zoom}px`;
  }

  function updateGrid() {
    els.canvasWrap.style.backgroundImage = state.grid
      ? 'linear-gradient(to right, #eceff3 1px, transparent 1px), linear-gradient(to bottom, #eceff3 1px, transparent 1px)'
      : 'none';
  }

  function switchSide(nextSide) {
    saveLayer(state.currentSide);
    state.currentSide = nextSide;
    restoreLayer(state.currentSide);
    els.sideLabel.textContent = state.sideNames[nextSide] || nextSide;
    setStatus(`面を${els.sideLabel.textContent}に切り替えました。`, false);
  }

  function loadImageToCanvas(src) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      pushUndo();
      ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
      const scale = Math.min(els.canvas.width / img.width, els.canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (els.canvas.width - w) / 2;
      const y = (els.canvas.height - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      saveLayer(state.currentSide);
      setStatus('画像を読み込みました。', false);
    };
    img.onerror = () => setStatus('画像の読み込みに失敗しました。URLをご確認ください。', true);
    img.src = src;
  }

  async function uploadFile(file) {
    const form = new FormData();
    form.append('image', file);
    const res = await fetch('api/upload.php', {
      method: 'POST',
      body: form,
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.error || 'アップロードに失敗しました。');
    }
    return json;
  }

  function generateSvgDataUrl() {
    const png = els.canvas.toDataURL('image/png');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${els.canvas.width}" height="${els.canvas.height}"><image href="${png}" width="100%" height="100%"/></svg>`;
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  }

  function getExportPayload(format) {
    const normalized = format === 'jpg' ? 'jpeg' : format;
    if (format === 'svg') {
      return {
        format,
        dataUrl: generateSvgDataUrl(),
      };
    }
    return {
      format,
      dataUrl: els.canvas.toDataURL(`image/${normalized}`, normalized === 'jpeg' ? 0.92 : undefined),
    };
  }

  function downloadDataUrl(dataUrl, fileName) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function saveToServer(format) {
    const payload = getExportPayload(format);
    const res = await fetch('api/save.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: payload.format,
        dataUrl: payload.dataUrl,
        sourceApp: boot.sourceApp || null,
        side: state.currentSide,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.error || '保存に失敗しました。');
    }
    return json;
  }

  function notifySource(result, eventType) {
    const payload = {
      type: eventType || 'unifypaint:completed',
      sourceApp: boot.sourceApp || null,
      editSessionId: boot.editSessionId || null,
      resultImageUrl: result.url,
      format: result.format,
      width: result.width,
      height: result.height,
      editedAt: result.editedAt,
      imageId: boot.imageId || null,
    };

    let posted = false;

    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(payload, '*');
      posted = true;
    }

    // フォールバック: opener が使えない環境でも連携元が結果を取得できるようにする
    try {
      const withTs = { ...payload, _ts: Date.now() };
      localStorage.setItem('unifypaint:lastResult', JSON.stringify(withTs));
      const key = `unifypaint:lastResult:${boot.editSessionId || 'global'}`;
      localStorage.setItem(key, JSON.stringify(withTs));
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel('unifypaint_channel');
        bc.postMessage(withTs);
        bc.close();
      }
    } catch (err) {
      // no-op
    }

    return { payload, posted };
  }

  function returnToSource(result) {
    const { payload, posted } = notifySource(result, 'unifypaint:completed');

    if (posted) {
      setStatus('連携元へ返却しました。', false);
      try {
        window.close();
      } catch (err) {
        // no-op
      }
      return;
    }

    if (boot.returnUrl) {
      try {
        const u = new URL(boot.returnUrl, window.location.origin);
        Object.entries(payload).forEach(([k, v]) => {
          if (v !== null && v !== undefined && v !== '') {
            u.searchParams.set(k, String(v));
          }
        });
        if (boot.authToken) {
          u.searchParams.set('authToken', boot.authToken);
        }
        window.location.href = u.toString();
        return;
      } catch (err) {
        setStatus('returnUrl が不正なため、postMessageのみ実行しました。', true);
      }
    }

    setStatus('連携返却データを postMessage で送信しました。', false);
  }

  function onPointerDown(ev) {
    const tool = getActiveTool();
    const useSnap = state.snap && !['pen', 'eraser'].includes(tool);
    const { x, y } = getPoint(ev, useSnap);

    if (state.pendingShape) {
      const hit = hitPendingShape(x, y);
      if (!hit) {
        setStatus('先に「図形を確定」または「図形をキャンセル」を実行してください。', true);
        return;
      }
      state.drawing = true;
      state.shapeAction = {
        type: hit,
        lastX: x,
        lastY: y,
      };
      return;
    }

    if (tool === 'fill') {
      pushUndo();
      floodFill(Math.floor(x), Math.floor(y), hexToRgba(els.color.value));
      saveLayer(state.currentSide);
      return;
    }

    if (tool === 'text') {
      const text = els.textInput.value.trim();
      if (!text) {
        setStatus('テキストが空です。', true);
        return;
      }
      pushUndo();
      ctx.fillStyle = els.color.value;
      ctx.font = `${Math.max(12, Number(els.lineWidth.value) * 6)}px sans-serif`;
      ctx.fillText(text, x, y);
      saveLayer(state.currentSide);
      setStatus('テキストを配置しました。', false);
      return;
    }

    state.drawing = true;
    state.startX = x;
    state.startY = y;
    if (isShapeTool(tool)) {
      state.shapeAction = { type: 'new' };
    }

    if (tool === 'pen' || tool === 'eraser') {
      pushUndo();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Number(els.lineWidth.value);
      state.lastX = x;
      state.lastY = y;
      if (tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = els.color.value;
      }

      // クリックだけでも点が描画されるようにする
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  function onPointerMove(ev) {
    if (!state.drawing) {
      return;
    }

    const tool = getActiveTool();
    const activeTool = state.pendingShape ? state.pendingShape.tool : tool;
    const useSnap = state.snap && !['pen', 'eraser'].includes(activeTool);
    const { x, y } = getPoint(ev, useSnap);

    if (state.pendingShape && state.shapeAction) {
      if (state.shapeAction.type === 'move') {
        const dx = x - state.shapeAction.lastX;
        const dy = y - state.shapeAction.lastY;
        state.pendingShape.x0 += dx;
        state.pendingShape.y0 += dy;
        state.pendingShape.x1 += dx;
        state.pendingShape.y1 += dy;
        state.shapeAction.lastX = x;
        state.shapeAction.lastY = y;
      } else if (state.shapeAction.type === 'start') {
        state.pendingShape.x0 = x;
        state.pendingShape.y0 = y;
      } else if (state.shapeAction.type === 'end') {
        state.pendingShape.x1 = x;
        state.pendingShape.y1 = y;
      }
      drawPendingShape();
      return;
    }

    if (tool === 'pen' || tool === 'eraser') {
      const midX = (state.lastX + x) / 2;
      const midY = (state.lastY + y) / 2;
      ctx.quadraticCurveTo(state.lastX, state.lastY, midX, midY);
      ctx.stroke();
      state.lastX = x;
      state.lastY = y;
      return;
    }

    drawShapePreview(tool, state.startX, state.startY, x, y);
  }

  function onPointerUp(ev) {
    if (!state.drawing) {
      return;
    }
    state.drawing = false;

    const tool = getActiveTool();
    const activeTool = state.pendingShape ? state.pendingShape.tool : tool;
    const useSnap = state.snap && !['pen', 'eraser'].includes(activeTool);
    const { x, y } = getPoint(ev, useSnap);

    if (state.pendingShape) {
      state.shapeAction = null;
      drawPendingShape();
      return;
    }

    if (tool === 'pen' || tool === 'eraser') {
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.closePath();
      ctx.globalCompositeOperation = 'source-over';
      saveLayer(state.currentSide);
      state.shapeAction = null;
      return;
    }

    if (isShapeTool(tool) && state.shapeAction && state.shapeAction.type === 'new') {
      state.pendingShape = {
        tool,
        x0: state.startX,
        y0: state.startY,
        x1: x,
        y1: y,
        color: els.color.value,
        lineWidth: Number(els.lineWidth.value),
      };
      state.shapeAction = null;
      drawPendingShape();
      updateShapeEditControls();
      setStatus('図形を仮配置しました。ドラッグで移動/調整し「図形を確定」を押してください。', false);
      return;
    }

    state.shapeAction = null;
  }

  function setupEvents() {
    els.overlay.style.pointerEvents = 'none';

    els.canvas.addEventListener('pointerdown', onPointerDown);
    els.canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    els.undoBtn.addEventListener('click', () => {
      if (state.pendingShape) {
        setStatus('図形の仮配置を先に確定/キャンセルしてください。', true);
        return;
      }
      if (state.undoStack.length === 0) {
        return;
      }
      state.redoStack.push(els.canvas.toDataURL('image/png'));
      const prev = state.undoStack.pop();
      restoreDataUrl(prev);
      setStatus('Undoしました。', false);
    });

    els.redoBtn.addEventListener('click', () => {
      if (state.pendingShape) {
        setStatus('図形の仮配置を先に確定/キャンセルしてください。', true);
        return;
      }
      if (state.redoStack.length === 0) {
        return;
      }
      state.undoStack.push(els.canvas.toDataURL('image/png'));
      const next = state.redoStack.pop();
      restoreDataUrl(next);
      setStatus('Redoしました。', false);
    });

    els.clearBtn.addEventListener('click', () => {
      if (state.pendingShape) {
        setStatus('図形の仮配置を先に確定/キャンセルしてください。', true);
        return;
      }
      pushUndo();
      ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
      saveLayer(state.currentSide);
      setStatus('キャンバスをクリアしました。', false);
    });

    els.confirmShapeBtn.addEventListener('click', () => {
      confirmPendingShape();
    });

    els.cancelShapeBtn.addEventListener('click', () => {
      clearPendingShape(true);
    });

    els.gridToggle.addEventListener('change', () => {
      state.grid = els.gridToggle.checked;
      updateGrid();
    });

    els.snapToggle.addEventListener('change', () => {
      state.snap = els.snapToggle.checked;
    });

    els.sideLayer.addEventListener('change', () => {
      if (state.pendingShape) {
        clearPendingShape(false);
      }
      switchSide(els.sideLayer.value);
    });

    els.toolGrid.addEventListener('click', (ev) => {
      const target = ev.target.closest('.tool-btn[data-tool]');
      if (!target) {
        return;
      }
      setActiveTool(target.dataset.tool);
    });

    els.hueShift.addEventListener('input', applyHueShift);
    els.zoom.addEventListener('input', applyZoom);

    els.uploadLocalBtn.addEventListener('click', () => {
      els.uploadLocalInput.click();
    });

    els.uploadLocalInput.addEventListener('change', async () => {
      const file = els.uploadLocalInput.files && els.uploadLocalInput.files[0];
      if (!file) {
        return;
      }
      try {
        setStatus('アップロード中...', false);
        const result = await uploadFile(file);
        loadImageToCanvas(result.url);
      } catch (err) {
        setStatus(err.message, true);
      }
    });

    els.loadImageUrlBtn.addEventListener('click', () => {
      const url = els.imageUrlInput.value.trim();
      if (!url) {
        setStatus('画像URLを入力してください。', true);
        return;
      }
      loadImageToCanvas(url);
    });

    els.downloadBtn.addEventListener('click', () => {
      const format = els.saveFormat.value;
      const payload = getExportPayload(format);
      downloadDataUrl(payload.dataUrl, `unifypaint_${Date.now()}.${format}`);
      setStatus(`${format.toUpperCase()} をローカル保存しました。`, false);
    });

    els.saveServerBtn.addEventListener('click', async () => {
      const format = els.saveFormat.value;
      try {
        setStatus('保存中...', false);
        const result = await saveToServer(format);
        setStatus(`保存しました: ${result.url}`, false);
        notifySource(result, 'unifypaint:saved');
      } catch (err) {
        setStatus(err.message, true);
      }
    });

    els.completeBtn.addEventListener('click', async () => {
      const format = els.saveFormat.value;
      try {
        setStatus('連携返却データを作成中...', false);
        const result = await saveToServer(format);
        returnToSource(result);
      } catch (err) {
        setStatus(err.message, true);
      }
    });
  }

  function initCanvas() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);
    saveLayer('front');
    saveLayer('back');
    restoreLayer('front');
    updateGrid();
    applyZoom();
    applyHueShift();
    els.canvasSize.textContent = `${els.canvas.width} x ${els.canvas.height}`;

    if (boot.format) {
      const format = String(boot.format).toLowerCase();
      if (['png', 'jpg', 'svg'].includes(format)) {
        els.saveFormat.value = format;
      }
    }

    if (boot.imageUrl) {
      els.imageUrlInput.value = boot.imageUrl;
      loadImageToCanvas(boot.imageUrl);
    } else if (boot.imageId) {
      loadImageToCanvas(`api/image.php?id=${encodeURIComponent(boot.imageId)}`);
    }

    updateShapeEditControls();
    setStatus('UnifyPaint を起動しました。', false);
  }

  setupEvents();
  initCanvas();
})();
