# SneakyPaws (鬼祟肉球) Workspace Instructions

請嚴格遵守以下自動發佈工作流（所有介面文字維持香港繁體中文）：

1. 每次修改程式碼或新增功能後，必須先執行 `node scripts/bump-version.js` 遞增 `web/src/config/version.ts` 版本號。
2. 執行 `cd web; npm.cmd run build` 確認前端編譯無誤。
3. 如有修改 `worker/` 或 SQL，必須執行 `cd worker; npx.cmd wrangler deploy` 更新 Cloudflare Worker（及對應遠端 D1 指令）。
4. 最後執行 `git add .`、`git commit -m "<繁體中文更新摘要>"` 及 `git push origin main` 推送上 GitHub，觸發 Vercel 自動發佈。
5. 嚴禁將 `.env.local`、`.dev.vars` 或真實 `ADMIN_PASSWORD` 寫入前端程式碼或推上 GitHub。
