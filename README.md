# Louis Li 個人電子名片

這是獨立的初次社交名片，網址為 https://links.cwli.dev/。維護版次 2.3.1（2026-12-01）。本機專案在 `C:\Users\Louis\Desktop\links`，預覽為 http://127.0.0.1:5502/index.html。

2.3.0 進站先顯示淺藍 Logo 開場，倒數 3、2、1，再自動接續慢速分區組裝。開場可點「直接進入」或按 Escape 跳過整段演出，立即使用完整名片；減少動態偏好也直接閱讀。背景分頁會停止倒數，返回後接續。開場顯示的是播放進度，沒有模擬網路下載百分比；倒數與淡出時間集中在 `arrival.js` 的 `COUNTDOWN`（3000ms）和 `DEPARTURE`（260ms）。

組裝依標誌、姓名照片、聯絡、專長、網站、招呼與頁尾逐區播放；2.3.1 將一般桌面從約 32.5 秒調整為 27.2 秒，速度約提高兩成。短螢幕依區塊高度分批，時間略長。每個元件保留 1.5 秒游標動作，每區開始前 450ms 平移、完成後停留 650ms；調整時間請修改 `assembly.js` 的 `CONFIG`。三秒開場倒數維持原設定，完成後仍可從頁首「看組裝」重播。

底部控制列只在播放／暫停時顯示，提供暫停、跟隨與略過。跟隨會先移動到可見區域再組裝，手動捲動／滑動／方向鍵會關閉跟隨；可點「跟隨」重新開啟。捲動和組裝共用播放時鐘，暫停時兩者都會停止。按 R 可選擇播放，播放期間按空白鍵暫停／繼續，Escape 略過。完成後控制列與播放期間的底部留白一併收起。

手機四個聯絡入口使用一列純圖示，保留螢幕閱讀器可辨識的名稱；桌面維持圖示加文字。「儲存聯絡人」保留文字按鈕。主畫面圖示沿用目前淺藍 I3 Logo，iPhone 透過 `apple-touch-icon.png` 載入，其他瀏覽器可使用 `site.webmanifest` 指定的 192／512px 圖示。

主要行動為聯絡方式及儲存聯絡人。1.0.1 移除的作品集與技術筆記入口仍未輸出。

| 想修改的內容 | 檔案 |
| --- | --- |
| 姓名、職稱、聯絡方式、專長與網站入口 | `profile.js` |
| 配色、排版、手機樣式 | `styles.css` |
| 頁面區塊與無 JavaScript 後備內容 | `index.html` |
| 資料輸出、vCard 聯絡人下載 | `app.js` |
| HELLO／姓名粒子、顏色與密度 | `particles.js` |
| 多游標組裝與播放時間軸 | `assembly.js` |
| 開場 Logo 倒數、跳過與自動組裝銜接 | `arrival.js`、`arrival.css` |
| 組裝生命週期與站內結構檢查 | `scripts/check-card.mjs` |
| 本人照片 | `assets/portrait.jpg` |
| iPhone 加入主畫面圖示 | `apple-touch-icon.png` |
| 網頁 App 名稱、啟動網址與圖示 | `site.webmanifest`、`assets/app-icon-*.png` |

使用本機圖片與 Bootstrap Icons，不需要安裝前端套件。圖示授權位於 `assets/icons/LICENSE.md`。更新靜態資源時同步修改 `index.html` 的快取參數。

改版前的完整本機 HTML（含原照片與未提交修改）已保存於 `C:\Users\Louis\Desktop\CWLI\backups\links-before-social-redesign-2026-12-01.html`。歷史版本也保存在 Git。

1.0.1 完整原始碼 ZIP 在 `C:\Users\Louis\Desktop\CWLI\backups\links-1.0.1-before-assembly-2026-12-01.zip`。先前各版的發布記錄保存在本機 `.preview`；本次核對記錄使用 `.preview/release-2.3.1.json`。

2.2.0 已實測桌面與 320×568 手機版、分區跟隨、暫停、取消與恢復跟隨、自然完成及內容還原。手機四圖示皆為 56px 高，儲存聯絡人底部為 416px，無水平溢出；頁尾 Email 組裝時底部 424px，控制列頂部 492px，沒有遮擋。已核對主畫面 PNG 尺寸與設定；iPhone 真機加入主畫面的呈現需由裝置確認。聯絡資料沿用原名片。

2.3.0 已實測桌面與 320×568 開場、自動交接、按鈕與 Escape 跳過。手機開場沒有水平溢出，「直接進入」高 48px、底部約 465px；自動交接後焦點位於組裝控制列，跳過後全部名片節點恢復可操作。

執行 `node scripts/check-card.mjs` 可檢查分區順序、元件動作時間、閱讀停留、巢狀群組、手機分批、暫停捲動、跟隨取消、圖示 PNG、倒數交接、跳過競態、背景續播與內容還原，目前 22／22 組通過。瀏覽器外觀與真實裝置行為需分別檢查。

修改後可用 VS Code Live Server 預覽，再以繁體中文 Git 訊息提交。正式網站沿既有 GitHub Pages 設定發布。
