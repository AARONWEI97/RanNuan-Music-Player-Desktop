<p align="center">
  <img src="public/logo.png" width="96" alt="RanNuan Music" />
</p>

<h1 align="center">RanNuan Music Player</h1>
<p align="center"><strong>然暖音乐播放器 · 桌面端</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-2.11-orange?logo=tauri" />
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react" />
  <img src="https://img.shields.io/badge/Vite-8.0-646CFF?logo=vite" />
  <img src="https://img.shields.io/badge/Zustand-5.0-blue" />
  <img src="https://img.shields.io/badge/license-MIT-green" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" />
  <img src="https://img.shields.io/badge/version-3.2.0-e60026" />
  <img src="https://img.shields.io/github/stars/AARONWEI97/RanNuan-Music-Player-Desktop?style=social" />
</p>

---

> 🎵 一款基于 Tauri 2.x + React 19 + Vite 8 的跨平台桌面音乐播放器，支持多音源解析、系统托盘快捷控制、播放会话持久化、启动动画等完整功能。

---

## ✨ 功能亮点

### 🎧 播放器
- **多音源支持** — Netease / QQ / Kugou / Kuwo / Migu / Bodian 自动降级
- **播放模式** — 列表循环 / 单曲循环 / Fisher-Yates 随机播放
- **连续失败保护** — 5 次播放失败自动暂停，防止死循环
- **会话持久化** — 刷新/重启后恢复播放队列 + 歌曲位置，保持暂停
- **播放队列管理** — 下一首播放 / 右键菜单 / 拖拽排序
- **播放历史** — 最近 200 首带时间戳

### 🎨 界面
- **首页轮播** — Banner + 推荐歌单 + 热门歌手 + 新碟上架
- **搜索页** — 防抖建议 + 热搜卡片 + 搜索历史 + 键盘导航
- **歌曲详情页（开发版）**打开后自动铺满应用主窗口，隐藏侧栏，保留底部半透明播放栏。点击左上角的下箭头或播放栏封面可收起详情。双栏布局中，左侧的封面与黑胶随窗口缩放，右侧独立滚动查看音乐百科、歌词、评论和相似推荐。打开详情页即可预缓冲背景 MV，画面静音跟随歌曲进度。播放时唱针落到纹槽，暂停时抬针归位。
- **全局歌曲菜单** — 三点按钮和右键统一操作：播放、下一首、添加歌单、收藏、歌手、专辑、详情、下载、相似推荐、评论；支持队列末尾添加及 MV 跳转
- **歌手 / 专辑跳转** — 歌曲列表、播放队列、播放器、详情、专辑卡片、下载记录等共用名称链接，合唱歌曲支持逐个歌手跳转
- **页面返回** — 新开页面从顶部开始；后退和前进恢复各自的滚动位置，最近的详情页也会保留列表和标签状态
- **深色模式** — iOS 风格 toggle 开关 + 系统主题同步
- **启动动画** — 3s 马卡龙配色 + 3D Logo 浮动 + 🐶 狗狗叫声

### 🔧 系统特性
- **系统托盘** — 右键菜单：播放/暂停 + 上/下一首 + 实时歌曲 tooltip
- **全局快捷键** — 播放/暂停/上/下一首 + Ctrl+L 歌词 + Ctrl+K 搜索
- **迷你播放** — Windows 上嵌进任务栏（小组件右侧，宽 300）；其它系统把窗口缩到 360×72 悬浮
- **桌面歌词** — Ctrl+Alt+D 悬浮歌词 + 拖拽 + 透明背景
- **下载管理** — 无需播放即可下载，支持并发队列、进度弹窗和打开存放文件夹。在「设置 → 数据与存储 → 下载位置」可更改歌曲保存位置

### 📂 数据管理
- **本地音乐** — IndexedDB 持久化 + 封面自动匹配
- **收藏 / 历史** — localStorage 持久化
- **下载记录** — Zustand persist，最多 100 条
- **歌单导入** — 链接 / 文本两种模式

---

## 🖼 截图

| 首页 | 歌曲详情 |
|:---:|:---:|
| ![首页](screenshots/home.png) | ![沉浸式歌曲详情与背景 MV](screenshots/song-detail.png) |

| 搜索 | 设置 |
|:---:|:---:|
| ![搜索](screenshots/search.png) | ![设置](screenshots/settings.png) |

| 托盘菜单 | 迷你播放器 |
|:---:|:---:|
| ![托盘](screenshots/tray.png) | ![迷你](screenshots/mini-player.png) |

> 📸 截图请放入 `screenshots/` 目录后自行替换

---

## 🛠 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| **桌面框架** | Tauri 2.11 | Rust 后端 + 系统托盘 + 原生窗口 |
| **前端框架** | React 19 + TypeScript | 组件化 UI + 类型安全 |
| **构建工具** | Vite 8 | 秒级 HMR + 极速打包 |
| **路由** | React Router 7 | KeepAlive 页面级 + Tab 级缓存 |
| **状态管理** | Zustand 5 | persist 中间件 + sessionManager |
| **样式引擎** | Tailwind CSS 4 | 原子化 CSS + 深色模式 class 策略 |
| **图标库** | Lucide React | 2700+ 可定制 SVG 图标 |
| **HTTP** | axios | 拦截器 + 多 API 源 |
| **音频** | HTMLAudioElement | 原生播放 + MediaSession API |
| **存储** | localStorage + IndexedDB | 双引擎持久化 |

