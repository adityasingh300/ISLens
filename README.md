# 🤟 ISLens — Real-Time Indian Sign Language AI

<p align="center">
  <a href="https://play.google.com/store/apps/details?id=com.islvision.islens&hl=en_IN">
    <img src="https://img.shields.io/badge/Google_Play-Live_on_Play_Store-00C853?style=for-the-badge&logo=googleplay&logoColor=white"/>
  </a>
  <img src="https://img.shields.io/badge/Platform-Android_%2B_Web_Studio-3DDC84?style=for-the-badge&logo=android&logoColor=white"/>
  <img src="https://img.shields.io/badge/TensorFlow_Lite-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white"/>
  <img src="https://img.shields.io/badge/MediaPipe-0097A7?style=for-the-badge&logo=google&logoColor=white"/>
  <img src="https://img.shields.io/badge/Min_SDK-24-2979FF?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/License-MIT-brightgreen?style=for-the-badge"/>
</p>

<p align="center">
  An accessible real-time <strong>Indian Sign Language (ISL)</strong> recognition platform that detects all <strong>26 alphabet signs (A–Z)</strong> live from the camera — powered by <strong>TensorFlow Lite (MobileNetV2)</strong>, <strong>Google MediaPipe Hand Landmarker</strong>, <strong>58-language translation</strong>, and <strong>Text-to-Speech</strong>.<br/>
  Now ships with a clean Android Gradle project (<code>com.islvision.islens</code>) <strong>plus</strong> a zero-dependency runnable <strong>Web Companion Studio</strong>.
</p>

<p align="center">
  👉 <a href="https://play.google.com/store/apps/details?id=com.islvision.islens&hl=en_IN"><strong>Install ISLens on Google Play Store</strong></a>
</p>

---

## 📸 App Screenshots

<p align="center">
  <img src="screenshots/ISL-Image-4.png" width="23%" alt="Live Detection Screen"/>
  <img src="screenshots/ISL-Image-3.png" width="23%" alt="Sentence History Screen"/>
  <img src="screenshots/ISL-image-5.png" width="23%" alt="ISL Alphabet Chart"/>
  <img src="screenshots/ISL-Image-23.png" width="23%" alt="Guide Screen"/>
</p>

<p align="center">
  <img src="screenshots/ISL-Image-66.png" width="23%" alt="Settings Screen"/>
  <img src="screenshots/ISL-Image-111.png" width="23%" alt="Play Store Showcase"/>
</p>

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 📱 **Live on Google Play** | Published Android release under package `com.islvision.islens` |
| 🎥 **Real-Time CameraX Detection** | Supports rear & front selfie camera switching (`Flip` toggle) + hands-free `AUTO` capture mode |
| 🤚 **21-Keypoint MediaPipe ROI** | Crops & lighting-normalizes the detected hand before 224×224×3 TFLite inference |
| 🧠 **7-Frame Temporal Smoothing** | Stabilizes predictions (`≥85%` confidence & confidence-gap quorum) to eliminate jitter |
| 📊 **Live Confidence Meter** | Real-time animated `confidenceBar` progress bar & frame lock countdown |
| 🌍 **58-Language Translation** | Instant translation via MyMemory REST API + saved language restoration & `⇄` swap |
| 🔊 **Multilingual Text-to-Speech** | Speaks words & full translated sentences aloud across supported locales |
| 📋 **1-Tap Copy & History** | Searchable sentence history, copy to clipboard, and `.txt` export in Web Studio |
| 🎨 **3-Mode Theme Engine** | Default (Follow Phone), Light Mode, and Dark Mode across all screens |
| 💻 **ISLens Web Companion Studio** | Local Node.js interactive simulator (`21-keypoint` canvas, webcam overlay, TTS, translation & tests) |

---

## 📂 Project Structure

```
ISLens/
├── app/
│   ├── build.gradle                              # Android Gradle configuration (com.islvision.islens)
│   └── src/
│       ├── main/
│       │   ├── AndroidManifest.xml
│       │   ├── assets/
│       │   │   ├── isl_ultimate.tflite           # Quantized MobileNetV2 TFLite model (3.34 MB)
│       │   │   ├── hand_landmarker.task          # MediaPipe 21-keypoint hand model (7.46 MB)
│       │   │   └── labels.txt                    # 26 ISL alphabet classes (A–Z)
│       │   ├── java/com/islvision/islens/
│       │   │   ├── SplashActivity.java           # Animated launcher & theme resolver
│       │   │   ├── TermsActivity.java            # First-run Terms & Privacy acceptance
│       │   │   ├── MainActivity.java             # CameraX, Flip, Auto-Detect, Copy, TTS & Translation
│       │   │   ├── SignLanguageClassifier.java   # MediaPipe ROI + TFLite 7-frame smoother
│       │   │   ├── LanguageManager.java          # 58-language registry & preferences
│       │   │   ├── MyMemoryTranslator.java       # Async REST translation client
│       │   │   ├── HistoryActivity.java          # Searchable sentence archive + TTS + per-item translation
│       │   │   ├── SettingsActivity.java         # System/Light/Dark themes, sound & vibration
│       │   │   ├── GuideActivity.java            # Usage guide & chart downloader
│       │   │   ├── FeedbackActivity.java         # Play-Store-safe feedback submission
│       │   │   ├── DownloadHelper.java
│       │   │   └── DownloadService.java
│       │   └── res/                              # Material layouts, vector drawables, themes & raw audio
│       └── test/java/com/islvision/islens/
│           └── ISLensLogicTest.java              # JUnit 4 tests for models & language map
├── ml/
│   └── train_FINAL_RESUMABLE.py                  # Power-loss-safe resumable MobileNetV2 → TFLite trainer
├── web/                                          # ISLens Companion Web Studio (HTML/CSS/JS)
├── tests/
│   └── islens.test.js                            # Node.js automated tests (node --test)
├── server.js                                     # Zero-dependency Node.js backend & API
├── package.json
├── screenshots/                                  # App screenshots
├── build.gradle
├── settings.gradle
└── README.md
```

---

## 🚀 Quick Start

### 1. Run the Companion Web Studio (No Android Studio Required)

Requires **Node.js 18+**:

```bash
npm start
# Open http://127.0.0.1:3000
```

Run automated tests:

```bash
npm test
```

### 2. Build the Android App (`com.islvision.islens`)

1. Open the root folder in **Android Studio** (JDK 17, Android SDK API 24–35).
2. Let Gradle sync finish (`app/src/main/assets/` already includes `isl_ultimate.tflite`, `hand_landmarker.task`, and `labels.txt`).
3. Click **Run** (`Shift + F10`) on a physical Android device for live CameraX sign detection, or install the live release directly from **[Google Play Store](https://play.google.com/store/apps/details?id=com.islvision.islens&hl=en_IN)**.

---

## 👨‍💻 Author & Attribution

**Aditya Kumar** — AI & Full-Stack Developer · Android Developer  
- Play Store: **[ISLens on Google Play](https://play.google.com/store/apps/details?id=com.islvision.islens&hl=en_IN)**  
- Portfolio: https://aditya-kumar-portfolios.netlify.app/  
- GitHub: [@adityasingh300](https://github.com/adityasingh300)  
- LinkedIn: [aditya-kumar6](https://www.linkedin.com/in/aditya-kumar6/)  
- Email: singh.adityakumar8318@gmail.com  

---

## 📄 License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Aditya Kumar.
