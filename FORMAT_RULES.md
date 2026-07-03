# FORMAT_RULES v3 — 旅遊規劃 HTML 系統規則書

> 此文件寫給**後續建立實際行程與景點內容的 agent**。
> 由「旅程總監 (Trip Architect)」制定,任何實作前請先讀完本檔。

**版本歷程:**
- **v3(當前)**:加入 area 級 `photos` hero gallery、`viewing_tips` 改為陣列 + row.type 通用結構(舊物件形式仍向後相容)、`sub_spots` 支援 `gallery`/`detailed_description`/`own_food_recommendations`(觸發詳情 modal)、`food.restaurants[]` 支援 `id`、`sample_routes[].stops[]` 支援 `refs`(引用 sub_spot / restaurant,點擊跳轉並高亮)、示範動線 tab 內嵌 mini-map 折線圖、`renderMap` 預設中心點改為日本中心 + console.warn 提醒。
- **v2**:依實際情報 dump(河口湖 510 行 `_research.md`)校準,加入 sub_spots、alerts、meta.sources 等概念。

---

## 0. 系統總覽

- **用途**:多國、多趟次的旅遊規劃,以純靜態 HTML 呈現,供同行者連線瀏覽。
- **部署目標**:GitHub Pages / Netlify(未設定,但相對路徑必須部署友善)。
- **關鍵原則**:
  - 景點(`spots/`)是**知識資料庫**,跨趟次可重複引用。
  - 每趟(`trips/`)有獨立首頁與同行者分享頁,同行者不同分享頁也不同。
  - **景點 = 資料;趟次 = 排程**。
- **地圖**:Leaflet + OpenStreetMap,CDN 引用。
- **風格**:現代簡約(中性灰/白),主色可逐國調整(body class + CSS variables)。

---

## 1. 資料夾架構

```
D:\旅遊規劃\
├─ index.html                    # 個人總索引
├─ README.md                     # 使用者說明
├─ FORMAT_RULES.md               # 本檔
├─ assets/
│   ├─ css/common.css
│   └─ js/common.js              # hydrateSpot / renderMap / renderNav / setupLightbox
├─ templates/                    # HTML 樣板(不改本體)
│   ├─ trip-index.html
│   ├─ spot-detail.html          # 景點詳頁(area 或 spot 皆用同一份)
│   ├─ itinerary-day.html
│   ├─ transport.html
│   └─ map.html
├─ japan/                        # 一個國家一個資料夾(英文/romaji 路徑)
│   ├─ index.html                # 國家首頁
│   ├─ spots/
│   │   └─ <spot-slug>/
│   │       ├─ index.html        # 從 spot-detail 樣板複製,自動 hydrate
│   │       ├─ info.json         # 結構化資料 ★
│   │       ├─ _research.md      # (選填)原始情報稿,不對外顯示
│   │       └─ img/              # 圖片(含皮可敏明信片)
│   └─ trips/
│       └─ <YYYY-slug>/          # 如 2026-fujigoko
│           ├─ index.html
│           ├─ itinerary.html
│           ├─ day1.html…
│           ├─ transport.html
│           └─ map.html
```

### 命名慣例

- **資料夾與檔名**:小寫英文/romaji + `-`(kebab-case),不用中文與底線。
  - 景點:`kawaguchiko`、`oshino-hakkai`、`yamanakako`
  - 趟次:`2026-fujigoko`、`2027-spring-kyoto`
- **圖片檔名**:`<類型>-<兩位數編號>.<副檔名>`
  - 皮可敏明信片:`pikmin-postcard-01.png`
  - 景點照片:`photo-01.jpg`
  - 細分景點照片:`sub-<sub-slug>-01.jpg`
  - 地圖截圖:`map-overview.png`

---

## 2. `info.json` 完整規格

### 2.1 頂層欄位

