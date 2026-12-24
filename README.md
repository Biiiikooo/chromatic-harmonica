# 半音阶音乐厅（12 孔 C 调半音阶口琴互动跟练 PWA）

纯前端离线可用的 12 孔半音阶口琴学习与可视化跟练应用，支持 GitHub Pages 一键在线部署、手机主屏幕 PWA 离线安装与原生 Android APK 打包。

---

## 一、模块化目录结构（方便以后随时加减内容）

所有曲库、文案、推荐、音色全部拆分在独立目录里，增删改互不影响：

```text
chromatic-harmonica-app/
├── public/samples/          # 乐器真录采样（harmonica / nylon / piano）
├── src/
│   ├── data/
│   │   ├── songs/           # 曲库按分类拆分，加减曲子直接改对应文件！
│   │   │   ├── beginner.ts  # 零基础入门（10 首）
│   │   │   ├── festive.ts   # 节日庆典（10 首）
│   │   │   ├── classic.ts   # 古典与民谣（29 首）
│   │   │   ├── advanced.ts  # 进阶炫技（7 首）
│   │   │   ├── etude.ts     # 基本功专项（7 首）
│   │   │   └── index.ts     # 曲库总出口
│   │   ├── dailyCards.ts    # 主页每日励志语 / 乐理小知识 / 音乐小故事
│   │   ├── recommendations.ts # 清晨/午后/傍晚/深夜自动推荐曲池
│   │   ├── quests.ts        # 16 关互动闯关数据
│   │   └── notationDict.ts  # 演奏记号词典与双音配置
│   ├── engine/
│   │   ├── harmonica.ts     # 12 孔音位映射 + 智能选孔 + 推键雷达
│   │   ├── audio.ts         # 多音色真采样音频引擎（硬件时钟零卡顿）
│   │   ├── parser.ts        # 简谱文本解析与 .txt 导入
│   │   └── pitchDetector.ts # 本地麦克风 YIN 音高识别
│   └── components/          # 主页 / 练琴台 / 曲库 / 学院 / 指南 / 设置
└── .github/workflows/deploy.yml  # GitHub Pages 自动构建部署脚本
```

---

## 二、GitHub Pages 一键部署（完全可视、以后改完推送自动更新）

1. 在 GitHub 新建一个仓库（例如 `chromatic-harmonica`）。
2. 把本项目文件夹上传 / 推送到仓库的 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "init harmonica app"
   git branch -M main
   git remote add origin https://github.com/你的用户名/chromatic-harmonica.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库网页 → 点顶部 **Settings** → 左侧 **Pages** → **Source** 选择 **GitHub Actions**。
4. 点顶部 **Actions** 就能看到自动打包绿灯进度，约 1 分钟后即可通过 `https://你的用户名.github.io/chromatic-harmonica/` 公开访问（手机和电脑都能直接打开！）。
5. **后续加歌 / 改文案**：直接改 `src/data/songs/*.ts` 或 `src/data/dailyCards.ts` 推上去，GitHub Actions 会自动重新打包上线。

---

## 三、怎么打包成安卓 APK？（2 种零坑方案）

### 方案 A：PWABuilder（最简单，3 分钟免装环境出正式 APK）
1. 先按上面第二步部署到 GitHub Pages 拿到 `https://...github.io/...` 网址。
2. 打开微软官方开源工具 [https://www.pwabuilder.com](https://www.pwabuilder.com)，把你的 GitHub Pages 网址填进去点 **Start**。
3. 选 **Android** → **Package for Stores**，设置好应用名与横屏选项，点 **Download Package** 即可直接下载签好名的 `.apk` 安装包发到手机安装！

### 方案 B：Capacitor 本地打纯离线原生 APK（适合完全不依赖网络）
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "半音阶音乐厅" com.harmonica.studio --web-dir dist
npm run build
npx cap add android
npx cap open android
```
在 Android Studio 里点顶部 **Build → Build APK(s)** 即可生成 100% 离线原生 `.apk`（含全部本地 MP3 采样，断网也能正常吹）。

---

## 四、本地开发预览

```bash
npm install
npm run dev
```
