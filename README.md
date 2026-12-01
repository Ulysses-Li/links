# Louis Li 個人電子名片

這是獨立的初次社交名片，網址為 https://links.cwli.dev/。維護版次 2.0.0（2026-12-01）。本機專案在 `C:\Users\Louis\Desktop\links`，預覽為 http://127.0.0.1:5502/index.html。

2.0.0 重新設計淺藍名片與進站場景。訪客可讓六個游標（手機三個）逐段組裝姓名、照片、聯絡方式、專長與網站入口，最後顯示互動粒子招呼。按「直接看名片」立即閱讀；同分頁再次進入、分享錨點及減少動態偏好會直接顯示內容。

底部控制列提供播放／暫停、重播、跟隨、速度及完成。空白鍵播放／暫停，R 重播，A 切換跟隨，Escape 結束。按鈕與連結保留原生鍵盤操作。手動捲動會關閉跟隨，點聯絡入口會立即完成演出。

主要行動為聯絡方式及儲存聯絡人。1.0.1 移除的作品集與技術筆記入口仍未輸出。

| 想修改的內容 | 檔案 |
| --- | --- |
| 姓名、職稱、聯絡方式、專長與網站入口 | `profile.js` |
| 配色、排版、手機樣式 | `styles.css` |
| 頁面區塊與無 JavaScript 後備內容 | `index.html` |
| 資料輸出、vCard 聯絡人下載 | `app.js` |
| HELLO／姓名粒子、顏色與密度 | `particles.js` |
| 多游標組裝、進站與播放時間軸 | `assembly.js` |
| 組裝生命週期與站內結構檢查 | `scripts/check-card.mjs` |
| 本人照片 | `assets/portrait.jpg` |

使用本機圖片與 Bootstrap Icons，不需要安裝前端套件。圖示授權位於 `assets/icons/LICENSE.md`。更新靜態資源時同步修改 `index.html` 的快取參數。

改版前的完整本機 HTML（含原照片與未提交修改）已保存於 `C:\Users\Louis\Desktop\CWLI\backups\links-before-social-redesign-2026-12-01.html`。歷史版本也保存在 Git。

1.0.1 完整原始碼 ZIP 在 `C:\Users\Louis\Desktop\CWLI\backups\links-1.0.1-before-assembly-2026-12-01.zip`。這次發布的提交、流程終態與檔案比對記錄在本機 `.preview/release-2.0.0.json`。

已用瀏覽器確認桌面、430px 與 320px 排版、六／三個游標、同時選框、暫停、倍速、R 重播、Escape 完成及內容還原。320×568 的進站按鈕高 44px，第二顆按鈕底部為 476px，無水平溢出。已實際下載 vCard 並核對姓名；聯絡資料沿用原名片。手機聯絡人 App 的匯入畫面依裝置而定。

執行 `node scripts/check-card.mjs` 可檢查正式組裝程式的排程、暫停、完成清理、進站跳過競態、動態偏好及聯絡動作，目前 10／10 組通過。瀏覽器外觀與真實裝置行為需分別檢查。

修改後可用 VS Code Live Server 預覽，再以繁體中文 Git 訊息提交。正式網站沿既有 GitHub Pages 設定發布。
