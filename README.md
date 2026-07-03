# 旅遊規劃

以純靜態 HTML 建立的多國、多趟次旅遊規劃系統。

## 快速開始

1. 用瀏覽器打開 `index.html`(總索引)或直接進入某國首頁,例如 `japan/index.html`。
2. 想分享給同行者:傳整個資料夾(離線可用),或部署到 GitHub Pages / Netlify 後傳趟次首頁 URL 給對方,例如:
   `.../japan/trips/2026-fujigoko/index.html`

## 結構

- `japan/spots/` — 景點資料庫,跨趟次共用。
- `japan/trips/<趟次>/` — 每趟旅行的獨立頁面(同行者不同,分享頁也不同)。
- `templates/` — HTML 樣板,新增內容時由 agent 複製使用。
- `assets/` — 共用 CSS/JS,含 Leaflet 地圖初始化。
- `FORMAT_RULES.md` — 給 agent 看的規則書,新增/修改內容前務必參考。

## 開始新的趟次

告訴新的 agent:「請依 `D:\旅遊規劃\FORMAT_RULES.md` 規則,在 `japan/trips/` 底下新增 `<趟次名>` 趟次,主題是……」。
agent 會複製 `templates/trip-index.html` 建立首頁,並依需要引用 `japan/spots/` 中的景點。

## 新增景點

告訴 agent:「請依 `FORMAT_RULES.md`,在 `japan/spots/` 新增景點 `<slug>`,……」。
agent 會建立資料夾、`info.json`、`index.html`,並自動被地圖與趟次頁引用。

## 皮可敏明信片

已收集的明信片存在對應景點的 `img/` 資料夾,以 `pikmin-postcard-XX.png` 命名。景點詳頁與地圖會自動標示。

## 部署到 GitHub Pages(有需要時)

1. `git init` 並 push 到 GitHub。
2. Repo 設定 → Pages → 選 `main` branch、root。
3. 分享趟次首頁 URL 給同行者。
