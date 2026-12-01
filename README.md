# Louis Li 個人電子名片

這是獨立的初次社交名片，網址為 https://links.cwli.dev/。維護版次 1.0.1（2026-12-01）。本機專案在 `C:\Users\Louis\Desktop\links`，預覽為 http://127.0.0.1:5502/index.html。

1.0.1 暫時移除作品集與技術筆記入口，主要行動為聯絡方式及儲存聯絡人。

| 想修改的內容 | 檔案 |
| --- | --- |
| 姓名、職稱、聯絡方式、專長與網站入口 | `profile.js` |
| 配色、排版、手機樣式 | `styles.css` |
| 頁面區塊與無 JavaScript 後備內容 | `index.html` |
| 資料輸出、vCard 聯絡人下載 | `app.js` |
| HELLO／姓名粒子、顏色與密度 | `particles.js` |
| 本人照片 | `assets/portrait.jpg` |

使用本機圖片與 Bootstrap Icons，不需要安裝前端套件。圖示授權位於 `assets/icons/LICENSE.md`。更新靜態資源時同步修改 `index.html` 的快取參數。

改版前的完整本機 HTML（含原照片與未提交修改）已保存於 `C:\Users\Louis\Desktop\CWLI\backups\links-before-social-redesign-2026-12-01.html`。歷史版本也保存在 Git。

已用瀏覽器確認桌面、430px 與 320px 排版、聯絡入口、粒子暫停及切換。已實際下載 vCard 並核對姓名、電話、Email。手機聯絡人 App 的匯入畫面依裝置而定。

修改後可用 VS Code Live Server 預覽，再以繁體中文 Git 訊息提交。正式網站沿既有 GitHub Pages 設定發布。
