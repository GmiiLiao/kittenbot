# KittenBot User Extensions (`kblock.kittenbot.cc` 1.89.25)

> ⚠️ **重要提醒（在 `kblock.kittenbot.cc` 使用「URL 導入」時）**：
> 請**不要**直接複製上方檔案列表點進去的 `https://github.com/.../blob/main/...` 網頁網址（GitHub 的 `blob` 網頁沒有 CORS 標頭，瀏覽器會報 `request failure`）。
> 請直接複製下方表格中的 **`raw.githubusercontent.com`** 或 **`gmiiliao.github.io`** 連結貼入「URL 導入」即可一鍵成功！

---

## 🚀 直接複製以下網址貼入 `kblock.kittenbot.cc` -> `用戶擴展` -> `URL 導入`

### 1. 方糖盒航向車控 (`futureSugarBoxCar` v2.0.0 - 支援雙輪差速 + 四輪麥輪全向車 + 1~8 號編碼電機 + 9 顆下拉精簡積木)
適用：原版未來板 (`ESP32`) + 方糖盒 (`SugarBox`) 串列編碼馬達 (`P2/P12`，支援 **ID 1~8 號**)，同時支援 **雙輪差速車** 與 **四輪麥克納姆輪全向車**（航向鎖定前進／後退／左右平移／斜移／任意角度向量移動與精準原地轉向，共 **9 顆下拉整合積木**，支援**按需精簡 MicroPython 代碼生成**）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/FutureBoard_SugarBox_HeadingCar_Plugin.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/FutureBoard_SugarBox_HeadingCar_Plugin.zip
  ```
- **可用網址 C (子目錄短檔名)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/futureSugarBoxCar/futureSugarBoxCar.zip
  ```

---

### 2. LiteAI航向車控 (`futureLiteImuCar` v2.0.2 - 支援雙輪差速 + 四輪麥輪全向車 + 1~8 號編碼電機 + 最短路徑轉向 + 9 顆下拉精簡積木)
適用：未來板 Lite AI (`ESP32-S3`) 板載 6 軸 IMU (`SC7I22 @ 0x19`) 航向角鎖定、串列編碼馬達（支援 **ID 1~8 號**、**雙輪差速 / 四輪麥輪 4 輪獨立方向全向移動**、最短路徑左右轉向，精簡為 **9 顆下拉整合積木**，支援**按需精簡 MicroPython 代碼生成**）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/FutureBoard_LiteAI_IMU_HeadingCar_Plugin.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/FutureBoard_LiteAI_IMU_HeadingCar_Plugin.zip
  ```
- **可用網址 C (子目錄短檔名)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/futureLiteImuCar/futureLiteImuCar.zip
  ```

---

### 3. TelegramBot (`TelegramBot` v1.4.5 - 完整 15 種訊息收發 + 下拉整合 + 跨系統路徑直傳 + MicroPython 精簡轉碼)
適用：`kblock.kittenbot.cc` 網頁版、KittenBlock 桌面版 **與** 未來板／未來板 Lite AI 主控板（按需精簡 MicroPython 代碼生成與上傳，僅輸出有使用的積木函式，透過 Wi-Fi 直連 Telegram Bot API）。

- **v1.4.5 更新亮點**：
  - **完整支援全部 15 種 Telegram 訊息收發**：發送區整合 8 種媒體（照片／音訊／視訊／動畫／語音／檔案／貼圖／視訊筆記）並補齊會場、投票、動態骰子（6 種圖示）、遊戲；接收區下拉補齊全部 15 種訊息屬性（標題、媒體/貼圖/檔案 ID、檔名、經緯度、會場、聯絡人、投票、骰子點數/圖示、遊戲名稱）。
  - **下拉整合精簡積木**：將相似積木（機器人資訊、輪詢模式、媒體發送、最後發送 ID、命令管理）整合為下拉選單切換（共 23 顆積木），並完整相容舊版專案。
  - **依作業系統自動對應完整路徑 + 原生檔案直傳**：macOS／Windows／Linux 自動顯示對應路徑格式提示，支援直接打字與變數拖入；桌面版與主控板直接讀取本機路徑以 `multipart/form-data` 上傳，Chrome 網頁版提供「📂 授權資料夾一次（以後全自動免選檔）」、路徑快取、選檔自動回填與右上角即時成功/錯誤提示。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/telegrambot/telegrambot.zip
  ```
- **可用網址 B (根目錄短路徑)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/telegrambot.zip
  ```
- **可用網址 C (GitHub Pages 原路徑)**：
  ```text
  https://gmiiliao.github.io/kittenbot/ext/telegrambot/telegrambot.zip
  ```

---

### 4. ServoControl (`servocontrol` v1.1.0 - Nanobit 實機驗證通過，支援 ms 緩速平滑轉動)
適用：Nanobit (`NRF51822`, `nanobit@kext`) 經 I2C 接 16 路舵機控制板（180°/270°/360°/脈寬 µs/釋放）、12-bit PWM 佔空比/原始值、雙通道直流馬達與全通道關閉（超精簡低記憶體 MicroPython 按需代碼生成）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/servocontrol.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/servocontrol.zip
  ```
- **可用網址 C (子目錄短檔名)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/servocontrol/servocontrol.zip
  ```

