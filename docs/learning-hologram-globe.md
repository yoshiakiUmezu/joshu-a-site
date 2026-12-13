# 触れるホログラム地球儀

[教材のURL](https://joshu-a.com/learning/hologram-globe/) は `learning/hologram-globe/` の静的ファイルを配信する。ビルド、外部APIキー、アカウントは不要。ホームの新着と、教材一覧の「社会」から開ける。既存の社会フィルターの識別子は `history`。

## 使い方

- スワイプかドラッグで回転する。ピンチ、ホイール、＋と－で拡大縮小する。
- 国・地域を選ぶと、旗、首都または行政の中心地、主な言語と通貨が表示される。「詳しく見る」から人口、面積、主な産品、ニュースと出典を開く。
- 右上の虫眼鏡で国名、地域名、英語名、首都名、国コードを探せる。地図上で選びづらい場所でも検索から移動できる。
- 左上の WORLD GLOBE で最初の位置に戻る。× で選択を解除すると等倍で自転を始める。自転は一時停止でき、動きを減らす設定では停止状態から始まる。
- キーボードの場合は地球儀にフォーカスし、矢印、＋、－、Enter で操作する。/ で検索、Esc で閉じる。

## 地図と統計

`renderer.mjs` は WebGL 2 と Canvas 2D で同じ透視投影を使う。地図の判定用画像 `earth.png` は [Natural Earth の縮尺1,000万分の1の地図単位](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-details/) を経度360度×緯度180度、4096×2048画素に変換したもの。赤は `coordinates.json` の先頭の識別番号、緑と青は国境・海岸からの距離をそれぞれ1画素の8分の1単位で格納する。赤の0は海、254は対象外の領域。色補正や非可逆圧縮で番号が変わると判定が壊れるため、PNGを保持する。座標配列の後ろ2項目は経度と緯度。境界や小島を簡略化しており、地図に領土上の見解を示す意図はない。

国・地域は2文字コードで結び付ける。`countries.json` の人口と面積は値、出典、統計年を一緒に更新する。地域によって統計年や機関が異なる。主な産品は該当する資料を `references.json` に登録し、`sourceIds` で指定する。旗は `flags.json` の簡略版SVG。出典と利用条件は画面の「出典とデータについて」と `credits.txt` に記載する。

## ニュースの更新

`node scripts/refresh-globe-news.mjs` を実行すると、[外務省の報道発表](https://www.mofa.go.jp/mofaj/press/release/index.html) を確認し、記事の発表日と関連する国・地域を照合して `news.json` に保存する。発表の原文リンク、収集日と見出しを確認し、必要な更新を通常のレビューに含める。取得に失敗した場合は前のファイルが残る。掲載元の[利用条件](https://www.mofa.go.jp/mofaj/annai/legalmatters/index.html)に従って出典と編集主体を表示する。

更新は手動。日本時間で当日を含む過去30日間の発表だけを国・地域ごとに最大3件表示する。期間外や未収録の場合にも Google ニュースの国別検索を利用できる。教材本体は、記事・出典・検索のリンクを開くまで外務省や Google ニュースへ接続しない。サイトの配信環境では他の教材ページと同じく Cloudflare の計測スクリプトが追加される。

## 確認手順

- `npm ci` でテスト用の Playwright を準備。Chrome または Edge を使い、必要な場合は `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` で実行ファイルを指定する。
- `npm run test:globe` で国情報・投影・ニュース・操作・表示を検証。テストはローカル配信を使う。
- `npm run test:mobile-browser`、`npm run test:release`、`node scripts/check-release.mjs` で既存教材、一覧とサイトの整合を確認。
- 公開後は `node scripts/check-release.mjs --live` と実際のページで、初期描画、回転、国の選択、詳細表示、一覧への移動を確認する。