---

## 🚀 快速开始

### 前置要求

- **Node.js** ≥ 18
- **Rust** ≥ 1.77（含 `cargo`）
- **Visual Studio 2022**（Windows，含 C++ 桌面开发组件）
- **WebView2**（Windows 10/11 自带，Win7 需手动安装）

### 开发运行

```bash
# 克隆仓库
git clone https://github.com/AARONWEI97/RanNuan-Music-Player-Desktop.git
cd RanNuan-Music-Player-Desktop

# 进入桌面端目录
cd desktop

# 安装依赖
npm install

# 启动 Tauri 开发模式（前端 + Rust 后端）
npm run tauri-dev

# 或仅启动前端
npm run dev
```

### 前端回归测试

在 `desktop` 目录运行：

```bash
npx playwright install chromium
npm run test:e2e
```

测试会先构建前端，再用模拟音乐 API 验证页面导航、滚动恢复和全局歌曲菜单，无需登录或启动 Tauri。

### 构建生产包

```bash
cd desktop

# 构建前端
npm run build

# 打包安装包（当前平台）
npx tauri build
```

构建产物：
- **Windows**: `src-tauri/target/release/bundle/msi/*.msi` / `nsis/*.exe`
- **macOS**: `src-tauri/target/release/bundle/dmg/*.dmg`
- **Linux**: `src-tauri/target/release/bundle/deb/*.deb` / `AppImage`

---

## 📁 项目结构

```
desktop/
├── src/
│   ├── main.tsx                       # React 入口（setStorageAdapter + StrictMode）
│   ├── App.tsx                        # 根组件（主题同步 + 托盘事件 + splash + session恢复）
│   ├── components/
│   │   ├── layout/                    # 全局布局
│   │   │   ├── Layout.tsx            # 主骨架（Sidebar + 主内容 + PlayerBar）
│   │   │   ├── Sidebar.tsx           # 导航栏（流光 Logo + 主题切换 + 用户头像）
│   │   │   ├── TitleBar.tsx          # 自定义标题栏（Logo + 版本号 + 关闭→托盘）
│   │   │   ├── PlayerBar.tsx         # 底部播放器（进度条/音量/速率/收藏/歌词）
│   │   │   ├── MiniPlayer.tsx        # 迷你播放器
│   │   │   ├── KeepAlive.tsx         # 路由级缓存
│   │   │   └── ...
│   │   └── common/                   # 通用组件
│   │       ├── SplashScreen.tsx       # 启动动画（马卡龙配色 + 3D Logo + 狗叫）
│   │       ├── CommentSection.tsx     # 全局评论（热门/最新 + 抱抱 + 楼层回复）
│   │       ├── SongRow.tsx           # 歌曲列表行（纯组件 + memo）
│   │       └── ...
│   ├── pages/                        # 19 个页面组件
│   ├── services/
│   │   ├── audioService.ts           # 音频引擎（playSong + autoPlay参数）
│   │   ├── sessionManager.ts         # 会话持久化（localStorage直写）
│   │   └── shellService.ts           # Tauri Shell
│   ├── hooks/                        # 自定义 Hooks（11个）
│   ├── store/                        # 桌面端专属 stores
│   └── utils/                        # 工具函数
├── src-tauri/                        # Rust 后端
│   ├── src/
│   │   ├── main.rs                   # Tauri 主进程
│   │   └── lib.rs                    # 应用构建（托盘菜单/事件/tooltip/下载）
│   ├── capabilities/default.json     # 权限配置
│   └── tauri.conf.json               # Tauri 配置（1100×800/Logo/打包）
├── public/
│   ├── logo.png                      # 应用图标
│   └── dog.mp3                       # 启动声效
└── DESKTOP_DEV.md                    # 完整开发文档
```

---

## ⌨ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Space` | 播放 / 暂停 |
| `Ctrl + L` | 显示 / 隐藏歌词 |
| `Ctrl + Alt + D` | 桌面悬浮歌词 |
| `Ctrl + K` | 聚焦搜索框 |
| `Ctrl + Shift + S` | 全局搜索弹窗 |
| `Esc` | 关闭弹窗/抽屉 |
| 媒体键 ▶⏸️ | 系统级播放 / 暂停 |
| 媒体键 ⏭️ / ⏮️ | 系统级上 / 下一首 |

---

## 🔌 API 服务

本项目使用内置音乐服务提供数据接口。在「设置 → 网络与音源」可以手动检测连接，并查看检测结果和耗时。设置页的功能和验证范围见 [设置页升级执行文档](SETTINGS_UPGRADE.md)。

---

## 📝 License

[MIT](LICENSE) © 2025 RanNuan Music

---

<p align="center">
  <sub>Made with ❤️ by <a href="https://github.com/AARONWEI97">AARONWEI97</a></sub>
</p>