---

### 5. Rotrics DexArm (`RotricsDexArm` v2.0.0 - 相容新版 KittenBlock 網頁版 WebSerial 與桌面版)
適用：Rotrics DexArm 桌面機械手臂（USB `115200` baud，支援 Chrome/Edge WebSerial 網頁直連與桌面版，完整保留移動/門型/弧線/雷射/氣泵/柔性爪/旋轉模組/教學回放等 41 個積木）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/RotricsDexArm.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/RotricsDexArm.zip
  ```
- **可用網址 C (子目錄路徑)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/RotricsDexArm/RotricsDexArm.zip
  ```

---

### 6. KOI2 (P0/P1 / 自選腳位) (`futureKoi2I2C` v2.1.0 - 15 顆下拉精簡整合版，含 AI 視覺、色塊/巡線斜率與 Wi-Fi/MQTT IoT)
適用：原版未來板 (`ESP32`, `futureboard@kext`) + 方糖盒 (`SugarBox`)，預設使用 **`P0` (`GPIO 32`) / `P1` (`GPIO 33`)** 連接 **KOI2**（內建雙向腳位 TX/RX 自動偵測，無需額外 `koi2.py`），**完整保留未來板與方糖盒原本的 I2C (`GPIO 15/21`) 功能**；將全部 KOI2 視覺 AI 與 Wi-Fi/MQTT IoT 功能精簡整合為 **15 顆下拉積木**（色塊/巡線/條碼/特徵分類自動切換對應 AI 模式、色塊中心/面積與巡線斜率/偏角、Wi-Fi 連線/IP 顯示與 MQTT 訂閱發布讀取），支援線上互動與 MicroPython 按需精簡轉碼離線運行。

> 💡 **腳位提醒**：未來板 `P3`、`P9`、`P14`、`P15`、`P16` 屬於 GD32 I2C 擴充腳位，硬體不支援 ESP32 UART；請使用直連 ESP32 的腳位（預設 **`P0/P1`** 或 **`P2/P12`**）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/futureKoi2I2C.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/futureKoi2I2C.zip
  ```
- **可用網址 C (子目錄路徑)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/futureKoi2I2C/futureKoi2I2C.zip
  ```

---

### 7. 方糖盒4軸手臂 (`futureSugarBoxArm` v1.0.0 - 4軸編碼馬達機械手臂 + 軟限位保護 + 手動示教回放)
適用：原版未來板 (`ESP32`, `futureboard@kext`) + 方糖盒 (`SugarBox`) `P2/P12` 4 顆串列編碼馬達（支援 **ID 1~8 號**、4 軸獨立方向／減速比／軟限位安全保護、4 軸同步聯動、夾爪開合、手動釋放扭力示教點位錄製與連續回放，共 **10 顆下拉積木**，支援線上互動與 MicroPython 按需精簡轉碼離線執行）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/FutureBoard_SugarBox_4AxisArm_Plugin.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/FutureBoard_SugarBox_4AxisArm_Plugin.zip
  ```
- **可用網址 C (子目錄路徑)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/futureSugarBoxArm/futureSugarBoxArm.zip
  ```

---

### 8. 方糖盒3軸穩定器 (`futureSugarBoxGimbal` v1.0.0 - 手持3軸編碼馬達穩定器 + PF/Lock/POV/Free 模式 + 軟限位保護)
適用：原版未來板 (`ESP32`, `futureboard@kext`) + 方糖盒 (`SugarBox`) `P2/P12` 3 顆串列編碼馬達（支援 **ID 1~8 號**、Yaw/Roll/Pitch 獨立方向／減速比／軟限位保護、支援相機載台閉迴路與握把前饋補償兩種安裝方式、PF/Lock/POV/Free 四大穩定模式，共 **8 顆下拉積木**，支援線上互動與 MicroPython 按需精簡轉碼離線運行）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/FutureBoard_SugarBox_3AxisGimbal_Plugin.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/FutureBoard_SugarBox_3AxisGimbal_Plugin.zip
  ```
- **可用網址 C (子目錄路徑)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/futureSugarBoxGimbal/futureSugarBoxGimbal.zip
  ```

---

### 9. LiteAI 仿 MicroDuck 雙足機器人 (`futureLiteMicroDuck` v1.0.0 - 6軸IMU + ID 1~15 編碼馬達 + 8軸雙足/6+2頭構型 + 步態與示教)
適用：未來板 Lite AI (`ESP32-S3`, `futureboard-lite-mpy`) 板載 6 軸 IMU (`SC7I22`) + 串列編碼馬達（支援 **ID 1~15 號**、8 軸雙足或 6 軸雙足＋2 軸頭部構型、每軸獨立方向與軟限位安全保護、小鴨步態行走／搖擺／點頭／單腳平衡、6 軸 IMU 自平衡微調、8 軸手動示教影格錄製與回放，共 **10 顆下拉積木**，支援線上互動與 MicroPython 按需精簡轉碼離線運行）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/FutureBoard_LiteAI_MicroDuck_Plugin.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/FutureBoard_LiteAI_MicroDuck_Plugin.zip
  ```
- **可用網址 C (子目錄路徑)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/futureLiteMicroDuck/futureLiteMicroDuck.zip
  ```