| 欄位 | 型別 | 必填 | 說明 |
|---|---|---|---|
| `meta` | object | ✔ | 元資料(見 §2.2) |
| `slug` | string | ✔ | 等於資料夾名 |
| `name_zh` | string | ✔ | 顯示主標題 |
| `name_en`, `name_ja` | string | | 可空字串 |
| `country` | string | ✔ | 對應頂層國家資料夾名 |
| `region` | string | | 例:富士五湖、關西 |
| `level` | string | ✔ | `"area"`(複合區域)或 `"spot"`(單一景點) |
| `type` | string[] | ✔ | `lake`, `mountain`, `shrine`, `temple`, `park`, `museum`, `food`, `shopping`, `nature`, `photo-spot`, `onsen`, `landmark`, `city`, `theme-park`, `other` |
| `coordinates` | `{lat, lng}` | ✔ | Leaflet 地圖需要 |
| `address` | string | | |
| `google_maps_url` | string | | 空字串則 JS 自動用座標組 |
| `official_url` | string | | |
| `tags` | string[] | | 顯示於頁首 |
| `best_seasons` | string[] | | `spring`, `summer`, `autumn`, `winter` |
| `recommended_duration_hours` | number | | |
| `description_short` | string | ✔ | 一句話簡介(地圖 popup 用) |
| `description_long` | string | | 多段介紹 |
| `photos` | array | | **v3 新增** area 級大圖 hero(見 §2.15) |
| `overview` | object | | area 級用(見 §2.3) |
| `alerts` | array | | 臨時警告(見 §2.4)|
| `sub_spots` | array | | area 級的細分景點(見 §2.5)|
| `transportation` | object | | area 級的區內交通(見 §2.6)|
| `access_from_major_cities` | array | | 從主要城市前往(見 §2.7)|
| `viewing_tips` | array | | 觀景時段建議 — **v3 改為陣列**(見 §2.8)|
| `seasonal_calendar` | array | | 12 個月主題(見 §2.9)|
| `food` | object | | 餐飲(見 §2.10)|
| `lodging` | object | | 住宿(見 §2.11)|
| `sample_routes` | array | | 示範動線 — **v3 加 refs**(見 §2.12)|
| `pikmin_postcards` | object | | 明信片(見 §2.13)|
| `practical_notes` | object | | 實用注意(見 §2.14)|
| `nearby_spots` | string[] | | 相鄰景點 slug |
| `notes_for_planners` | string | | 給趟次規劃者的備註 |

**沒有的欄位可省略或填 `null`,樣板會自動隱藏對應區塊。**

### 2.2 `meta`

```json
"meta": {
    "compiled_date": "2026-07",              // 情報整理日期(必填)
    "currency": "JPY",                       // 幣別
    "language_note": "所有金額為日圓…",
    "research_source": "_research.md",       // 選填,底部會顯示連結
    "sources": [
        { "name": "富士河口湖町觀光聯盟", "url": "https://fujisan.ne.jp/" }
    ],
    "verification_pending": [
        "Pikmin Bloom 是否有山梨/富士專屬 Postcard Walk 官方活動。"
    ]
}
```

- `sources`:資料來源清單,顯示於底部摺疊區。**每項事實若來自不同來源,建議在敘述中加上 `(來源:X)`。**
- `verification_pending`:**明確標註哪些資訊未經驗證**。頁面會用醒目色塊顯示,警告使用者。

### 2.3 `overview`(area 級)

```json
"overview": {
    "geography": "湖面標高約 833 m…",
    "hub": "河口湖駅是富士急行線終點…",
    "sub_areas": [
        { "name": "南岸", "description": "河口湖車站、大池公園…" },
        { "name": "東岸", "description": "河口湖大橋…" }
    ]
}
```

### 2.4 `alerts`(臨時警告 / 資訊 — 顯眼置頂)

```json
"alerts": [
    {
        "level": "warning",                                // "critical" | "warning" | "info"
        "title": "天上山纜車長期休業:2026/05/11 – 2026/07/15",
        "date_range": { "start": "2026-05-11", "end": "2026-07-15" },
        "description": "此期間需改走登山道…",
        "affects_sub_spots": ["kachikachi-ropeway"]        // 可選:對應 sub_spot slug
    }
]
```

- **level 顏色**:critical(紅)/ warning(橘)/ info(藍)。
- 若 `affects_sub_spots` 有值,對應 sub_spot 卡片會自動顯示警告條。

