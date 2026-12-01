# Louis Li 個人電子名片

這是獨立的初次社交名片，網址為 https://links.cwli.dev/。維護版次 2.1.0（2026-12-01）。本機專案在 `C:\Users\Louis\Desktop\links`，預覽為 http://127.0.0.1:5502/index.html。

2.1.0 採用開放式淺藍版面，預設直接顯示完整名片。聯絡方式與儲存聯絡人優先呈現，訪客可從頁首「看組裝」自行播放約 3 秒的多游標組裝效果；頁面不再設進站介紹。

底部控制列只在播放期間顯示，已移除跟隨與倍速控制。按 R 可選擇播放組裝；播放期間按空白鍵暫停／繼續，Escape 略過演出並顯示完整名片。按鈕與連結保留原生鍵盤操作。

主要行動為聯絡方式及儲存聯絡人。1.0.1 移除的作品集與技術筆記入口仍未輸出。

| 想修改的內容 | 檔案 |
| --- | --- |
| 姓名、職稱、聯絡方式、專長與網站入口 | `profile.js` |
| 配色、排版、手機樣式 | `styles.css` |
| 頁面區塊與無 JavaScript 後備內容 | `index.html` |
| 資料輸出、vCard 聯絡人下載 | `app.js` |
| HELLO／姓名粒子、顏色與密度 | `particles.js` |
| 多游標組裝與播放時間軸 | `assembly.js` |
| 組裝生命週期與站內結構檢查 | `scripts/check-card.mjs` |
| 本人照片 | `assets/portrait.jpg` |

使用本機圖片與 Bootstrap Icons，不需要安裝前端套件。圖示授權位於 `assets/icons/LICENSE.md`。更新靜態資源時同步修改 `index.html` 的快取參數。

改版前的完整本機 HTML（含原照片與未提交修改）已保存於 `C:\Users\Louis\Desktop\CWLI\backups\links-before-social-redesign-2026-12-01.html`。歷史版本也保存在 Git。

1.0.1 完整原始碼 ZIP 在 `C:\Users\Louis\Desktop\CWLI\backups\links-1.0.1-before-assembly-2026-12-01.zip`。2.0.0 的發布記錄保存在本機 `.preview/release-2.0.0.json`；2.1.0 的提交、流程終態與檔案比對記錄預計保存於 `.preview/release-2.1.0.json`。

2.1.0 已實測 320×568 手機版的五個聯絡動作均可見，儲存聯絡人按鈕底部為 467px；桌面版無水平溢出。聯絡資料沿用原名片。

執行 `node scripts/check-card.mjs` 可檢查組裝程式與站內結構，目前 10／10 組通過。瀏覽器外觀與真實裝置行為需分別檢查。

修改後可用 VS Code Live Server 預覽，再以繁體中文 Git 訊息提交。正式網站沿既有 GitHub Pages 設定發布。
