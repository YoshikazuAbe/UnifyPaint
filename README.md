# UnifyPaint

ブラウザで絵を描き、JPG/PNG/SVG で保存できる PHP ベースのアプリです。

## 起動方法
1. プロジェクト直下へ移動
2. PHP 内蔵サーバー起動

```bash
php -S 127.0.0.1:8000 -t public
```

3. ブラウザで開く

```text
http://127.0.0.1:8000
```

## PHP未導入時の起動方法 (管理者権限不要)
1. FrankenPHP バイナリを取得

```bash
mkdir -p tools/frankenphp
cd tools/frankenphp
curl -fL -o frankenphp https://github.com/php/frankenphp/releases/download/v1.12.2/frankenphp-mac-arm64
chmod +x frankenphp
```

2. プロジェクト直下でサーバー起動

```bash
./tools/frankenphp/frankenphp php-server --root public --listen 127.0.0.1:8000
```

3. ブラウザで開く

```text
http://127.0.0.1:8000
```

## 主な機能
- ペン、直線、四角、円、消しゴム、塗りつぶし、テキスト
- Undo / Redo
- グリッド表示、スナップ
- 前面/背面レイヤー切替
- 色替えシミュレーション (hue-rotate)
- 画像アップロード編集
- JPG / PNG / SVG 保存
- 外部アプリ連携向け起動パラメータ、返却

## 外部連携の起動例
```text
http://127.0.0.1:8000/?sourceApp=shop-admin&imageUrl=https%3A%2F%2Fexample.com%2Fa.png&returnUrl=https%3A%2F%2Fexample.com%2Fcallback&format=png
```

## 画像クリックで起動する連携デモ
画像エリアの鉛筆アイコンをクリックすると UnifyPaint が別ウィンドウで起動します。

```text
http://127.0.0.1:8000/integration-demo.php
```

デモ動作:
- 画像エリア右上の鉛筆アイコンを押す
- UnifyPaint で編集する
- 「連携元へ返却」を押す
- 連携元デモ画面の画像が編集結果に更新される

### 対応パラメータ
- sourceApp
- imageId
- imageUrl
- returnUrl
- format (png / jpg / svg)
- authToken

## 保存先
- アップロード画像: storage/uploads
- 出力画像: storage/exports

## 疎通確認コマンド例
```bash
curl -I http://127.0.0.1:8000/
curl -X POST http://127.0.0.1:8000/api/save.php \
	-H 'Content-Type: application/json' \
	--data '{"format":"png","dataUrl":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5+9n8AAAAASUVORK5CYII="}'
```