### 2.5 `sub_spots`(細分景點)

每個 sub_spot 是一個物件,結構相對自由但推薦以下欄位:

```json
{
    "slug": "oishi-park",
    "name_zh": "大石公園",
    "name_en": "Oishi Park",
    "coordinates": { "lat": 35.5233, "lng": 138.7314 },
    "address": "山梨縣…",
    "opening_hours": "全日開放(24 小時)",
    "admission_fee": "免費",
    "duration_minutes": 60,
    "features": [                                          // 1-3 個要點,精簡有力
        "湖北岸最有名的『富士山+湖+花田』正面拍照點"
    ],
    "bus_access": "紅線『河口湖自然生活館』站",
    "parking": "免費,約 150 車位",
    "attached_facilities": ["河口湖自然生活館", "…"],       // 選填
    "google_maps_url": "https://…",
    "official_url": "",
    "tags": ["拍照", "花田"],
    "pikmin_postcard_hint": true,                          // 有明信片機位就 true,地圖上用綠 marker
    "alert_ref": "…",                                      // 若有 alerts.affects_sub_spots 對應,顯示警告
    "thumbnail": "img/sub-oishi-park.jpg"                  // 選填,卡片縮圖;無則自動用 emoji + 主題色 fallback
}
```

- `pikmin_postcard_hint`:提示此細分景點是明信片機位;地圖顯示綠色 marker、卡片右上角綠色 badge。
- `thumbnail`:相對路徑,無此欄位時卡片會依 tags/名稱自動選 emoji + 漸層底(規則見 `common.js` 的 `THUMB_RULES`)。
- **不要為每個 sub_spot 獨立建資料夾**,除非它會被單獨當成整個 spot 引用。

#### v3 新增可選欄位(觸發詳情 Modal)

當一個 sub_spot 有下列**至少一項**時,卡片右上角自動顯示「🔍 詳情」按鈕;點擊開全螢幕 modal 呈現。

```json
{
    "slug": "tenmangu-honden",
    "…": "…",
    "gallery": [                                          // 多張圖片,modal 內以網格展示,支援 lightbox
        { "file": "img/tenmangu-honden-1.jpg", "caption": "本殿正面" },
        { "file": "img/tenmangu-honden-2.jpg", "caption": "御神木" }
    ],
    "detailed_description": "長段介紹(多段用『\\n\\n』分段)。\n\n第二段。",
    "own_food_recommendations": [                         // 此 sub_spot 專屬美食(區別於 area 級 food)
        { "name": "境內茶屋 抹茶+梅ヶ枝餅", "notes": "700 円上下" }
    ]
}
```

- **何時該補這三個欄位?** 該 sub_spot 資訊量大(重點景點、有多張圖、有深度故事、有專屬美食)時。輕度景點僅填基本欄位即可,別為了「湊功能」硬填。
- 三個欄位可獨立出現或組合,只有 gallery 也 OK。

### 2.6 `transportation`(區內)

```json
"transportation": {
    "local_bus": {
        "system_name": "河口湖周遊巴士",
        "hub": "河口湖駅",
        "fare_single_adult": 1500,
        "ic_card_supported": false,
        "lines": [
            {
                "name": "紅線(河口湖線 Red)",
                "route": "河口湖駅 → 湖東岸 → 湖北岸 → 大石公園",
                "frequency": "約 15 分一班",
                "usage": "最常用線"
            }
        ],
        "passes": [
            { "name": "一日券", "price_adult": 1500, "notes": "…" }
        ],
        "notes": "周遊觀光巴士不能用 Suica/PASMO…"
    },
    "bike": {
        "rental_price_start_regular": 1500,
        "rental_price_start_electric": 2500,
        "loop_distance_km": 20,
        "loop_duration_hours_relaxed": 3,
        "loop_duration_hours_with_stops": 6,
        "recommended_half_day_route": "…",
        "cautions": "…"
    },
    "walk_estimates": [
        { "from": "河口湖駅", "to": "天上山纜車山下站", "minutes": 15 }
    ],
    "taxi": {
        "starting_fare": 750,
        "typical_full_loop_fare": "4,000–6,000",
        "guided_charter_2h": "12,000–15,000 起",
        "notes": "…"
    }
}
```

