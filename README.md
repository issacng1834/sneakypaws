# SneakyPaws 鬼祟肉球

復古掌上遊戲機風格嘅全端多品種電子寵物遊戲，支援網頁版及透過 Capacitor 打包成 Android APK。全套後端採用 **100% 免費嘅 Cloudflare Workers + Cloudflare D1**（絕無 Durable Objects）。

## 專案目錄結構

```text
=SneakyPaws/
├── README.md
├── worker/                         # Cloudflare Workers + D1 後端
│   ├── package.json
│   ├── tsconfig.json
│   ├── wrangler.toml               # D1 綁定設定
│   ├── schema.sql                  # SQLite 資料表結構
│   └── src/
│       ├── index.ts                # Worker API 路由與心跳結算
│       ├── settlement.ts           # 伺服器時間離線扣減、成長進化與功課結算
│       ├── gameData.ts             # 6 大品種數值、道具與搞笑功課庫
│       └── types.ts                # TypeScript 型別定義
└── web/                            # Next.js (App Router) + Tailwind + Capacitor 前端
    ├── package.json
    ├── next.config.ts              # output: 'export' 靜態匯出供 Capacitor 使用
    ├── capacitor.config.ts
    ├── tailwind.config.ts
    └── src/
        ├── app/
        │   ├── globals.css
        │   ├── layout.tsx
        │   └── page.tsx
        ├── hooks/
        │   └── useSyncPolling.ts   # 4 秒智能輪詢（閒置 > 60s 或背景自動暫停）
        ├── lib/
        │   ├── api.ts              # Worker API 串接（未設網址時自動降級本機示範）
        │   ├── gameData.ts         # 品種資料、道具與公園短語
        │   ├── notificationHelper.ts # Capacitor 本地手機推送通知預留
        │   ├── sound.ts            # Web Audio API 8-bit 音效與呼嚕／喵叫合成
        │   └── types.ts
        └── components/
            ├── PixelCatSvg.tsx     # 6 大品種 × 4 階段 × 3 成貓型態 × 4 表情 SVG 像素貓
            ├── HandheldShell.tsx   # 復古掌機外殼、LCD 螢幕與實體按鍵
            ├── LoginAndAdopt.tsx   # 暱稱 + 6 位數編號登入與 6 大品種領養
            ├── RoomScreen.tsx      # 養貓主畫面、角落貓砂盆、8 秒抓包與派心心
            ├── TeaserMiniGame.tsx  # 逗貓棒撲撲樂小遊戲
            ├── HomeworkModal.tsx   # 每日 3 份搞笑功課、裝備道具與功課日記
            ├── VisitPanel.tsx      # 好友／隨機串門、偷食肉泥、幫手鏟屎與留言簿
            ├── CentralPark.tsx     # 中央公園派對房與 5 秒搶魚乾對決
            └── MeowAcademyApp.tsx  # 遊戲主控制器
```

---

## 部署步驟

### 1. 建立並部署 Cloudflare D1 + Worker 後端
```bash
cd worker
npm install
npx wrangler d1 create sneakypaws-db
# 將輸出嘅 database_id 填入 worker/wrangler.toml
npx wrangler d1 execute sneakypaws-db --remote --file=schema.sql
npx wrangler deploy
```

### 2. 啟動或建置 Next.js 前端
在 `web/.env.local` 設定剛部署好嘅 Worker 網址：
```env
NEXT_PUBLIC_API_URL=https://sneakypaws-api.<你的子網域>.workers.dev
```
本地開發或靜態建置：
```bash
cd web
npm install
npm run dev       # 本地預覽
npm run build     # 輸出靜態檔至 web/out/
```

### 3. 透過 Capacitor 打包 Android APK
```bash
cd web
npm run build
npm install @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android   # 於 Android Studio 建置 APK
```
