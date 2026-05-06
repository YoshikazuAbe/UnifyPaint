<?php

declare(strict_types=1);

$params = [
    'sourceApp' => $_GET['sourceApp'] ?? '',
  'editSessionId' => $_GET['editSessionId'] ?? '',
    'imageId' => $_GET['imageId'] ?? '',
    'imageUrl' => $_GET['imageUrl'] ?? '',
    'returnUrl' => $_GET['returnUrl'] ?? '',
    'format' => $_GET['format'] ?? 'png',
    'authToken' => $_GET['authToken'] ?? '',
];

$bootJson = json_encode($params, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
if ($bootJson === false) {
  $bootJson = '{}';
}
?>
<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>UnifyPaint</title>
  <link rel="stylesheet" href="assets/app.css">
</head>
<body>
  <header class="topbar">
    <div class="brand">UnifyPaint</div>
    <div class="subtitle">Apparel Browser Paint</div>
  </header>

  <main class="layout">
    <section class="panel controls">
      <h1>編集ツール</h1>

      <div class="tool-group">
        <div class="tool-title">ツール</div>
        <div class="tool-grid" id="toolGrid">
          <button type="button" class="tool-btn is-active" data-tool="pen" aria-label="ペン" title="ペン">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><path d="M4 20l4-1 9-9-3-3-9 9-1 4zm11-14l3 3 1-1c.6-.6.6-1.5 0-2.1l-.9-.9c-.6-.6-1.5-.6-2.1 0L15 6z"/></svg>
          </button>
          <button type="button" class="tool-btn" data-tool="line" aria-label="直線" title="直線">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><path d="M4 18l2 2L20 6l-2-2L4 18z"/></svg>
          </button>
          <button type="button" class="tool-btn" data-tool="rect" aria-label="四角" title="四角">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><path d="M4 6h16v12H4z"/></svg>
          </button>
          <button type="button" class="tool-btn" data-tool="circle" aria-label="円" title="円">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><circle cx="12" cy="12" r="7"/></svg>
          </button>
          <button type="button" class="tool-btn" data-tool="eraser" aria-label="消しゴム" title="消しゴム">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><path d="M3 14l7-7c.6-.6 1.5-.6 2.1 0l8 8c.6.6.6 1.5 0 2.1L17 20H8L3 15c-.6-.6-.6-1.5 0-2.1z"/></svg>
          </button>
          <button type="button" class="tool-btn" data-tool="fill" aria-label="塗りつぶし" title="塗りつぶし">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><path d="M6 14l6-6 5 5-6 6H6v-5zm10 4h5v2h-5z"/></svg>
          </button>
          <button type="button" class="tool-btn" data-tool="text" aria-label="テキスト" title="テキスト">
            <svg viewBox="0 0 24 24" class="tool-icon" aria-hidden="true"><path d="M4 6h16v3h-6v9h-4V9H4z"/></svg>
          </button>
        </div>
      </div>

      <label>色
        <input id="color" type="color" value="#111111">
      </label>

      <label>太さ
        <input id="lineWidth" type="range" min="1" max="48" value="4">
      </label>

      <label>ズーム
        <input id="zoom" type="range" min="25" max="300" value="100">
      </label>

      <label>テキスト
        <input id="textInput" type="text" placeholder="キャンバスをクリックして配置">
      </label>

      <div class="button-row">
        <button id="undoBtn" type="button">Undo</button>
        <button id="redoBtn" type="button">Redo</button>
        <button id="clearBtn" type="button">全消去</button>
      </div>
      <div class="button-row" id="shapeEditRow" hidden>
        <button id="confirmShapeBtn" type="button">図形を確定</button>
        <button id="cancelShapeBtn" type="button">図形をキャンセル</button>
      </div>

      <h2>画像</h2>
      <div class="button-row">
        <button id="uploadLocalBtn" type="button">画像を読み込む</button>
        <input id="uploadLocalInput" type="file" accept="image/*" hidden>
      </div>
      <label>画像URL
        <input id="imageUrlInput" type="url" placeholder="https://...">
      </label>
      <div class="button-row">
        <button id="loadImageUrlBtn" type="button">URL画像を読込</button>
      </div>

      <h2>アパレル補助</h2>
      <label class="check"><input id="gridToggle" type="checkbox" checked> グリッド表示</label>
      <label class="check"><input id="snapToggle" type="checkbox" checked> グリッドスナップ</label>
      <label>面
        <select id="sideLayer">
          <option value="front">前面</option>
          <option value="back">背面</option>
        </select>
      </label>
      <label>色替えシミュレーション
        <input id="hueShift" type="range" min="-180" max="180" value="0">
      </label>

      <h2>保存</h2>
      <label>形式
        <select id="saveFormat">
          <option value="png">PNG</option>
          <option value="jpg">JPG</option>
          <option value="svg">SVG</option>
        </select>
      </label>
      <div class="button-row">
        <button id="downloadBtn" type="button">ローカル保存</button>
        <button id="saveServerBtn" type="button">サーバー保存</button>
        <button id="completeBtn" type="button">連携元へ返却</button>
      </div>

      <div id="status" class="status"></div>
    </section>

    <section class="panel canvas-panel">
      <div class="canvas-head">
        <div>面: <span id="sideLabel">前面</span></div>
        <div>サイズ: <span id="canvasSize">1200 x 900</span></div>
      </div>
      <div class="canvas-wrap" id="canvasWrap">
        <canvas id="canvas" width="1200" height="900"></canvas>
        <canvas id="overlay" width="1200" height="900"></canvas>
      </div>
    </section>
  </main>

  <script>
    window.UNIFYPAINT_BOOT = <?= $bootJson ?>;
  </script>
  <script src="assets/app.js"></script>
</body>
</html>