### 2.7 `access_from_major_cities`

```json
"access_from_major_cities": [
    {
        "origin": "東京(新宿)",
        "options": [
            {
                "mode": "特急『富士回遊』",
                "route": "…",                              // 選填
                "duration": "1h53m",
                "cost_total": 4200,                        // 或 cost: "字串"
                "cost_breakdown": "乘車券 2,580 + 特急券 1,620",
                "frequency": "一天 3 往返",
                "notes": "全車指定席…",
                "booking_url": "https://…"
            }
        ]
    }
]
```

### 2.8 `viewing_tips`(v3 陣列 + row.type 通用結構)

**新 schema:陣列,每個元素是一個「觀景主題」,含 title/icon/rows/footnote。**

```json
"viewing_tips": [
    {
        "title": "拍照重點時段",
        "icon": "📷",
        "rows": [
            { "label": "最佳時段", "value": "早上 8-10 點" },
            { "type": "spots", "label": "推薦位置", "tags": ["太鼓橋", "楼門"] },
            {
                "type": "list",
                "label": "成立條件",
                "items": ["風速 ≤ 2 m/s", "湖面平靜"]
            }
        ]
    },
    {
        "title": "季節人潮指數",
        "icon": "👥",
        "rows": [
            { "type": "bar-chart", "label": "1 月 初詣", "percent": 100 },
            { "type": "bar-chart", "label": "平常週末", "percent": 45 }
        ],
        "footnote": "1/1–1/3 初詣期間人潮爆棚。"
    },
    {
        "title": "拍照禁忌",
        "icon": "⚠️",
        "rows": [
            { "type": "note", "value": "本殿內部禁止拍攝;三腳架請避免堵路。" }
        ]
    }
]
```

**`row.type` 允許值:**

| type | 用途 | 必要欄位 |
|---|---|---|
| (省略) | 預設 key-value 一行 | `label`, `value` |
| `list` | 條列多項 | `label`, `items[]` |
| `spots` | 標籤群組 | `label`, `tags[]` |
| `bar-chart` | 橫向 bar 圖(百分比) | `label`, `percent`(0–100) |
| `note` | 純敘述無 label | `value` |

**每個觀景主題**(tip)有:
- `title` — 主題名
- `icon` — Emoji(選填,顯示於標題左)
- `rows[]` — 內容列
- `footnote` — 底部小字備註(選填)

**向後相容**:如果 `viewing_tips` 是舊物件形式(v2 富士山專用 `sakasa_fuji`/`sunrise_sunset`/`diamond_fuji_note`/`fuji_visibility`),`common.js` 會自動轉為新陣列並印 deprecation warning。**新 agent 一律用新陣列 schema。**

### 2.9 `seasonal_calendar`

```json
"seasonal_calendar": [
    { "month": 1, "themes": ["冬花火", "晴天率最高"], "highlights": "逆富士機率高" },
    …12 個月都要有
]
```

### 2.10 `food`

```json
"food": {
    "specialties": [
        { "name": "餺飥麵", "description": "…" }
    ],
    "restaurants": [
        {
            "id": "kasa-no-ya",                          // v3 必填(kebab-case),讓 sample_routes 能引用
            "name": "ほうとう不動 東戀路店",
            "type": "餺飥麵",
            "signature": "不動ほうとう 約 1,210 円",
            "address": "…",
            "notes": "…"
        }
    ],
    "convenience_note": "Lawson 河口湖駅前店…"
}
```

- **`id`(v3 新增)**:kebab-case,同一景點內須唯一;render 時每張 restaurant 卡片會加 `id="rest-<id>"`,`sample_routes[].stops[].refs.restaurants[]` 可引用。缺 `id` 的餐廳仍會顯示,只是無法被引用。

### 2.11 `lodging`

