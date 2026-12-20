# SneakyPaws 工作區自動發佈規則

每次於本專案新增功能、修復 Bug 或修改任何程式碼後，**必須**嚴格依照以下順序執行：

1. **自動遞增版本號**：
   - 執行 `node scripts/bump-version.js`，自動將 `web/src/config/version.ts` 嘅版本號尾數加 1（例如 `v1.0.0` → `v1.0.1`）。
2. **驗證前端編譯**：
   - 進入 `web/` 執行 `npm.cmd run build`，確保 Next.js 編譯與 TypeScript 型別檢查零報錯。
3. **如修改過後端或資料庫**：
   - 若有修改 `worker/` 程式碼，執行 `cd worker; npx.cmd wrangler deploy` 更新上線。
   - 若有新增 D1 SQL 結構，須同步執行 `npx.cmd wrangler d1 execute sneakypaws-db --remote --file=<sql檔> --yes`。
4. **自動推送上 GitHub 觸發 Vercel 部署**：
   - 確認 `.env.local` 及 `.dev.vars` 已被 `.gitignore` 排除。
   - 執行 `git add .`、`git commit -m "<簡潔繁體中文更新摘要>"` 及 `git push origin main`。
