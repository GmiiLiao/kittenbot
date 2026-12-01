# KittenBot User Extensions (`kblock.kittenbot.cc` 1.89.25)

> ⚠️ **重要提醒（在 `kblock.kittenbot.cc` 使用「URL 導入」時）**：
> 請**不要**直接複製上方檔案列表點進去的 `https://github.com/.../blob/main/...` 網頁網址（GitHub 的 `blob` 網頁沒有 CORS 標頭，瀏覽器會報 `request failure`）。
> 請直接複製下方表格中的 **`raw.githubusercontent.com`** 或 **`gmiiliao.github.io`** 連結貼入「URL 導入」即可一鍵成功！

---

## 🚀 直接複製以下網址貼入 `kblock.kittenbot.cc` -> `用戶擴展` -> `URL 導入`

### 1. 方糖盒航向車控 (`futureSugarBoxCar` v1.6.0)
適用：原版未來板 (`ESP32`) + 方糖盒 (`SugarBox`) 雙路串列編碼馬達 (`P2/P12`, `ID 1` & `ID 2`) 零飄移差速航向鎖定、直線與硬體位置閉迴路精準轉向（支援**按需精簡 MicroPython 代碼生成**）。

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

### 2. LiteAI航向車控 (`futureLiteImuCar` v1.6.0)
適用：未來板 Lite AI (`ESP32-S3`) 板載 6 軸 IMU (`SC7I22 @ 0x19`) 航向角鎖定、編碼馬達 PID 直線/轉向與 `PCA9685` 16 路舵機控制（支援**按需精簡 MicroPython 代碼生成**）。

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

### 3. TelegramBot (`TelegramBot` v1.2.0 - 支援電腦舞台 + 主控板按需精簡 MicroPython 代碼生成)
適用：`kblock.kittenbot.cc` 線上舞台模式 **與** 未來板／未來板 Lite AI 主控板（按需精簡 MicroPython 代碼生成與上傳，僅輸出有使用的積木函式，透過 Wi-Fi 直連 Telegram Bot API）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/telegrambot/telegrambot.zip
  ```
- **可用網址 B (GitHub Pages 原路徑)**：
  ```text
  https://gmiiliao.github.io/kittenbot/ext/telegrambot/telegrambot.zip
  ```

---

### 4. Nanobit PCA9685 (`nanobitPca9685` v1.0.0 - 實機驗證，自動偵測 P19/P20 正反接線)
適用：Nanobit (`NRF51822`, `nanobit@kext`) 經 I2C 接 PCA9685 16 路舵機（180°/270°/360°/脈寬 µs/釋放）、12-bit PWM 佔空比/原始值、雙通道直流馬達與全通道關閉（超精簡低記憶體 MicroPython 按需代碼生成）。

- **可用網址 A (GitHub Raw 直連，推薦)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/Nanobit_PCA9685_Plugin.zip
  ```
- **可用網址 B (GitHub Pages 直連)**：
  ```text
  https://gmiiliao.github.io/kittenbot/Nanobit_PCA9685_Plugin.zip
  ```
- **可用網址 C (子目錄短檔名)**：
  ```text
  https://raw.githubusercontent.com/GmiiLiao/kittenbot/main/ext/nanobitPca9685/nanobitPca9685.zip
  ```