```json
"lodging": {
    "areas": [
        {
            "area": "河口湖車站週邊",
            "pros": ["交通方便"],
            "cons": ["難有窗景直對富士山"],
            "recommendations": [
                { "name": "K's House Mt. Fuji", "category": "hostel", "notes": "…" }
            ]
        }
    ]
}
```

`category` 建議值:`hostel`, `business hotel`, `hotel`, `onsen ryokan`, `onsen hotel`, `luxury glamping`, `guesthouse`。

### 2.12 `sample_routes`(v3 加 refs + mini-map)

```json
"sample_routes": [
    {
        "name": "A. 經典正面富士(公共交通)",
        "duration": "1 day",
        "style": "photo-tour",
        "stops": [
            { "time": "07:00", "activity": "河口湖駅出發", "note": "搭紅線第一班" },
            {
                "time": "09:30",
                "activity": "參道午餐 + 梅ヶ枝餅",
                "note": "現烤最好吃",
                "refs": {                                       // v3 新增:引用其他資料節點
                    "sub_spots": ["seisando"],                  // 對應 sub_spots[].slug
                    "restaurants": ["kasa-no-ya"]               // 對應 food.restaurants[].id
                }
            },
            {
                "time": "14:00",
                "activity": "自訂拍照點(不對應 sub_spot)",
                "coordinates": { "lat": 33.52, "lng": 130.53 }  // 選填:直接給座標,用於 mini-map
            }
        ]
    }
]
```

**每個 stop 支援的欄位**:

| 欄位 | 說明 |
|---|---|
| `time` | 時間標籤 |
| `activity` | 主要行為敘述 |
| `note` | 補充備註 |
| `refs.sub_spots[]` | 引用 sub_spot slug;點擊 chip 跳轉並閃現高亮 |
| `refs.restaurants[]` | 引用 restaurant id;同上 |
| `coordinates` | 選填座標;沒有 refs 但想上 mini-map 時用 |

**渲染效果**:
1. Tabs 切換多條動線,一次看一條。
2. 每條路線 tab 內嵌 **mini-map**:依 stops 順序取座標(先 `coordinates`,再從 `refs.sub_spots` 查 sub_spot 座標),畫成折線圖 + 編號 marker。
3. 每個 stop 底下顯示 **refs chip**;點擊跳轉 + 目標卡片閃現高亮 2 秒。
4. 如果沒有任何 stop 有座標,mini-map 自動隱藏。

頁面會顯示為 **tabs 切換**,一次看一條動線。

### 2.13 `pikmin_postcards`

```json
"pikmin_postcards": {
    "status": "unconfirmed-official",                      // 見下方
    "official_walk": false,
    "notes": "…",
    "recommended_spots_slugs": ["oishi-park", "ubuyagasaki"], // 對應 sub_spot slug
    "images": [
        { "file": "img/pikmin-postcard-01.png", "caption": "皮可敏明信片 01" }
    ]
}
```

**`status` 允許值**:
- `"confirmed"`:已確認 Niantic 官方 Postcard Walk 活動。
- `"unconfirmed-official"`:沒有官方活動,但玩家造訪可能取得地標明信片。**預設值**,若無法驗證請用此值。
- `"location-based-only"`:僅有地標明信片,無其他活動。

`recommended_spots_slugs` 對應 sub_spot 的 slug;頁面會產生錨點連結,點擊跳到該 sub_spot 卡片。

### 2.14 `practical_notes`

```json
"practical_notes": {
    "peak_seasons": ["黃金週 4/29–5/6", "…"],
    "peak_hour_note": "週末產屋崎…上午 8–10 點人潮最擁…",
    "payment": "…",
    "wifi": "…",
    "weather_clothing": "…",
    "misc": ["行李寄物櫃 300–700 円", "…"]
}
```

### 2.15 `photos`(v3 新增 — area 級 hero gallery)

在 `.page-header` 之下、`#quick-nav` 之上顯示 3–8 張大圖網格,超過 8 張自動截斷取前 8 張。

```json
"photos": [
    {
        "file": "img/tenmangu-honden.jpg",
        "caption": "太宰府天満宮 本殿",
        "credit": "Wikimedia Commons CC BY-SA",
        "alt": "本殿正面照片(選填,無則用 caption)"
    }
]
```

