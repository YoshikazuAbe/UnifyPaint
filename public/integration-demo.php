<?php

declare(strict_types=1);

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? '127.0.0.1:8000';
$selfPath = strtok($_SERVER['REQUEST_URI'] ?? '/integration-demo.php', '?') ?: '/integration-demo.php';
$selfUrl = $scheme . '://' . $host . $selfPath;

$defaultImage = 'https://picsum.photos/seed/unifypaint-demo/900/600';
$initialImage = isset($_GET['resultImageUrl']) && is_string($_GET['resultImageUrl']) && $_GET['resultImageUrl'] !== ''
    ? $_GET['resultImageUrl']
    : $defaultImage;

function h(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}
?>
<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>UnifyPaint 連携デモ</title>
  <style>
    :root {
      --bg: #f2f4f8;
      --panel: #ffffff;
      --line: #d7dce5;
      --ink: #1d2129;
      --accent: #0a7a5f;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      font-family: "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif;
      background: linear-gradient(135deg, #f3f6ff, #f3faef);
      color: var(--ink);
    }

    .wrap {
      max-width: 1100px;
      margin: 24px auto;
      padding: 0 16px;
    }

    .card {
      border: 1px solid var(--line);
      border-radius: 14px;
      background: var(--panel);
      overflow: hidden;
      box-shadow: 0 8px 22px rgba(16, 32, 56, 0.06);
    }

    .head {
      padding: 14px 16px;
      border-bottom: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }

    .title {
      font-size: 18px;
      font-weight: 700;
    }

    .hint {
      font-size: 13px;
      color: #5d6877;
    }

    .image-zone {
      position: relative;
      background: #eef2f9;
    }

    .preview {
      width: 100%;
      display: block;
      max-height: 72vh;
      object-fit: contain;
      cursor: pointer;
    }

    .edit-trigger {
      position: absolute;
      right: 12px;
      top: 12px;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      border: 1px solid #b7c1d3;
      background: #ffffffee;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
    }

    .edit-trigger svg {
      width: 22px;
      height: 22px;
      stroke: #1f2c3a;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .foot {
      padding: 10px 16px 16px;
    }

    .status {
      font-size: 13px;
      color: var(--accent);
      min-height: 20px;
    }

    .url {
      margin-top: 8px;
      font-size: 12px;
      color: #667487;
      overflow-wrap: anywhere;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="head">
        <div>
          <div class="title">連携元アプリ デモ</div>
          <div class="hint">画像エリア右上の鉛筆アイコンをクリックすると UnifyPaint を起動します。</div>
        </div>
      </div>

      <div class="image-zone">
        <img id="previewImage" class="preview" src="<?= h($initialImage) ?>" alt="編集対象画像">
        <button id="launchEditorBtn" class="edit-trigger" type="button" aria-label="画像を編集">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 9-9-3-3-9 9-1 4zm11-14l3 3 1-1c.6-.6.6-1.5 0-2.1l-.9-.9c-.6-.6-1.5-.6-2.1 0L15 6z"/></svg>
        </button>
      </div>

      <div class="foot">
        <div id="status" class="status">待機中</div>
        <div id="resultUrl" class="url"></div>
      </div>
    </div>
  </div>

  <script>
    (function () {
      const previewImage = document.getElementById('previewImage');
      const launchBtn = document.getElementById('launchEditorBtn');
      const status = document.getElementById('status');
      const resultUrl = document.getElementById('resultUrl');
      let lastAppliedTs = 0;
      let currentEditSessionId = null;

      function createSessionId() {
        return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      }

      function setCurrentSessionId(sessionId) {
        currentEditSessionId = sessionId || null;
        try {
          if (currentEditSessionId) {
            sessionStorage.setItem('unifypaint:currentEditSessionId', currentEditSessionId);
          } else {
            sessionStorage.removeItem('unifypaint:currentEditSessionId');
          }
        } catch (err) {
          // no-op
        }
      }

      function getCurrentSessionId() {
        if (currentEditSessionId) {
          return currentEditSessionId;
        }
        try {
          const stored = sessionStorage.getItem('unifypaint:currentEditSessionId');
          if (stored) {
            currentEditSessionId = stored;
            return stored;
          }
        } catch (err) {
          // no-op
        }
        return null;
      }

      function setStatus(text, isError) {
        status.textContent = text;
        status.style.color = isError ? '#b33131' : '#0a7a5f';
      }

      function buildEditorUrl(sessionId) {
        const u = new URL('/', window.location.origin);
        u.searchParams.set('sourceApp', 'integration-demo');
        u.searchParams.set('editSessionId', sessionId);
        // currentSrc gives the actual image currently rendered by the browser.
        const editingImageUrl = previewImage.currentSrc || previewImage.src;
        u.searchParams.set('imageUrl', editingImageUrl);
        u.searchParams.set('returnUrl', window.location.origin + window.location.pathname);
        u.searchParams.set('format', 'png');
        u.searchParams.set('authToken', 'demo-token');
        return u.toString();
      }

      function openEditor() {
        const sessionId = createSessionId();
        setCurrentSessionId(sessionId);
        const editorUrl = buildEditorUrl(sessionId);
        const w = window.open(editorUrl, 'unifypaint-editor', 'width=1280,height=860');
        if (!w) {
          setStatus('ポップアップがブロックされました。ブラウザ設定をご確認ください。', true);
          return;
        }
        setStatus('UnifyPaint を起動しました。編集後に「連携元へ返却」を押してください。', false);
      }

      function applyResult(data, forceApply) {
        if (!data || !data.resultImageUrl) {
          return;
        }
        if (data.sourceApp && data.sourceApp !== 'integration-demo') {
          return;
        }
        const expectedSessionId = getCurrentSessionId();
        if (!forceApply && expectedSessionId) {
          if (!data.editSessionId || data.editSessionId !== expectedSessionId) {
            return;
          }
        }
        const ts = Number(data._ts || Date.now());
        if (ts <= lastAppliedTs) {
          return;
        }
        lastAppliedTs = ts;
        previewImage.src = data.resultImageUrl;
        resultUrl.textContent = '返却URL: ' + data.resultImageUrl;
        if (data.type === 'unifypaint:saved') {
          setStatus('保存結果を受け取り、画像を更新しました。', false);
        } else {
          setStatus('編集結果を受け取りました。', false);
        }
      }

      function applyLocalStorageResult() {
        const expectedSessionId = getCurrentSessionId();
        if (!expectedSessionId) {
          return;
        }
        try {
          const raw = localStorage.getItem(`unifypaint:lastResult:${expectedSessionId}`)
            || localStorage.getItem('unifypaint:lastResult');
          if (!raw) {
            return;
          }
          const parsed = JSON.parse(raw);
          if (!parsed || !['unifypaint:saved', 'unifypaint:completed'].includes(parsed.type)) {
            return;
          }
          applyResult(parsed, false);
        } catch (err) {
          // no-op
        }
      }

      launchBtn.addEventListener('click', openEditor);
      previewImage.addEventListener('click', openEditor);

      window.addEventListener('message', (ev) => {
        const data = ev.data;
        if (!data || !['unifypaint:saved', 'unifypaint:completed'].includes(data.type)) {
          return;
        }
        applyResult({ ...data, _ts: Date.now() }, false);
      });

      window.addEventListener('storage', (ev) => {
        if (!ev.key || !ev.newValue || !ev.key.startsWith('unifypaint:lastResult')) {
          return;
        }
        try {
          const parsed = JSON.parse(ev.newValue);
          applyResult(parsed, false);
        } catch (err) {
          // no-op
        }
      });

      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel('unifypaint_channel');
        bc.onmessage = (ev) => {
          applyResult(ev.data, false);
        };
      }

      window.addEventListener('focus', applyLocalStorageResult);

      const params = new URLSearchParams(window.location.search);
      const returned = params.get('resultImageUrl');
      const returnedSessionId = params.get('editSessionId');
      if (returned) {
        if (returnedSessionId) {
          setCurrentSessionId(returnedSessionId);
        }
        applyResult({
          type: 'unifypaint:completed',
          sourceApp: 'integration-demo',
          editSessionId: returnedSessionId,
          resultImageUrl: returned,
          _ts: Date.now(),
        }, true);
        setStatus('リダイレクト経由で編集結果を受け取りました。', false);
        history.replaceState(null, '', window.location.pathname);
      }

      applyLocalStorageResult();
    })();
  </script>
</body>
</html>
