<div align="center">

# 🎵 半音阶音乐厅 · Chromatic Harmonica Studio

**零基础也能看懂、听得清、跟着吹的 12 孔 C 调半音阶口琴互动跟练 PWA**

[![Live Demo](https://img.shields.io/badge/在线体验-GitHub%20Pages-B45309?style=for-the-badge)](https://biiiikooo.github.io/chromatic-harmonica/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite PWA](https://img.shields.io/badge/PWA-离线可用-10B981?style=for-the-badge)](https://vite-pwa-org.netlify.app/)

[🚀 立即在线练琴](https://biiiikooo.github.io/chromatic-harmonica/) · [📱 下载纯离线安卓 APK](https://github.com/Biiiikooo/chromatic-harmonica/releases/latest) · [📖 极简简谱语法](#五自写与导入-txt-简谱语法速查) · [🛠️ 怎么增删曲子与文案](#三以后怎么轻松增删内容不用懂复杂代码)

</div>

---

## ✨ 核心功能一览

| 模块 | 亮点说明 |
| :--- | :--- |
| **🏠 音乐厅主页** | 翻页时钟练琴番茄钟（切页不中断）、累计练习时长 + 7 日练习曲线、连胜打卡火焰、每日目标自由设定（默认不设限）、按当前时间自动推荐曲目的黑胶唱片、每日励志语 / 乐理小知识 / 音乐小故事卡片、已学会曲目清单 |
| **🎵 手把手练琴台** | 12 孔仿真口琴 + 右侧动态推键（吹/吸/按键实时高亮，点孔即吹）、简谱 / 动态 SVG 五线谱 / 双谱对照一键切换、点击任意音符跳吹、智能选孔算法 + 推键防错提示、示范音开关、精准强弱拍节拍器、BPM 变速、AB 段循环、12 大调一键移调、麦克风吹对才跳音（等待模式） |
| **🎹 三套真实乐器采样** | 内置全音域（`C4`–`D7`）半音阶口琴真实采样、尼龙吉他、三角钢琴三种音色自由切换；支持平吹 / 吐音 / 手震音演奏质感 |
| **📚 63 首分类曲库** | 覆盖零基础入门、节日庆典（圣诞/春节）、古典与民谣、进阶炫技、基本功专项 5 大分类；分页浏览不卡顿；内置**自写简谱 / 导入 `.txt` 谱子**编辑器（附模板与实时试听） |
| **🎮 16 关互动学院** | 游戏化闯关学习路径：从「上下小圆点是什么」「有膜无膜怎么选」到「持琴、呼吸、推键黑魔法、12 大调、震音、舌堵双音」，每关自带互动小任务与 XP 徽章 |
| **📖 零基础图文指南** | 5 章 12 节原创白话图解：手势姿势图解、完整中音阶互动试吹、节拍脚步演示、简谱与五线谱对照、简化版 12 孔音位表、独立节拍器 + 实时音准表、口琴清洁保养 |
| **🎨 主题与横屏体验** | 支持 **暖纸护眼 / 晴空白天 / 深夜黑夜 / 赛博霓虹** 4 套主题；手机端横屏友好布局，支持添加到主屏幕作为离线 PWA 使用 |

---

## 二、模块化目录结构（全部解耦，改哪里找哪里）

所有曲库、文案、推荐词条、乐器采样都按职责拆成独立文件，新增或删减互不影响：

```text
chromatic-harmonica/
├── public/
│   └── samples/                 # 真实乐器音频采样
│       ├── harmonica/           # 半音阶口琴 C4~D7 全 39 音
│       ├── nylon/               # 尼龙吉他采样
│       └── piano/               # 钢琴采样
├── src/
│   ├── data/
│   │   ├── songs/               # 📁 曲库按分类拆分（加减歌改这里！）
│   │   │   ├── beginner.ts      # 零基础入门（10 首）
│   │   │   ├── festive.ts       # 节日庆典（10 首）
│   │   │   ├── classic.ts       # 古典与民谣（29 首）
│   │   │   ├── advanced.ts      # 进阶炫技（7 首）
│   │   │   ├── etude.ts         # 基本功专项（7 首）
│   │   │   └── index.ts         # 曲库总汇出入口
│   │   ├── dailyCards.ts        # 主页励志语 / 乐理小知识 / 音乐小故事
│   │   ├── recommendations.ts   # 清晨 / 午后 / 傍晚 / 深夜自动推荐曲池
│   │   ├── quests.ts            # 16 关闯关课程配置
│   │   └── notationDict.ts      # 演奏记号词典与双音配置
│   ├── engine/
│   │   ├── harmonica.ts         # 12 孔音位表 + 智能选孔 + 推键防错雷达
│   │   ├── audio.ts             # Web Audio 多音色真采样引擎（自动响度均衡）
│   │   ├── parser.ts            # 简谱文本解析器与 .txt 导入
│   │   └── pitchDetector.ts     # 本地麦克风 YIN 音高检测
│   ├── hooks/
│   │   ├── usePracticePlayer.ts # 硬件时钟排程播放器 + 强弱拍节拍器
│   │   ├── usePracticeStats.ts  # 练习时长 / 7 日曲线 / 连胜 / 已学会曲目
│   │   └── usePomodoro.ts       # 全局练琴番茄钟
│   └── components/              # 各功能页面组件（主页/练琴台/曲库/学院/指南/设置）
└── .github/workflows/deploy.yml # GitHub Pages 自动构建与上线流程
```

---

## 三、以后怎么轻松增删内容？（不用懂复杂代码）

甚至不需要在本地装环境，直接在 GitHub 网页点开对应文件 → 点右上角铅笔图标 ✏️ 修改 → 点 **Commit changes**，等 1 分钟网站就会自动更新！

### 1. 加一首新歌或删一首老歌
打开对应分类文件（例如 `src/data/songs/classic.ts`）：
- **删歌**：删掉那一首歌的 `{ id: '...', ... },` 整个大括号即可。
- **加歌**：照着下面格式复制粘贴一段到数组末尾：

```ts
{
  id: 'my-new-song',
  title: '歌名',
  composer: '作者 / 民歌',
  category: 'classic', // beginner | festive | classic | advanced | etude
  difficulty: 2,       // 1 ~ 5 星
  bpm: 96,             // 默认最舒服的播放速度
  timeSignature: '4/4',// '2/4' | '3/4' | '4/4'
  key: 'C',
  description: '一句话介绍这首歌的小故事或年代',
  notation: '1 2 3 1 | 1 2 3 1 | 3 4 5 - | 3 4 5 -',
},
```

### 2. 加一条主页励志语 / 乐理小知识 / 小故事
打开 `src/data/dailyCards.ts`，按下面格式往列表里加一条（`kind` 可选 `'quote'` / `'theory'` / `'story'`）：

```ts
{
  id: 'q-custom',
  kind: 'quote',
  title: '今日鼓励',
  text: '每天吹响 5 分钟，就已经胜过昨天。',
  source: '练琴随笔',
},
```

### 3. 调整清晨 / 午后 / 傍晚 / 深夜的推荐歌单
打开 `src/data/recommendations.ts`，往 `TIME_OF_DAY_SLOTS` 对应时段的 `songIds` 数组里填曲子的 `id` 即可。

---

## 四、GitHub Pages 自动部署（已配好全自动流水线）

仓库里已经写好了 `.github/workflows/deploy.yml`，只需要在 GitHub 网页开启一次开关：

1. 进入本仓库页面 → 点顶部 **Settings** → 左侧点 **Pages**。
2. 在 **Build and deployment → Source** 下拉框中，选择 **GitHub Actions**。
3. 点顶部 **Actions** 标签页，等待绿灯完成（约 1 分钟；如果还没触发，点右侧 **Run workflow** 手动点一次）。
4. 完成后即可通过下方网址随时访问：
   👉 **https://biiiikooo.github.io/chromatic-harmonica/**

> 以后只要向 `main` 分支提交或在线编辑任何文件，GitHub Actions 都会自动重新构建并发布最新版。

---

## 五、自写与导入 `.txt` 简谱语法速查

在 App 的「**曲库 → 写谱 / 导入**」里可以直接写简谱或导入 `.txt` 文件：

| 写法 | 含义 | 示例 |
| :--- | :--- | :--- |
| `1` ~ `7` | 中音 Do ~ Si（默认 5~8 孔） | `1 2 3 5` |
| `5.` / `7.` | 低音（加点在右，1~4 孔） | `5. 6. 7. 1` |
| `1'` / `3'` | 高音（加撇在右，9~12 孔） | `1' 2' 3'` |
| `#` / `b` | 升半音 / 降半音（自动提醒按推键） | `#4` `b7` |
| `/` | 半拍（八分音符），`//` 为四分之一拍 | `1/ 2/ 3 5` |
| `-` | 延长 1 拍（`-/ ` 延长半拍） | `5 -`（两拍） |
| `0` | 休止符（停 1 拍，`0/` 停半拍） | `3 0 5 -` |
| `\|` | 小节线（方便核对节拍与对准节拍器） | `1 1 5 5 \| 6 6 5 -` |

---

## 六、手机下载纯离线安卓 APK 与安装 PWA

### 方式 1：直接下载 100% 纯离线已签名安卓 `.apk`（推荐！）
仓库已配好 `.github/workflows/build-apk.yml`（基于 Capacitor），每次更新代码后 GitHub 云端会自动打包、完成 Android v1/v2/v3 正式签名并发布到 **Releases**：

👉 **一键下载最新版离线 APK**：https://github.com/Biiiikooo/chromatic-harmonica/releases/latest

- 内置全部 67 个真实乐器 MP3 采样与 63 首曲库，**开飞行模式纯离线可用**；
- 强制横屏沉浸全屏、防熄屏、支持麦克风音高纠错与调音器；
- 以后你在 GitHub 网页增删歌后，等约 2 分钟就会自动生成新版 `.apk` 覆盖到上面同一个下载链接。

### 方式 2：手机浏览器直接安装 PWA（iPhone / 安卓通用）
- **Android（Chrome / Edge）**：用浏览器打开 [在线网址](https://biiiikooo.github.io/chromatic-harmonica/) → 菜单点击 **「安装应用 / 添加到主屏幕」**。
- **iPhone（Safari）**：打开在线网址 → 底部点 **分享按钮** → **「添加到主屏幕」**。

### 方式 3：本地用 Android Studio 打包（可选）
```bash
npm install
npm run build
npx cap sync android
npx cap open android
```
在 Android Studio 顶部点击 **Build → Build APK(s)** 即可导出本地安装包。

---

## 七、本地开发与构建

需要 Node.js 18+：

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 打包生产静态文件（输出至 dist/）
npm run build

# 本地预览打包结果
npm run preview
```