- `file` 必填。相對路徑(建議 `img/xxx.jpg`)或 https URL(可以是外部圖片來源)。
- `caption`:圖片標題,hover 時顯示。
- `credit`:授權/來源標註,顯示於 caption 下方小字。**若使用他人授權圖片(Wikimedia Commons、政府開放資料),必填 credit**。
- `alt`:無障礙描述,選填。

**排版邏輯**:
- 1 張:單張橫幅(320 px 高)
- 2 張:2 等寬(280 px)
- 3 張:3 等寬(220 px)
- 4 張:2×2(200 px)
- 5–8 張:第一張大(2×2 格),其他小(1×1 格)排列成馬賽克

**Lightbox**:每張圖 hover 時 caption 淡入;點擊放大(用既有 `.lightbox`)。

---

## 3. HTML 樣板結構

`templates/spot-detail.html` 為所有景點頁的骨架。**複製到 `<country>/spots/<slug>/index.html` 後,只需修改**:
- `<title>` 中的 `{{name_zh}}`(或讓 JS 動態替換)
- `<body class="c-{{country}}">`
- `<div id="nav" data-country="{{country}}" data-title="{{name_zh}}">`

其餘所有內容由 `hydrateSpot('info.json')` 從 JSON 自動渲染。

### 3.1 頁面區塊(區塊 id 對應 JS render 函式)

| 區塊 id | JS render 函式 | 資料來源 |
|---|---|---|
| `quick-nav` | `renderQuickNav()` | 自動掃 `h2[id]` |
| `photos` | `renderPhotos()` **v3** | `photos[]` |
| `alerts` | `renderAlerts()` | `alerts[]` |
| `overview` | `renderOverview()` | `overview` |
| `sub-spots` | `renderSubSpots()` | `sub_spots[]` + 自動繪迷你地圖 |
| `transportation` | `renderTransportation()` | `transportation` |
| `access-from` | `renderAccessFrom()` | `access_from_major_cities[]` |
| `viewing-tips` | `renderViewingTips()` **v3 陣列** | `viewing_tips[]` |
| `seasonal-calendar` | `renderSeasonalCalendar()` | `seasonal_calendar[]` |
| `food` | `renderFood()` | `food`(restaurants 每張加 `id="rest-<id>"`) |
| `lodging` | `renderLodging()` | `lodging` |
| `sample-routes` | `renderSampleRoutes()` | `sample_routes[]` + `renderRouteMiniMap` **v3** |
| `pikmin-postcards` | `renderPikminPostcards()` | `pikmin_postcards` |
| `practical-notes` | `renderPracticalNotes()` | `practical_notes` |
| `sources` | `renderSources()` | `meta.sources` + `meta.verification_pending` |

**v3 全域 delegates(由 `init()` 掛載)**:
- `attachRefsHighlight()` — 點擊 `.ref-chip` 跳錨點 + 目標卡片閃現高亮 2 秒。
- `attachSubSpotDetailHandler()` — 點擊 `.detail-btn` 開 sub_spot 詳情 modal。
- `setupLightbox()` — `[data-lightbox-src]` 任何元素點擊放大。

**沒有資料的區塊會被 JS 自動隱藏**(連 `<h2>` 也不會刻意隱藏,但可用 CSS 隱藏空 section 上的 h2 — 未來若視覺不佳可加規則)。

### 3.2 資料欄位到 HTML 的映射

`data-field="xxx"` 屬性的元素會被 `fillBasicFields()` 自動填入 `info.xxx` 值:
- 字串:直接寫入 `textContent`
- `tags`(陣列):渲染為 `<span class="tag">` 集合
- `coordinates`(物件):寫成 `"lat, lng"`
- `google_maps_link`(特殊):自動組出連結

---

## 4. 頁面之間的相對路徑

- 個人索引 → 國家首頁:`japan/index.html`
- 國家首頁 → 趟次首頁:`trips/<slug>/index.html`
- 趟次首頁 → 景點詳頁:`../../spots/<slug>/index.html`
- 景點詳頁 → 資源:`../../../assets/css/common.css`
- **絕對不要用 `file://` 或以 `/` 開頭的絕對路徑**(GitHub Pages 會爆)。
- **本機雙擊 HTML 即可運作**(不需要 http server)。做法:每個景點的 `index.html` 內含 `<script id="spot-info-inline">window.SPOT_INFO = {…};</script>`,由 `build.py` 從 `info.json` 自動生成。JS 優先用 inline;沒有 inline 才 fetch(給 GitHub Pages 這種 http 環境)。
- **改完 `info.json` 後必須執行同步**:雙擊 `build.bat` 或在專案根跑 `python build.py`。否則 HTML 顯示的是舊資料。

---

## 5. 皮可敏明信片呈現規則

- **重要**:區分「官方 Postcard Walk」與「地標明信片(自動)」,用 `status` 欄位標明。
- 未經驗證的請用 `"unconfirmed-official"`,並於 `meta.verification_pending` 追加驗證項目。
- 景點頁 `#pikmin-postcards` 區塊會自動呈現:狀態標籤 + 說明 + 建議機位錨點連結 + 明信片網格(lightbox 可放大)。
- 迷你地圖上 `pikmin_postcard_hint: true` 的 sub_spot 用綠色 marker。

---

## 6. 給下一個 agent 的工作流程

### 6.1 新增景點(尚無資料)

1. 在 `<country>/spots/` 建 `<slug>/` 資料夾。
2. **先做情報收集**:寫 `_research.md`(純 Markdown,不套格式),盡量涵蓋:
   - 地理概觀、交通樞紐、細分景點清單(每個含地址、時間、費用、Google Maps)
   - 觀景時段建議、季節資訊
   - 餐飲、住宿、示範動線、實用注意
   - 從東京/大阪等主要城市前往
   - 皮可敏明信片對應
   - 資料來源、待驗證項目
3. **結構化到 `info.json`**:依 §2 規格填。**每筆事實都要能追溯到 sources 之一**,不確定的加入 `verification_pending`。
4. **複製 `templates/spot-detail.html`** 為 `index.html`,只改 `<title>`、`<body class>`、nav data-*。
5. **建 `img/` 資料夾**放圖片(明信片、景點照)。
6. 用 http server 開頁面測試。

### 6.2 補完既有景點(minimal → full)

1. 讀取現有 `info.json` 的 `notes_for_planners` 和 `meta.verification_pending`。
2. 依 §6.1 步驟 2–4 補齊資料。**不要新建重複景點資料夾**。
3. 更新 `notes_for_planners` 記錄補齊進度。

### 6.3 新增趟次

1. 在 `<country>/trips/` 建 `<YYYY-slug>/`。
2. 複製 `templates/{trip-index, itinerary-day, transport, map}.html`。
3. 於 `map.html` 修改 `SPOT_LIST = ['slug1', 'slug2', …]` 決定引用的景點。
4. 於 `dayN.html` 用 `<a href="../../spots/<slug>/index.html">` 引用景點頁,不重複景點內容。

---

## 7. 給 agent 的行為守則

1. **不改樣板本體**(`templates/*.html`),只複製後填內容。
2. **不改 `common.js` 的 render 函式**,除非需要新增 info.json 欄位(此時同步更新 §2 規格)。
3. **不改 `common.css` 的 `:root` tokens**,除非使用者要求。要新增樣式就追加到檔案底部。
4. **座標寫入 `info.json` 或 `sub_spots[].coordinates`,不要硬編碼在 HTML 內**。
5. **不用 emoji 塞滿版面**;圖示保持少量、統一。
6. **HTML `lang="zh-TW"`,charset `UTF-8`**。
7. 每頁 `<title>` 格式:`<頁面主題> — <趟次名或景點名> — 旅遊規劃`。
8. **相對路徑**,絕對不用 `file://` 或以 `/` 開頭。
9. **每筆事實可追溯到 `meta.sources`**;無法確認的加入 `meta.verification_pending`,不要假裝已驗證。
10. 若使用者要求打破以上規則,以使用者要求為準,**並於回應中說明變動,方便本檔更新**。
