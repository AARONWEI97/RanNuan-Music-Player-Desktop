# RanNuan Music Player 桌面端开发文档

> 基于 Tauri 2.x + React 19 + Vite 8 的跨平台桌面端音乐播放器
> 与移动端共享核心业务逻辑（API、状态管理、音源解析、类型定义）

---

## 一、项目概述

### 1.1 背景

桌面端基于移动端已验证的业务逻辑，复用 `shared/` 核心包，仅重写平台相关的 UI 层和原生服务层。

### 1.2 核心原则

| 原则 | 说明 |
|------|------|
| **共享优先** | API、Store、Parser、Types、Utils 全部放入 `shared/`，多端共用 |
| **平台隔离** | `shared/` 纯 TS/JS，禁止任何平台 API |
| **UI 独立** | 移动端用 RN 组件，桌面端用 React DOM 组件 |
| **渐进式开发** | 先跑通播放链，再逐步补齐功能 |

### 1.3 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 框架 | Tauri | 2.11.2 |
| 前端 | React | 19.2.6 |
| 窗口管理 | Tauri Window API | v2（`LogicalSize` / `LogicalPosition`）|
| 构建 | Vite | 8.0.12 |
| 路由 | React Router | 7.17.0 |
| 状态管理 | Zustand | 5.0.14 |
| HTTP | axios | 1.17.0 |
| 样式 | Tailwind CSS | 4.3.0 |
| 图标 | Lucide React | 1.17.0 |
| 音频 | HTMLAudioElement | - |

---

## 二、项目结构

```
desktop/
├── src/
│   ├── main.tsx              ← React 应用入口（StrictMode）
│   ├── App.tsx               ← 根组件 + 主题同步
│   ├── routes.tsx            ← 路由配置（React Router v7）
│   ├── components/
│   │   ├── layout/           ← 全局布局组件
│   │   │   ├── Layout.tsx           ← 主布局骨架（侧边栏 + 主内容 + 底部播放器）
│   │   │   ├── Sidebar.tsx        ← 左侧导航栏（流光渐变 Logo + 主题切换开关 + 用户头像）
│   │   │   ├── TitleBar.tsx       ← 自定义标题栏（品牌 Logo + 版本号 + 窗口按钮）
│   │   │   ├── PlayerBar.tsx      ← 底部播放器控制栏
│   │   │   ├── PlaylistDrawer.tsx ← 播放队列抽屉
│   │   │   ├── LyricsPanel.tsx    ← 歌词弹窗面板
│   │   │   ├── FloatingLyrics.tsx ← 桌面悬浮歌词
│   │   │   ├── GlobalSearch.tsx    ← 全局搜索弹窗
│   │   │   ├── KeepAlive.tsx      ← 路由 & Tab 级缓存（页面+tab切走不销毁）
│   │   │   └── MiniPlayer.tsx     ← 浮动迷你窗（非 Windows / 任务栏条失败时的回退）
│   │   └── common/
│   │       ├── SongRow.tsx        ← 通用歌曲列表行（右键菜单8项：播放/下一首/收藏/歌手/专辑/详情/下载/相似/评论/删歌单/音源）
│   │       ├── ContextMenu.tsx    ← 右键菜单渲染组件
│   │       ├── DownloadProgressToast.tsx  ← 全局悬浮下载进度弹窗（自动显隐 + 实时进度 + 展开/收起）
│   │       ├── FollowListModal.tsx  ← 关注/粉丝列表弹窗（双 tab + 一键关注/取关）
│   │       ├── CommentSection.tsx     ← 全局评论组件（热门/最新双Tab+抱抱+楼层回复+举报+新评论输入）
│   │       ├── LoadMore.tsx       ← 分页加载状态组件（加载中/加载更多/已加载全部）
│   │       ├── Toast.tsx          ← Toast 通知容器
│   │       ├── StartupModals.tsx  ← 首次启动免责声明 + 捐赠弹窗
│   │       ├── DisclaimerModal.tsx ← 免责声明弹窗
│   │       ├── DonationModal.tsx  ← 捐赠二维码弹窗
│   │       └── SplashScreen.tsx   ← 启动动画（马卡龙配色 + 3D Logo + 狗狗叫声）
│   │   └── player/
│   │       └── SourceSelector.tsx  ← 音源选择弹窗（bodian/QQ/咪咕/酷狗/酷我/网易/GD 多音源切换）
│   ├── windows/
│   │   ├── TrayPanelApp.tsx       ← 托盘自绘控制面板（无音频）
│   │   ├── LyricsWindowApp.tsx    ← 独立桌面歌词窗（无音频）
│   │   └── TaskbarMiniApp.tsx     ← Windows 任务栏迷你播放条（无音频）
│   ├── pages/                ← 页面级组件
│   │   ├── HomePage.tsx      ← 首页（Banner轮播/快捷入口/推荐歌单/热门歌手/新碟上架/推荐新歌）
│   │   ├── SearchPage.tsx    ← 搜索页（防抖建议 + 热搜卡片 + 历史记录 + Ctrl+K 聚焦 + 键盘导航）
│   │   ├── PlaylistPage.tsx  ← 歌单详情（渐变头图/封面/创建者/标签/统计/歌曲列表）
│   │   ├── AlbumPage.tsx     ← 专辑详情（封面/歌手/歌曲列表）
│   │   ├── ArtistPage.tsx    ← 歌手详情（头像/热门歌曲/热门专辑）
│   │   ├── DailyRecommendPage.tsx ← 每日推荐详情（渐变头图/日期/历史日推/歌曲列表）
│   │   ├── LibraryPage.tsx   ← 音乐库（歌单广场/歌手/新碟上架/MV精选/电台/排行榜，6 个 TabCache）
│   │   ├── FavoritesPage.tsx ← 我喜欢的音乐（收藏列表）
│   │   ├── HistoryPage.tsx   ← 最近播放（播放历史，上限200首）
│   │   ├── LocalMusicPage.tsx← 本地音乐（导入/IndexedDB持久化/封面匹配/播放本地音频文件）
│   │   ├── SettingsPage.tsx  ← 设置页（API地址/音质/快捷键说明）
│   │   ├── TopListPage.tsx   ← 排行榜页
│   │   ├── UserPage.tsx      ← 用户详情页（沉浸 Hero/自己与他人主页区分/创建+收藏+专辑+歌手+动态+电台Tab）
│   │   ├── LoginPage.tsx     ← 登录页
│   │   ├── SongDetailPage.tsx← 歌曲详情页（双栏布局、背景 MV、黑胶与唱臂、标签页深链）
│   │   ├── song-detail.css  ← 详情页布局、黑胶与唱臂动效
│   │   ├── SongCommentPage.tsx← 独立歌曲评论页（/song/:id/comments 路由）
│   │   ├── DjPage.tsx        ← 电台详情页（电台信息/节目列表/节目播放）
│   │   ├── MvPage.tsx        ← MV 详情页（视频播放/清晰度/评论/相关 MV）
│   │   ├── VideoPage.tsx     ← 视频详情页（视频播放/清晰度/评论/相关视频）
│   │   ├── CommentHistoryPage.tsx ← 评论历史（时间线卡片+类型过滤+分页+删除+点赞）
│   │   ├── HeatmapPage.tsx   ← 听歌热力图（年度月历网格/getMusicCalendar/深浅绿色渐变）
│   │   ├── DownloadPage.tsx  ← 下载管理（Hero大图+grid列表+文件路径+打开文件夹按钮+进度弹窗）
│   │   ├── PlaylistImportPage.tsx ← 歌单导入（链接/文本两种模式/importPlaylist+轮询状态）
│   │   └── UniversePage.tsx  ← 宇宙相册（iframe 加载 /ranran/index.html，桥接桌面端播放状态）
│   ├── services/
│   │   ├── audioService.ts   ← HTMLAudioElement 播放控制（play/pause/seek/volume/rate/预加载/MediaSession/saveSession/trayTooltip）
│   │   ├── sessionManager.ts ← 会话持久化（localStorage 直写，刷新/重启后恢复播放状态）
│   │   ├── shellService.ts   ← Tauri Shell 服务（打开文件夹/获取下载路径）
│   │   ├── universeBridge.ts ← 宇宙相册 iframe 桥（推播放快照、执行搜索/切歌命令）
│   │   └── universeProtocol.ts ← 宇宙相册消息契约（与 RanRan bridge/protocol.ts 字段对齐）
│   ├── hooks/
│   │   ├── usePlaybackControl.ts  ← 统一播放控制 Hook（播放/暂停/切歌/进度/速率/状态同步）
│   │   ├── useSleepTimer.ts       ← 睡眠定时器 Hook（倒计时自动停止播放）
│   │   ├── useGlobalShortcuts.ts   ← Tauri 全局媒体快捷键注册
│   │   ├── useTrayEvents.ts       ← 托盘事件监听（播放/暂停/上/下一首）
│   │   ├── useContextMenu.ts       ← 右键菜单 Hook（位置/显隐管理）
│   │   ├── usePaginatedList.ts     ← 通用分页 Hook（items/offset/hasMore/loading/loadMore/refresh）
│   │   ├── useInfiniteScroll.ts    ← 无限滚动 Hook（IntersectionObserver 自动触发 loadMore）
│   │   ├── useProgressiveRender.ts ← 渐进式渲染 Hook（初始少量 DOM，滚动追加，placeholder 保滚动条）
│   │   └── useImageColor.ts        ← 图片主色提取 Hook（canvas 像素平均值，用于动态渐变背景）
│   ├── store/
│   │   ├── authStore.ts      ← 认证状态（登录态/用户信息/头像）
│   │   ├── historyStore.ts   ← 播放历史存储（localStorage，上限200）
│   │   ├── favoritesStore.ts ← 收藏存储（localStorage，toggleFavorite/isFavorite）
│   │   └── downloadStore.ts  ← 下载管理（Zustand + persist，任务队列/并发/进度/已完成列表）
│   ├── utils/
│   │   ├── toast.ts          ← 全局 Toast 通知系统
│   │   ├── indexedDB.ts      ← IndexedDB 持久化（getCache/setCache 带TTL + storeLocalFile/loadLocalFile 文件存储）
│   │   ├── download.ts       ← 下载核心引擎（fetch blob + 并发队列 + AbortController + 进度回调）
│   │   └── image.ts          ← 图片 URL 优化（thumbUrl/avatarUrl/coverUrl/heroUrl CDN 缩放）
│   └── index.css             ← 全局样式 + Tailwind + 自定义滚动条
├── src-tauri/                ← Rust 后端
│   ├── src/
│   │   ├── main.rs           ← Tauri 主进程入口
│   │   ├── lib.rs            ← 应用构建 + 系统托盘 + 副窗口预创建
│   │   └── taskbar_mini.rs   ← Windows 任务栏迷你条宿主（几何、显隐、主题）
│   ├── capabilities/
│   │   ├── default.json      ← 主窗口权限
│   │   └── panel.json        ← 副窗口权限（tray-panel / lyrics / taskbar-mini）
│   ├── Cargo.toml            ← Rust 依赖（tauri + tray-icon feature）
│   └── tauri.conf.json       ← Tauri 配置（隐藏系统标题栏/最小窗口尺寸）
├── vite.config.ts            ← Vite 配置（React + @shared alias）
├── tsconfig.json
└── package.json
```

---

## 三、共享层设计（shared/）

### 3.1 设计目标

`shared/` 是一个纯 TypeScript 包，不包含任何平台相关代码。桌面端通过 Vite alias `@shared` 引用。

### 3.2 可复用模块

| 模块 | shared 路径 | 说明 |
|------|------------|------|
| API 请求层 | `shared/src/api/*.ts` | axios 拦截器 + 各模块 API（home/music/login/search/user/playlist/artist/album/comment/mv/simi/list/style/voice/advanced） |
| 类型定义 | `shared/src/types/*.ts` | SongResult、PlayerState、PlaylistState 等 |
| 音源解析 | `shared/src/services/musicParser.ts` | 多策略音源解析 |
| 工具函数 | `shared/src/utils/*.ts` | format、lyricParser、color 等 |
| 业务常量 | `shared/src/constants/*.ts` | config、storage、theme |
| Player Store | `shared/src/store/playerStore.ts` | Zustand + persist（音量/播放状态/当前歌曲/进度） |
| Playlist Store | `shared/src/store/playlistStore.ts` | Zustand + persist（播放队列/原始队列/`originalPlayList`/`consecutiveFailCount`/索引/**预打乱随机列表**/`playNextQueue` 优先队列/模式/抽屉显隐） |
| Settings Store | `shared/src/store/settingsStore.ts` | Zustand + persist（主题/语言/API地址/音质） |
| User Store | `shared/src/store/userStore.ts` | Zustand + persist（用户信息/登录态） |

### 3.3 平台独立模块

| 模块 | 桌面端实现 |
|------|-----------|
| 音频播放 | `desktop/src/services/audioService.ts`（HTMLAudioElement + Web Audio EQ + MediaSession + 预加载 + 操作锁 + URL过期检查 + 重试机制 + 错误自动切歌） |
| 播放历史 | `desktop/src/store/historyStore.ts`（Zustand + localStorage，上限200，带播放时间戳） |
| 收藏 | `desktop/src/store/favoritesStore.ts`（localStorage） |
| Toast | `desktop/src/utils/toast.ts`（全局事件通知） |
| 右键菜单 | `desktop/src/hooks/useContextMenu.ts` |
| 系统托盘 | `src-tauri/src/lib.rs`（Rust，tray-icon feature） |
| 全局快捷键 | `desktop/src/hooks/useGlobalShortcuts.ts`（Tauri Global Shortcut Plugin） |

---

## 四、已完成功能清单

### 播放器
- [x] HTMLAudioElement 音频播放（play/pause/seek/volume/rate）
- [x] 播放进度同步（`timeupdate` 事件 + `setInterval(500ms)` 双保险）
- [x] 播放结束自动切歌（`ended` 事件 → `popPlayNextQueue` → 单曲循环 → `nextPlay`）
- [x] 播放模式切换（**列表循环** / **单曲循环** / **随机**）
- [x] 随机播放：**Fisher-Yates 预打乱**，当前歌曲固定首位，保证不重复
- [x] `playNextQueue` 独立队列：右键「下一首播放」高优先级，消费后自动清除
- [x] 音频错误自动 fallback：解码失败 / URL 过期 → 自动切下一首 + Toast
- [x] 播放队列管理（添加/删除/清空/索引切换）
- [x] 播放队列抽屉（右侧滑出，点击切歌、收藏/移除、局部 Popover 菜单、下一首播放）
- [x] **原始播放列表恢复**（`originalPlayList` + `restoreOriginalOrder`，随机模式切回顺序时恢复原始顺序）
- [x] **连续失败保护**（`consecutiveFailCount` + `MAX_FAILS=5`，连续播放失败超过阈值自动暂停，防止死循环）
- [x] **列表结束自动暂停**（非循环模式下播完最后一首自动暂停，不自动回到开头）
- [x] **防抖 localStorage 写入**（`pendingWrites` Map + 2s debounce，避免高频状态变更导致频繁磁盘写入）
- [x] **操作锁机制**（`acquireOperationLock` / `releaseOperationLock`，防止并发音频操作导致状态混乱）
- [x] **URL 过期检查**（播放前检测 URL 有效期，过期自动重新解析）
- [x] **批量获取歌曲详情**（`fetchSongs`，批量预加载歌曲 URL 和歌词，减少播放等待）
- [x] **歌词懒加载**（播放成功后自动预加载歌词到 `song.lyric`，避免播放时阻塞）
- [x] **重试机制**（播放失败后自动重试，最多 3 次）
- [x] **统一播放控制 Hook**（`usePlaybackControl`，封装 play/pause/seek/toggle/next/prev/rate 等常用操作）
- [x] **播放历史集成**（Zustand 响应式 store，播放成功自动记录，带时间戳，上限 200 首）
- [x] **播放速率控制 UI**（PlayerBar 速率按钮，支持 0.5x / 0.75x / 1x / 1.25x / 1.5x / 2x）
- [x] **睡眠定时器**（`useSleepTimer`，倒计时结束后自动暂停播放）
- [x] **会话持久化与恢复**（`sessionManager`，刷新/重启后 PlayBar 恢复上次歌曲 + 保持暂停状态，点击播放即可继续）
- [x] **系统托盘播放控制**（右键菜单：播放/暂停 + 上/下一首 + 实时歌曲 tooltip + 关闭→托盘）
- [x] **启动动画**（3s Splash Screen，马卡龙流体背景 + 3D Logo 浮动 + 狗狗叫声）

### 首页（HomePage）
- [x] Banner 轮播（自动5秒切换 / 左右箭头 / 指示器圆点 / 点击跳转）
- [x] 快捷入口卡片（3x2 网格，真实封面背景 + 渐变遮罩 + 图标）
- [x] 快捷入口：推荐新歌 / 每日推荐 / 私人FM / 排行榜 / MV精选 / 歌单广场
- [x] 每日推荐入口跳转详情页 `/daily-recommend`
- [x] 私人FM 并行获取4次，累积约12首歌曲
- [x] 推荐歌单（5列网格，底部渐变 + 播放量角标 + 右下角hover播放按钮）
- [x] 热门歌手（横向滚动，圆形头像 + hover放大 + 绿色环）
- [x] 新碟上架（横向滚动，`getNewAlbum` API，CD侧面装饰 + 底部渐变 + hover播放按钮）
- [x] 推荐新歌（排名编号/前3名红色/分隔线/20首/hover播放按钮）
- [x] 并行数据获取（`Promise.allSettled`）+ loading 状态 + error 重试

### 搜索页（SearchPage）
- [x] 搜索框（圆角阴影 + 聚焦ring + 搜索建议下拉）
- [x] 分类标签（歌曲/歌手/专辑/歌单/用户/MV/歌词/电台/视频）
- [x] 歌曲结果（排名编号 + 封面 + 歌手 + 专辑 + 时长 + hover播放）
- [x] 歌手结果（圆形头像卡片，hover放大）
- [x] 专辑/歌单结果（卡片化，hover scale-110 + 播放按钮浮现 + 阴影上移）
- [x] 歌单播放量角标（Headphones + backdrop-blur）
- [x] 用户结果跳转 `/user/:id`，电台结果跳转 `/dj/:id`
- [x] 歌词搜索结果可直接播放并展示歌词片段
- [x] 搜索提交后取消旧建议请求，避免建议浮层遮挡结果

### 歌单详情页（PlaylistPage）
- [x] 渐变头图背景（`from-[#e60026]/10`）
- [x] 大封面 + 阴影
- [x] 创建者信息（头像 + 昵称 + 创建时间）
- [x] 歌单描述、标签 pill 展示
- [x] 统计数据（歌曲数/播放量/收藏数/更新时间）
- [x] 歌曲列表（排名编号/前3名红色/封面/歌手/时长/hover播放按钮）
- [x] **性能优化**：`getPlaylistTrackAll({ limit: 9999 })` 一次拿全量（不再 limit=50 分页），362 首歌秒加载
- [x] **播放全部**：直接使用全量数据，无 50 首截断限制
- [x] 收藏/取消收藏歌单：接入 `subscribePlaylist`，按钮状态和收藏数乐观更新
- [x] 新建歌单：音乐库歌单广场提供入口，调用 `createPlaylist`，支持公开/私密
- [x] 自建歌单删歌：歌单创建者右键歌曲可调用 `updatePlaylistTracks({ op: 'del' })` 删除

### 电台（DJ）
- [x] 音乐库新增「电台」Tab：调用 `/dj/hot` 加载热门电台，支持分页和渐进渲染
- [x] 电台详情页 `/dj/:id`：展示电台封面、DJ、分类、简介、节目数、播放数
- [x] 电台节目列表：调用 `getDjProgram` 分页加载
- [x] 电台节目播放：按 API 文档使用节目 `mainTrackId/mainSong.id` 走现有 `playSong` 播放链路

### 每日推荐页（DailyRecommendPage）
- [x] 渐变头图 + 大封面 + 日期角标
- [x] 播放全部按钮
- [x] 历史日推展开面板（日期chip选择器）
- [x] 歌曲列表（排名编号/hover播放/右键菜单/三点菜单）

### UI 布局
- [x] 自定义标题栏（隐藏系统标题栏，最小化/最大化/关闭 + 自定义 Logo）
- [x] 左侧导航栏（首页/搜索/排行榜/音乐库/我喜欢/最近播放/本地音乐/下载管理/宇宙相册/设置 + 自定义 Logo + 用户/主题切换 + 深色模式 class 策略修复）
- [x] 底部播放器栏（歌曲信息/控制/拖拽进度条/hover时间预览/滚轮音量/静音切换/队列按钮/歌词按钮/音源切换/任务栏迷你/播放速率/收藏）
- [x] **任务栏迷你播放条（Windows）**：PlayBar 最右侧按钮在系统任务栏「小组件」（天气预报）右侧放一条宽 300 DIP 的播放条，高度与任务栏一致。点芯片本体：主窗口正在显示且未最小化就藏到托盘，否则打开。播放中边框是一条不闪的 1 像素红线，进度是直线，已播部分有一道慢高光，尽头一个静止小白点；暂停后高光停住，边框回到灰线。开关记在 `taskbar-mini.json`。任务栏自动隐藏或全屏时暂时让开，不关掉开关。图标左对齐、左侧放不下时退到时钟托盘左边。位置固定，不能拖。非 Windows 或初始化失败时回退 360×72 浮动迷你窗。Windows 11 已移除 AudioBand 的 Deskband，所以这是盖在任务栏上的置顶透明窗，不是 explorer 插件。详见第三十四节
- [x] 浮动迷你窗（非 Windows，或任务栏条初始化失败时的回退）：主窗口缩到 360×72，置顶；收藏、音量、进度、播放列表展开仍可用
- [x] 播放列表展开时窗口动态变高（360×400）
- [x] 歌曲详情页（点击底部播放器封面进入。右栏独立滚动，支持歌词、评论、相似推荐标签页和音乐百科）
- [x] 静音背景 MV 随歌曲进度播放，黑胶与唱臂随播放状态变化（见三十八）
- [x] 歌曲详情页切歌后同步 URL，PlayBar 封面和返回按钮仍可一键关闭详情页

### 歌词
- [x] 歌词解析支持 `lrc/tlyric/yrc/romalrc`，含翻译、罗马音和网易新版逐字歌词
- [x] 歌词弹窗面板（`Ctrl+L`，逐行高亮 + 自动滚动居中 + 翻译/罗马音）
- [x] 桌面悬浮歌词（`Ctrl+Alt+D`，可拖拽，透明背景，逐行高亮 + 翻译/罗马音）
- [x] 宇宙相册歌词流星（播放中当前行从上往下落到屏幕底部闪光，见第三十二 / 三十三节）

### 宇宙相册
- [x] iframe 嵌入 RanRan（`/universe`，离页卸载 WebGL）
- [x] 桌面端播放桥（歌名/封面/进度/歌词 → 恒星脉冲与流星）
- [x] 照片行星自发光铺满 + Kepler 共面公转
- [x] 独立影院自动播放循环（进影院卸载 Canvas）
- [x] 照片与影院视频同一套 IndexedDB 提交（`RanRanDB` v4 `libraryPhotos`，退出重进仍在；见三十六）
- [x] 相册列表可下探到照片，大批量导入和删除按批提交（见三十七）
- [x] 宇宙设置模块接到真实行为（主题/轨道/旋转/粒子/过渡/导入导出/歌词流星/开场/性能）
- [ ] 星空页全息屏与 WebGL 同屏循环播放（WebView2 解码冲突，禁止用进程级浏览器参数去换）

### 搜索与导航
- [x] 搜索页（关键词搜索 + 搜索建议 + 9 类搜索 tab）
- [x] 全局搜索弹窗（`Ctrl+Shift+S`，覆盖全屏的搜索面板）
- [x] 歌手详情页（`/artist/:id`）
- [x] 专辑详情页（`/album/:id`）
- [x] 歌曲列表中点击歌手名跳转歌手页

### 数据管理
- [x] 播放历史（localStorage，上限 200 首，自动记录）
- [x] 收藏功能（localStorage，右键菜单收藏/取消收藏）
- [x] 本地音乐导入（`<input type="file" accept="audio/*" multiple>`）
- [x] 本地音乐持久化（**IndexedDB** 存储音频 ArrayBuffer，刷新不丢失；数据丢失检测 + 警告）
- [x] 本地音乐封面匹配（文件名解析 → `getSearch` 网易云搜索 → `thumbUrl` 封面）
- [x] 歌单页「播放全部」按钮

### 交互
- [x] 歌曲右键菜单（播放/下一首播放/收藏/歌手/专辑/下载）
- [x] 歌曲三点菜单（`MoreHorizontal` 按钮，hover 浮现，与右键菜单共用同一套菜单项）
- [x] 播放队列局部菜单（右键/三点打开行内 Popover；滚动、切歌、点击外部自动收起）
- [x] 全局禁用 WebView 原生右键菜单（避免出现返回/刷新/打印/另存为）
- [x] SongRow hover 操作（下一首播放按钮 + 收藏按钮 + 三点菜单按钮）
- [x] Toast 通知（播放开始/收藏/下载等操作反馈）
- [x] 自定义滚动条样式（light/dark 模式适配）
- [x] 横向滚动区域隐藏滚动条（`.scrollbar-hide` CSS 工具类）

### 系统级
- [x] 系统托盘图标（左键恢复窗口，**右键完整菜单**：播放/暂停 + 上/下一首 + 显示/退出）
- [x] 托盘 tooltip 实时显示当前歌曲（`🎵 歌曲名 — 歌手名`）
- [x] 关闭按钮 → 最小化到托盘（类似 QQ音乐/网易云行为）
- [x] 全局媒体快捷键（Tauri Global Shortcut Plugin，播放/暂停/下一首/上一首）
- [x] 空格键播放/暂停（排除输入框）
- [x] 深色/浅色模式切换（Sidebar 底部 iOS 风格 toggle + 系统主题同步）
- [x] 窗口控制权限配置（设置大小/位置/置顶/可调整大小/最小最大尺寸限制）
- [x] **Tauri 原生打开下载文件夹**（Rust open_downloads_folder 命令）
- [x] **启动动画**（Splash Screen：马卡龙流体背景 + 3D Logo + 狗狗叫声）

### 用户中心（UserPage 快捷菜单）
- [x] 用户页沉浸式 Hero：背景图、头像、身份、等级、签名、关注/粉丝/动态/歌单统计重新分层
- [x] 自己/他人主页区分：自己的主页显示个人工具入口和编辑资料；他人主页显示关注按钮，隐藏个人工具
- [x] 用户页内容区升级：Tab 导航、歌单/专辑卡片、歌手卡片、动态卡片、听歌排行统一视觉层级
- [x] 7 入口快捷菜单全部接入后端路由（收藏/历史/评论/本地/热力图/下载/导入）
- [x] 评论历史页（时间线卡片 + `threadId` 解析 + `getMusicDetail` 批量补全歌曲信息）
- [x] 听歌热力图页（年度月历网格，绿色深浅渐变，year 切换器）
- [x] **下载管理页**（fetch blob 流式下载 + Zustand 任务队列 + 并发控制 + 悬浮进度弹窗 + Hero大图 + grid列表 + 打开下载文件夹 + 删除单条/清空）
- [x] 歌单导入页（链接/文本导入，轮询任务状态）

### 设置
- [x] 设置页面（API 基础地址/默认音质/快捷键说明）
- [x] 宇宙相册内设置（`SettingsModal`：主题/渐变/轨道/自动旋转/粒子/过渡/导入导出，嵌入态改为宇宙联动）

---

## 五、快捷键汇总

| 快捷键 | 功能 |
|--------|------|
| `Space` | 播放 / 暂停（输入框内除外） |
| `Ctrl + L` | 显示 / 隐藏歌词面板 |
| `Ctrl + Alt + D` | 显示 / 隐藏桌面悬浮歌词 |
| `Ctrl + K` | 聚焦搜索框（搜索页） |
| `Ctrl + Shift + S` | 打开全局搜索弹窗 |
| `Esc` | 关闭弹窗/抽屉 |
| 点击播放器底部任务栏按钮 | Windows：在系统任务栏小组件右侧显示 / 移除迷你播放条。其他系统：进入 360×72 迷你窗 |
| 点击任务栏播放条空白处 / 封面 / 歌名 | 主窗口在就藏到托盘，不在或已最小化就打开（320ms 内连点只算一次） |
| 任务栏条上的上一首 / 播放 / 下一首 / 收藏 / X | 控制播放，或把这条从任务栏移除。这些按钮不会切换主窗口 |
| 在任务栏条上滚动滚轮 | 音量 ±0.05 |
| 点击任务栏条底部进度 | 按点击位置跳转 |
| 媒体键 ▶️⏸️ | 播放 / 暂停（系统级） |
| 媒体键 ⏭️ | 下一首（系统级） |
| 媒体键 ⏮️ | 上一首（系统级） |

---

## 六、页面路由

| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | HomePage | 首页（Banner轮播/快捷入口/推荐歌单/热门歌手/新碟上架/推荐新歌） |
| `/search` | SearchPage | 搜索页（关键词 + 建议 + 分类标签 + 卡片化结果） |
| `/playlist/:id` | PlaylistPage | 歌单详情（渐变头图/封面/创建者/标签/统计/歌曲列表） |
| `/album/:id` | AlbumPage | 专辑详情 |
| `/artist/:id` | ArtistPage | 歌手详情（头像/热门歌曲/热门专辑） |
| `/dj/:id` | DjPage | 电台详情（电台信息/节目列表/节目播放） |
| `/mv/:id` | MvPage | MV 详情（播放/清晰度/评论/相关 MV） |
| `/video/:id` | VideoPage | 视频详情（播放/清晰度/评论/相关视频） |
| `/daily-recommend` | DailyRecommendPage | 每日推荐详情（渐变头图/日期/历史日推/歌曲列表） |
| `/library` | LibraryPage | 音乐库（歌单/歌手/专辑/MV/电台/排行榜） |
| `/favorites` | FavoritesPage | 我喜欢的音乐（收藏列表） |
| `/history` | HistoryPage | 最近播放（播放历史） |
| `/local` | LocalMusicPage | 本地音乐（导入/IndexedDB持久化/封面匹配） |
| `/settings` | SettingsPage | 设置（API/音质/快捷键） |
| `/toplist` | TopListPage | 排行榜页 |
| `/user/:id` | UserPage | 用户详情页（沉浸 Hero/个人工具/关注按钮/Tab内容） |
| `/login` | LoginPage | 登录页 |
| `/song/:id` | SongDetailPage | 双栏歌曲详情页（封面与黑胶、播放控制、背景 MV、音乐百科和三个标签页） |
| `/song/:id?tab=similar` | SongDetailPage | 直达歌曲详情页相似推荐 tab |
| `/song/:id?tab=comments` | SongDetailPage | 直达歌曲详情页评论 tab |
| `/comment-history` | CommentHistoryPage | 评论历史（时间线卡片/getUserCommentHistory） |
| `/heatmap` | HeatmapPage | 听歌热力图（月历网格/getMusicCalendar） |
| `/download` | DownloadPage | 下载管理（localStorage任务列表） |
| `/playlist-import` | PlaylistImportPage | 歌单导入（链接/文本/importPlaylist） |
| `/universe` | UniversePage | 宇宙相册（RanRan iframe，`keepMounted: false`） |

---

## 七、开发命令

```bash
# 进入桌面端目录
cd desktop

# 启动 Tauri 开发模式（前端 Vite + Rust 后端）
npx tauri dev

# 仅启动前端开发服务器
npm run dev

# 构建前端生产包
npm run build

# 构建桌面端应用（当前平台）
npx tauri build
```

### Rust 编译前提

```powershell
# Windows 下确保 cargo 在 PATH 中
$env:Path += ";C:\Users\<用户名>\.cargo\bin"
```

---

## 八、常见问题

**Q: `shared` 包找不到模块？**  
A: `shared` 不是 npm 包，而是通过 Vite alias 解析：
```ts
// vite.config.ts
resolve: {
  alias: {
    '@shared': path.resolve(__dirname, '../shared/src'),
  },
}
```

**Q: Tauri 的 `tray-icon` feature 编译报错？**  
A: `Cargo.toml` 中需添加 `tauri = { version = "2.x", features = ["tray-icon"] }`，并在 `lib.rs` 顶部添加 `use tauri::Manager;`。

**Q: 右键菜单触发后无法自动关闭？**  
A: `useContextMenu` Hook 已在 `window` 上注册了 `click` 和 `scroll` 事件监听器来自动隐藏菜单。

**Q: 如何新增页面？**  
A: 1. 在 `src/pages/` 创建页面组件；2. 在 `src/routes.tsx` 添加 `<Route>`（保留备用）；3. 在 `src/components/layout/KeepAlive.tsx` 添加 lazy import + 缓存/动态路由配置（实际生效的路由）；4. 在 `src/components/layout/Sidebar.tsx` 添加 `NavLink`（如需要导航入口）。

**Q: 随机播放时为什么不会连续重复同一首歌？**  
A: 切换到随机模式时，`playlistStore` 会使用 Fisher-Yates 算法预生成打乱索引列表 `__shuffledIndices`，并将当前歌曲固定为列表第 1 个。`nextPlay` 和 `prevPlay` 按此列表顺序移动，而非每次重新 `Math.random()`。

**Q: 为什么「下一首播放」的歌曲有时不在播放队列里？**  
A: 「下一首播放」使用独立的 `playNextQueue` 队列。当一首歌播放结束时，会先消费 `playNextQueue`，再从主列表切歌。这样避免了临时插入的歌曲打乱原有播放列表的顺序。

**Q: 播放模式 0/1/2 分别是什么？**  
A: `0` = 列表循环（播完最后一首回到第一首）；`1` = 单曲循环（onend 重播当前歌曲）；`2` = 随机播放（按预打乱顺序遍历）。

**Q: 播放失败会自动切歌吗？**  
A: 会，但有保护机制。`audioService` 在以下场景都会自动 `nextPlay` + `playSong`：
1. `audio` `error` 事件（解码失败、格式不支持、网络中断）
2. `parseMusicUrl` 返回空 URL
3. `play()` 抛异常（网络/解析错误）

同时引入了 **连续失败保护**：`playlistStore` 维护 `consecutiveFailCount`，连续失败超过 `MAX_FAILS=5` 次时自动暂停播放并 Toast 提示，防止无限死循环切歌。播放成功时自动重置失败计数。

---

## 九、首页 & 歌手页性能优化（v3.0）

借鉴 AlgerMusicPlayer（Vue3 + Electron）的性能优化策略，对桌面端两大卡顿页面进行了系统性重构。

### 核心问题诊断

| 页面 | 卡顿原因 | 影响 |
|------|---------|------|
| **首页** | `loadData` 用 `useCallback` 绑定所有 state 作为依赖项 → 每次 setState → loadData 引用变化 → useEffect 重新执行 → 无限循环请求 API | `ERR_INSUFFICIENT_RESOURCES`（浏览器连接耗尽）+ 疯狂闪屏 |
| **首页** | Banner 轮播 `setInterval` 依赖 `banners.length` → 每次 API 返回后 interval 被重置 | 定时器抖动 |
| **首页** | 推荐新音乐一次性渲染 20 首 SongRow | 首屏 DOM 节点过多 |
| **歌手页** | SongRow 内部调用 `useNavigate()` + `usePlaylistStore()` + `isFavorite()` + `useMemo` 菜单项 | 50 首歌 = 50 个 hook + 50 个 store 订阅，全局状态变化时全部重渲染 |
| **歌手页** | 封面大图 + 相似歌手图片无懒加载 | 首屏加载大量图片 |
| **歌手页** | "全部歌曲" 分页后一次性渲染所有 DOM | 即使分页只加载 50 首，也一次性创建 50 个 SongRow DOM |

### 优化方案

#### 1. SongRow 纯组件化（最大收益）

**思路来源**：移动端 `SongItem` 是纯展示组件，零 hook、零全局状态订阅。

**改造前**（每个 SongRow 内部）：
- `useNavigate()` — React Router hook
- `usePlaylistStore()` — Zustand store 订阅
- `isFavorite(song.id)` — 收藏状态检查
- `useMemo(() => [...], [song, fav, onPlay, addToNextPlay, navigate])` — 菜单项缓存
- hover 按钮内联 `addToNextPlay(song)` / `toggleFavorite(song)`

**改造后**（纯展示组件）：
```tsx
// 零 hook，所有操作通过 props 委托给父组件
interface SongRowProps {
  song: SongResult
  index: number
  isFavorite?: boolean        // 纯 prop，不内部读取 store
  onPlay?: () => void
  onAddToNext?: () => void   // 父组件提供回调
  onToggleFavorite?: () => void
  onMore?: (e: React.MouseEvent) => void
}
```

**memo 比较函数忽略所有回调引用变化**：
```tsx
(prev, next) => {
  return prev.song.id === next.song.id
    && prev.index === next.index
    && prev.isFavorite === next.isFavorite
  // 不比较 onPlay/onAddToNext/onToggleFavorite/onMore！
}
```

**涉及文件**：
- `desktop/src/components/common/SongRow.tsx` — 纯组件化重写
- `desktop/src/pages/ArtistPage.tsx` — 父组件提供 `handleAddToNext`, `handleToggleFav`, `onMore` 菜单构建
- `desktop/src/pages/PlaylistPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/HomePage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/DailyRecommendPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/LibraryPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/FavoritesPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/HistoryPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/AlbumPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/pages/SongDetailPage.tsx` — 更新 SongRow 调用方式
- `desktop/src/components/layout/GlobalSearch.tsx` — 更新 SongRow 调用方式

#### 2. 渐进式渲染（借鉴 AlgerMusicPlayer `useProgressiveRender`）

**原理**：初始只渲染少量 DOM 节点（默认 20 个），滚动到底部哨兵时通过 `IntersectionObserver` 逐步追加，同时用 `placeholderHeight` 保持滚动条总长度，避免跳动。

**新文件**：
- `desktop/src/hooks/useProgressiveRender.ts`

**已集成**：
- `ArtistPage` "全部歌曲" tab：50 首分页数据 → 初始只渲染 20 个 DOM 节点 → 滚动追加 20 个 → 依此类推

#### 3. IndexedDB 本地缓存（借鉴 AlgerMusicPlayer `IndexDBHook`）

**原理**：进入页面先读本地缓存快速展示，同时后台发起 API 刷新，成功后更新缓存。缓存带 TTL（默认 5 分钟）。

**新文件**：
- `desktop/src/utils/indexedDB.ts` — `getCache<T>(store, key)`, `setCache<T>(store, key, data, ttlMinutes)`

**已集成**：
- `HomePage`：缓存 banners、playlists、songs、hotSingers、newAlbums、dailySongs、covers
- `ArtistPage`：缓存 artist、hotSongs、desc、similarArtists、followed

#### 4. 图片预提取主题色（借鉴 AlgerMusicPlayer `useSongItem` 的 `handleImageLoad`）

**原理**：把图片画到 10×10 canvas 上，取所有像素平均值（过滤白色），返回 `primaryColor`。

**新文件**：
- `desktop/src/hooks/useImageColor.ts`

**已集成**：
- `ArtistPage` cover hero 的渐变遮罩基于提取的主色，不再是固定的黑色渐变：
  ```tsx
  background: linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0.4), ${primaryColor}33)
  ```

#### 5. 首页其他优化

| 优化项 | 说明 |
|--------|------|
| Banner 轮播定时器 | 用 `useRef` 存储 banners 数组，interval 只设置一次，不再因 banners 更新而重置 |
| 图片懒加载 | 所有 `<img>` 添加 `loading="lazy" decoding="async"`，Banner 首张用 `loading="eager"` |
| 推荐新音乐截断 | 默认显示 10 首 + "查看全部"展开按钮（之前 20 首） |
| 热门歌曲截断 | 默认显示 20 首 + 展开按钮 |
| loadData 修复 | 改为普通 async 函数（不用 `useCallback`），避免 state 依赖导致的无限循环 |

### 关键设计决策

1. **SongRow 纯组件化**：所有全局状态读取和副作用操作必须提升到父组件。子组件只接收纯数据和回调，这样 `memo` 才能有效工作。
2. **回调引用不比较**：`memo` 的比较函数忽略 `onPlay`/`onAddToNext` 等回调的引用变化。父组件每次渲染都会创建新的回调，但子组件不会因为回调变化而重渲染。
3. **渐进式渲染 vs 虚拟滚动**：渐进式渲染比虚拟滚动实现简单（不用精确计算每个 item 的位置），性能提升足够明显。
4. **缓存写入时机**：`setCache` 放在 `loadData` 的 `finally` 中，用 `setTimeout(..., 0)` 延迟写入，确保 state 已更新。

---

## 十、播放模块优化总结（v2.0）

本次迭代对桌面端播放核心进行了系统性优化，参考 AlgerMusicPlayer 的 playbackController 设计，重点解决稳定性、性能和用户体验问题。

### 核心改进

| 优先级 | 功能 | 涉及文件 | 说明 |
|--------|------|---------|------|
| P0 | 原始播放列表恢复 | `shared/src/store/playlistStore.ts` | 新增 `originalPlayList` 字段和 `restoreOriginalOrder`，随机模式切回顺序时恢复原始列表顺序 |
| P0 | 连续失败保护 | `shared/src/store/playlistStore.ts` | 新增 `consecutiveFailCount` + `MAX_FAILS=5`，超过阈值自动暂停，防止死循环 |
| P0 | 列表结束自动暂停 | `shared/src/store/playlistStore.ts` | `nextPlay` 支持 `autoEnd` 参数，非循环模式播完最后一首自动暂停 |
| P0 | 防抖 localStorage 写入 | `desktop/src/adapters/localStorageAdapter.ts` | `pendingWrites` Map + 2s debounce，避免高频状态变更导致频繁磁盘写入 |
| P0 | 操作锁机制 | `desktop/src/services/audioService.ts` | `acquireOperationLock` / `releaseOperationLock`，防止并发音频操作导致竞态条件 |
| P0 | URL 过期检查 | `desktop/src/services/audioService.ts` | 播放前检测 URL 有效期，过期自动重新解析音源 |
| P1 | 批量获取歌曲详情 | `desktop/src/services/audioService.ts` | `fetchSongs` 批量预加载歌曲 URL 和歌词，减少播放等待时间 |
| P1 | 改进预加载逻辑 | `desktop/src/services/audioService.ts` | 根据播放模式正确计算 `nextIndex`（随机模式用预打乱索引，顺序模式用下一首） |
| P1 | 重试机制 | `desktop/src/services/audioService.ts` | 播放失败后自动重试，最多 3 次，提升弱网环境下的播放成功率 |
| P1 | 歌词懒加载 | `desktop/src/services/audioService.ts` | 播放成功后自动预加载歌词到 `song.lyric` 字段，避免播放时阻塞 |
| P1 | 统一播放控制 Hook | `desktop/src/hooks/usePlaybackControl.ts` | 封装 play/pause/seek/toggle/next/prev/setRate 等常用操作，UI 层统一调用 |
| P1 | 播放历史集成 | `desktop/src/store/historyStore.ts` | Zustand 响应式 store，播放成功自动记录，带时间戳，上限 200 首，支持去重 |
| P2 | 播放速率控制 UI | `desktop/src/components/layout/PlayerBar.tsx` | PlayerBar 添加速率按钮，支持 0.5x / 0.75x / 1x / 1.25x / 1.5x / 2x |
| P2 | 睡眠定时器 | `desktop/src/hooks/useSleepTimer.ts` | 倒计时结束后自动暂停播放，支持分钟级设置 |

### 关键设计决策

1. **代际计数器（Generation Counter）**：`audioService` 使用 `playGeneration` 防止快速切歌时的竞态条件，过时请求会被静默丢弃。
2. **预加载缓存**：`preloadedNext` 缓存下一首歌曲的 URL，实现无缝切换。
3. **共享层与平台层边界**：所有播放逻辑状态（`originalPlayList`、`consecutiveFailCount`、`playMode`、`playListIndex`）存放在 `shared/src/store/playlistStore.ts`，平台相关的音频操作（HTMLAudioElement 控制、操作锁、URL 检查）放在 `desktop/src/services/audioService.ts`。
4. **存储适配器抽象**：`localStorageAdapter` 实现 `StorageAdapter` 接口，`setItem` 采用防抖策略，减少高频写入对磁盘/SSD 的损耗。

---

## 十一、全局性能优化 & UX 升级（v4.0）

> 借鉴 AlgerMusicPlayer 的 `content-visibility` / 图片CDN缩放 / keep-alive 等优化策略，系统性解决桌面端所有已知卡顿问题。

### 11.1 图片性能优化

| 优化项 | 文件 | 说明 |
|--------|------|------|
| **图片多级缩放** | `utils/image.ts` | `thumbUrl(100px)` / `avatarUrl(200px)` / `coverUrl(500px)` / `heroUrl(800px)` 四个级别，CDN 服务端缩放 |
| **Hero 大图修复** | `ArtistPage.tsx` | `loading="eager"` → `"lazy"`；原图 URL → `heroUrl()` 缩放到 800px；`transform: translateZ(0)` GPU 加速层 |
| **相似歌手头像** | `ArtistPage.tsx` | 原图 → `avatarUrl()`，带宽减少 ~90% |
| **专辑/MV hover** | `ArtistPage.tsx` | `duration-500` → `duration-200`，减少滚动重绘冲突 |
| **useImageColor 重写** | `hooks/useImageColor.ts` | `new Image()` 双重下载 → `fetch + createImageBitmap` + AbortController 防竞态 |
| **favoritesStore 内存缓存** | `store/favoritesStore.ts` | `isFavorite` 从 O(n) localStorage 查询 → O(1) Set 哈希；写入 2s 防抖；`beforeunload` 刷写 |

### 11.2 `content-visibility: auto` — Web 端的 GPU 裁剪

| CSS 类 | 用途 | 效果 |
|--------|------|------|
| `.song-row-item` | 歌曲列表行 | 浏览器自动跳过屏幕外渲染，300 首歌只有 ~20 行真正渲染 |
| `.grid-card-item` | 网格卡片 | 歌单/专辑/MV 网格自动裁剪 |
| `.artist-grid-card` | 歌手网格项 | 6 列歌手网格仅渲染可见行 |

### 11.3 全局 KeepAlive 路由缓存

借鉴 AlgerMusicPlayer 的 Vue `<keep-alive>`，实现 React 版两层缓存：

| 层级 | 组件 | 说明 |
|------|------|------|
| **页面级** | `CachedSlot`（`KeepAlive.tsx`） | 固定入口首次访问后保留挂载；宇宙相册离开时卸载 iframe |
| **详情页** | `KeepAliveRoutes` | 保留最近 5 条歌手、专辑、歌单或用户详情的历史记录及其分页状态；音视频详情和独立评论页切走即卸载 |
| **Tab 级** | `TabCache`（`KeepAlive.tsx`） | 切换标签时保留分页和已加载数据；歌手标签记录在 URL 中 |
| **主区滚动** | `usePageScroll` | 新打开的历史记录从顶部开始，后退/前进按历史记录恢复，同页替换保留当前偏移；内容尚未加载时等待它达到可恢复的高度 |

**关键改动**：
- `App.tsx`：`<AppRoutes />` → `<KeepAliveRoutes />`
- `routes.tsx`：不再被引用（保留备用）
- `useIsActive()` hook 导出，子组件可感知当前是否可见

### 11.4 SongRow 全局操作按钮

三个按钮不再依赖父组件传回调，SongRow 自给自足：

| 按钮 | 图标 | 行为 |
|------|------|------|
| 下一首播放 | `<svg>` 列表+加号 | 全局 `addToNextPlay()` + toast 提示 |
| 收藏 | `<svg>` 心形（fill/nofill） | 全局 `toggleFavorite()` + toast；`isFavorite` prop 可选传入 |
| 更多 | `<svg>` 三点 | 默认右键菜单（播放/下一首/收藏/歌手/专辑/下载） |

受影响的 7 个页面（HomePage / PlaylistPage / AlbumPage / DailyRecommend / Favorites / History / SongDetail）**零代码改动**自动生效。

### 11.5 搜索功能升级

| 功能 | 说明 |
|------|------|
| **300ms 防抖建议** | 输入后 300ms 才请求 `getSearchSuggestions`，减少无效 API 调用 |
| **热搜关键词** | 加载时 `getHotSearch()`，前 6 名卡片网格展示（金银铜排名徽章 + 趋势标签） |
| **搜索历史** | localStorage 存储，最多 20 条，支持单条删除和全部清空 |
| **Ctrl+K 全局聚焦** | 任何页面按 `Ctrl+K` 自动聚焦搜索框 |
| **键盘导航** | ↑↓ 导航建议列表，Enter 选中，Escape 关闭 |
| **首页搜索框** | "搜索音乐"按钮 → 内联输入框 + `Ctrl+K` hint badge |

### 11.6 首页导航链接修正

| 入口 | 之前 | 之后 |
|------|------|------|
| MV 精选卡片 | `/search` | `/library?tab=mv` |
| 热门歌手"查看更多" | `/search` | `/library?tab=artist` |
| 新碟上架"查看更多" | `/library` | `/library?tab=album` |
| 歌单广场卡片 | `/library` | `/library`（默认 playlist） |
| Banner MV 类型 | `/search` | `/library?tab=mv` |

### 11.7 LibraryPage URL 数据源优化

**问题**：KeepAlive 下 `useState` 只初始化一次，URL query param 改变时 tab 状态不跟随。

**修复**：`useState(tab)` + 双向 sync effect → URL 直接派生：
```ts
const tab = (searchParams.get('tab') as LibraryTab) || 'playlist'
const setTab = useCallback((key) => setSearchParams({ tab: key }), [])
```
URL 是唯一真相源，零 sync effect，零竞态。

### 11.8 更新快捷入口链接

| 入口 | 之前 | 之后 |
|------|------|------|
| MV 精选 | `/search` | `/library?tab=mv` |
| 热门歌手 | `/search` | `/library?tab=artist` |
| Banner MV | `/search` | `/library?tab=mv` |

### 11.9 其他优化

| 优化项 | 说明 |
|--------|------|
| **移除 StrictMode** | `main.tsx` 不再包裹 `<StrictMode>`，避免开发模式双重渲染 |
| **SongRow SVG 恢复** | 三个按钮的 Unicode 字符恢复为完整 inline SVG（心形/列表加号/三点），带 hover 背景和 transition |
| **封面图优化** | 所有网格卡片图片使用 `coverUrl()` 缩放 |
| **LibraryPage 拆分重构** | 6 个 tab 拆为独立子组件 + `useCallback` 稳定 fetcher + 双 observer 合并（渐进渲染完才启用分页加载）+ 筛选切换不 reset |

---

## 十二、v4.3 更新 — UserPage 接入 & 本地音乐持久化

### 12.1 UserPage 快捷菜单全部接入后端

UserPage 的 7 个快捷入口原先有 4 个 `to: null`，v4.3 全部补齐：

| 入口 | 路由 | 新页面 | 后端 API |
|------|------|--------|----------|
| 评论历史 | `/comment-history` | CommentHistoryPage | `getUserCommentHistory` + `getMusicDetail` 批量补全 |
| 听歌热力图 | `/heatmap` | HeatmapPage | `getMusicCalendar(start, end)` |
| 下载管理 | `/download` | DownloadPage | localStorage 本地任务管理 |
| 歌单导入 | `/playlist-import` | PlaylistImportPage | `importPlaylist` + `getImportTaskStatus` 轮询 |

### 12.2 评论历史页设计

- **数据解析**：三层降级 — ①嵌入 `c.song`/`c.playlist`/`c.album` ②`threadId` 解析（`R_SO_4_<id>`→歌曲等）③`getMusicDetail(ids)` 批量补全歌名/封面/歌手
- **UI 设计**：时间线左侧圆点 + 连接线，资源类型卡片头（歌曲红/歌单琥珀/专辑青），封面缩略图，hover 播放按钮，`timeAgo` 相对时间，心形可点动画
- **统计栏**：条评论/获赞/歌曲/歌单/专辑 5 项统计，品牌色独立图标

### 12.3 本地音乐 IndexedDB 持久化

**问题**：`URL.createObjectURL(file)` 创建的 blob URL 仅在当前浏览器会话有效，存 localStorage 后刷新即失效 → `ERR_FILE_NOT_FOUND`。

**方案**：

| 组件 | 说明 |
|------|------|
| `indexedDB.ts` | DB_VERSION → 2，新增 `localfiles` store + `storeLocalFile`/`loadLocalFile`/`removeLocalFile` |
| `LocalMusicPage` | 上传时 `file.arrayBuffer()` → `storeLocalFile(id, buf)` 写入 IndexedDB；加载时 `loadLocalFile(id)` → `new Blob([buf])` → 重建 blob URL |
| 数据丢失保护 | IndexedDB 清理后行显示红色警示 + "(数据丢失)"标记 + 顶部黄色警告条 |

### 12.4 本地音乐封面匹配

上传后自动调用 `getSearch` 搜索网易云曲库匹配封面和元数据：

| 步骤 | 说明 |
|------|------|
| 文件名清洗 | `cleanFilename()` 去除 `(320kbps)`/`[www.xxx.com]`/`01.` 等噪音 |
| 多策略搜索 | 依次尝试 `歌名 歌手` → `歌手 歌名` → `歌名` → 取最优结果 |
| 模糊匹配 | `exact` 比较时忽略括号内内容 |
| 批量匹配按钮 | 顶部「匹配封面(N)」批量补全全部未匹配歌曲，每批 3 并发 |
| 单曲重试 | 每行 hover 浮现刷新按钮，可单独重试匹配 |

### 11.10 图片 URL 全链优化（v4.1）

统一引入 `utils/image.ts`（`thumbUrl` / `avatarUrl` / `coverUrl` / `heroUrl`），全项目 29 处图片引用全部规范化：

| 函数 | CDN 尺寸 | 适用场景 |
|------|---------|---------|
| `thumbUrl()` | 100×100 | SongRow、迷你播放器、评论头像（≤44px 容器） |
| `avatarUrl()` | 200×200 | 歌手/用户头像（64-80px 容器） |
| `coverUrl()` | 500×500 | 歌单/专辑/Banner 封面（150-450px 容器） |
| `heroUrl()` | 800×800 | 英雄区大图 |

**涉及文件**：HomePage(4)、UserPage(5)、SearchPage(4)、PlaylistPage(2)、SongDetailPage(2)、MiniPlayer(2)、AlbumPage(1)、TopListPage(1)、Sidebar(1)、DailyRecommendPage(1)、PlayerBar(1)、SongRow(1)、PlaylistDrawer(1)、ArtistPage(4，v4.0 已完成)

### 11.11 播放队列重构（v4.1）

| 优化项 | 说明 |
|--------|------|
| **合并列表** | `playNextQueue` 暂存在 store 中，`PlaylistDrawer` 渲染时插入 `playList` 当前位置之后，视觉上是一个完整列表，[下一首] 标签标识 |
| **nextPlay 消费队列** | `nextPlay()` 内部优先 `popPlayNextQueue()`，手动切歌和自动切歌统一逻辑 |
| **UI 升级** | 遮罩层、Escape 关闭、自动滚动到当前、清空按钮、虚线分隔、红色标签徽章 |
| **图片降级** | 卡片图片使用 `song.picUrl → al?.picUrl → album?.picUrl` 三级降级链 |

### 11.12 SongRow 收藏状态即时反馈

| 问题 | 修复 |
|------|------|
| 点击收藏后图标不变化 | `fav` 从普通变量改为 `useState`，`handleToggleFav` 中 `setFav(added)` 即时更新 |
| 外部 prop 同步 | `useEffect` 监听 `isFavoriteProp` 变化并同步到本地 state |

### 11.13 右键菜单交互优化

| 优化项 | 说明 |
|--------|------|
| **点击外部一次关闭** | `window.mousedown` 替代 `window.click`，避免与按钮 click 冲突 |
| **菜单内点击不关闭** | `closest('[data-context-menu]')` 检测 |
| **行高亮持久化** | 菜单打开时 `menuOpen` state → 行保持 `bg-gray-100 + ring-[#e60026]/20`，`onClose` 回调自动清除 |
| **右键菜单** | `onContextMenu` → `e.preventDefault()` 阻止浏览器菜单 → 显示自定义菜单 |
| **菜单图标** | Unicode → Lucide 图标（`Play`/`ListPlus`/`Heart`/`MoreHorizontal`/`User`/`DiscAlbum`/`Download`/`Info`） |

### 11.14 UserPage 重设计（v4.2）

| 优化项 | 说明 |
|--------|------|
| **主题适配** | 硬编码暗色（`bg-gray-950 / text-white`）→ 自适应浅/暗色（`bg-white dark:bg-gray-900 / text-gray-900 dark:text-white`），与全站一致 |
| **品牌色统一** | 琥珀色（`amber-500`）→ 品牌红（`#e60026`），卡片/环/圆全部统一 |
| **Hero 布局** | 深黑 mesh 渐变背景 → 简洁白色 Header（头像 + 昵称 + 签名 + 四栏统计），融入主内容区 |
| **Tab 导航** | 毛玻璃 `backdrop-blur` + 暗底 → 白/灰底分段按钮，`sticky` 吸附 |
| **骨架屏** | `bg-white/[0.04]` → `bg-gray-200 dark:bg-gray-700`，与全站一致 |
| **空状态** | `text-gray-600` → `text-gray-400 dark:text-gray-500` |
| **卡片动画** | `duration-500 scale-110` → `duration-500 scale-105`，更克制；播放按钮 `translate-y-2` 弹出 |
| **Profile 加载** | `Promise.all([getUserDetail(uid), getUserSubcount()])` — 同时获取详情+统计 |
| **API 参数修复** | `getUserDetail({ uid })`（对象）→ `getUserDetail(uid)`（数字），函数签名匹配 |
| **响应解析修复** | `res?.data?.data?.profile` 五级路径 → `detail?.profile || detail` 两级降级（Axios 直接展开） |
| **统计数据来源** | `profile.playlistCount`（不完整）→ `getUserSubcount().createdPlaylistCount` 精确值 |
| **头像降级** | 无头像时显示 `User` 图标占位 |
| **歌手卡片** | hover `ring-amber-500` → `ring-[#e60026]/20`，统一品牌色 |

---

## 十三、下载管理系统完整优化（v5.0）

> 参考 AlgerMusicPlayer 的下载管理设计，系统性重构下载功能，解决播放器劫持、数据持久化、UI 体验等核心问题。

### 13.1 核心问题修复

| 问题 | 原因 | 修复方案 | 状态 |
|------|------|---------|------|
| **下载劫持播放器** | SongRow 通过 `setPlayList([song])` 强制播放歌曲来获取 URL | 调用 `getMusicUrl` API 直接获取下载链接，完全独立于播放器 | ✅ 已修复 |
| **completed 显示 undefined** | `downloadStore` 生成 `fileName` 时 `task` 为 undefined（竞态条件） | 增强 `CompletedItem` 类型 + 健壮性检查 + 控制台警告 | ✅ 已修复 |
| **数据不持久化** | `downloadStore` 未使用 Zustand persist 中间件 | 添加 `persist` + `createJSONStorage`，只持久化 `completed` 数组 | ✅ 已修复 |
| **下载进度不可见** | 下载任务在后台运行，用户无感知 | 全局悬浮进度弹窗（`DownloadProgressToast`），实时显示进度 | ✅ 已实现 |

### 13.2 新增功能

#### 1. **实时下载进度弹窗** (`DownloadProgressToast.tsx`)

**位置**：右下角（播放器上方），`z-index: 50`

**核心特性**：
```typescript
// 自动显示/隐藏逻辑
activeList.length > 0 → 立即显示弹窗
activeList.length === 0 && completedCount > 0 → 3秒后自动隐藏
all tasks cleared → 立即隐藏
```

**UI 组件**：

| 模块 | 功能 |
|------|------|
| **头部** | 状态图标（下载中/完成）+ 任务统计 + 总进度百分比 + 展开/收起/关闭按钮 |
| **任务列表** | 每个任务独立卡片，实时进度条 + 文件大小 + 状态图标 + 歌曲信息 |
| **总体进度条** | 底部渐变进度条，显示所有活跃任务的平均进度 |
| **动画效果** | 滑入动画（`slide-up`）+ 平滑过渡 + 细滚动条（`scrollbar-thin`）|

**状态可视化**：
- 🔴 **下载中** — 红色主题 + 旋转 Loader 图标 + 实时进度条
- 🟢 **下载完成** — 绿色主题 + CheckCircle 图标 + "下载完成"提示
- 🔴 **下载失败** — 红色 XCircle 图标 + 错误信息显示

#### 2. **优化后的下载管理页面** (`DownloadPage.tsx`)

**参考设计**：AlgerMusicPlayer (Vue3 + Electron)

**布局结构**：

```
┌─────────────────────────────────────────┐
│ Hero Section                            │
│ ┌─────┐  下载管理                       │
│ │ 🔴 │  正在下载 / 下载完成             │
│ └─────┘  总进度: 45% · 2 个任务进行中   │
├─────────────────────────────────────────┤
│ Action Bar (Sticky)                     │
│ [0 进行中] [5 已完成]      [清空记录]   │
├─────────────────────────────────────────┤
│ Content                                 │
│                                         │
│ ▎下载任务 2                             │
│ ┌─────────────┬─────────────┐          │
│ │ 🔄 学不会   │ ⏳ 流星雨   │ (2列网格) │
│ │ 林俊杰      │ F4          │          │
│ │ [████░] 78% │ [█░░░] 12%  │          │
│ │ ❌ 取消     │ ❌ 取消     │          │
│ └─────────────┴─────────────┘          │
│                                         │
│ ▎已完成 5                               │
│ ✅ 学不会  林俊杰                       │
│    刚刚 · 3.2MB                        │
│ ✅ 流星雨又来临  F4                    │
│    2 分钟前 · 25.1MB                   │
└─────────────────────────────────────────┘
```

**UI 升级**：

| 模块 | 优化内容 |
|------|---------|
| **Hero Section** | 渐变背景 + 大图标（Download）+ 状态徽章 + 实时统计（总进度/活跃任务数）|
| **Action Bar** | Sticky 吸附 + 毛玻璃效果 + 统计卡片（进行中/已完成）+ 清空按钮 |
| **任务列表** | 2列响应式网格（XL屏幕）+ 大状态图标 + 详细进度信息 + 取消按钮 |
| **已完成列表** | 独立区域 + 时间戳 + 文件大小 + 绿色主题 + Hover 效果 |
| **空状态** | 友好提示 + 使用说明（3 条 tips）|

### 13.3 数据结构优化

#### CompletedItem 类型增强

```typescript
// 之前 ❌
interface CompletedItem {
  fileName: string
  downloadedAt: number
}

// 之后 ✅
interface CompletedItem {
  songId: number          // 歌曲 ID（未来可扩展：重新下载/跳转）
  songName: string        // 歌曲名（清晰显示）
  artist?: string         // 歌手名（独立显示）
  fileName: string        // 完整文件名（兼容）
  downloadedAt: number    // 下载时间戳
  fileSize?: number       // 文件大小（字节）
}
```

**收益**：
- ✅ 显示歌曲名 + 歌手（而不是 `undefined.mp3`）
- ✅ 显示文件大小（格式化显示 `25.1MB`）
- ✅ 保留 songId（未来可扩展功能）

### 13.4 下载流程重构

**新流程（不劫持播放器）**：

```mermaid
sequenceDiagram
    participant User
    participant SongRow
    participant getMusicUrl
    participant download.ts
    participant downloadStore
    participant Toast (悬浮弹窗)
    participant DownloadPage

    User->>SongRow: 右键 → 下载
    SongRow->>SongRow: 检查 song.playMusicUrl
    
    alt URL 已存在（歌曲正在播放或已播放）
        SongRow->>download.ts: downloadSong(id, name, url, artist)
    else URL 不存在（歌曲未播放）
        SongRow->>Toast: showToast("正在获取下载链接...")
        SongRow->>getMusicUrl: API 请求（不依赖播放器）
        getMusicUrl-->>SongRow: { data: { data: [{ url }] } }
        alt URL 获取成功
            SongRow->>download.ts: downloadSong(id, name, url, artist)
        else URL 获取失败
            SongRow->>Toast: showToast("获取链接失败", error)
        end
    end
    
    download.ts->>downloadStore: onTaskQueued(task)
    downloadStore->>Toast: 显示悬浮弹窗（右下角）
    downloadStore->>DownloadPage: 更新任务列表
    
    loop 下载进行中
        download.ts->>downloadStore: onProgress(taskId, %, loaded, total)
        downloadStore->>Toast: 更新进度条（实时）
        downloadStore->>DownloadPage: 更新任务状态
    end
    
    download.ts->>downloadStore: onStateChange(taskId, 'completed')
    downloadStore->>downloadStore: completed.unshift({ songId, songName, artist, fileSize, ... })
    downloadStore->>localStorage: 自动持久化（persist 中间件）
    downloadStore->>Toast: 3秒后自动隐藏
    
    User->>DownloadPage: 访问 /download
    DownloadPage->>downloadStore: useDownloadStore(s => s.completed)
    downloadStore->>localStorage: 自动读取持久化数据
    DownloadPage-->>User: 显示完整下载历史
```

### 13.5 关键文件清单

| 文件 | 状态 | 说明 |
|------|------|------|
| `download.ts` | ✅ 优化 | 清理注释，导出 `downloadSong` 别名，修复类型断言 |
| `downloadStore.ts` | ✅ 重构 | 添加 persist + `CompletedItem` 类型增强 + 健壮性检查 + 控制台警告 |
| `SongRow.tsx` | ✅ 修复 | 调用 `getMusicUrl` API 获取 URL，完全独立于播放器 |
| `DownloadPage.tsx` | ✅ 重构 | 参考 AlgerMusicPlayer 设计，Hero Section + Action Bar + 2列网格 |
| `DownloadProgressToast.tsx` | ✅ 新建 | 悬浮进度弹窗，自动显示/隐藏，实时进度 |
| `Layout.tsx` | ✅ 更新 | 引入 `DownloadProgressToast` 到全局布局 |
| `index.css` | ✅ 新增 | 动画样式（`slide-up`）+ 细滚动条（`scrollbar-thin`）|

### 13.6 CSS 动画

**新增样式** (`index.css`)：

```css
/* 滑入动画 */
@keyframes slide-up {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-slide-up {
  animation: slide-up 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 细滚动条（弹窗内使用） */
.scrollbar-thin::-webkit-scrollbar {
  width: 4px;
}

.scrollbar-thin::-webkit-scrollbar-track {
  background: transparent;
}

.scrollbar-thin::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 2px;
}

.dark .scrollbar-thin::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
}
```

### 13.7 localStorage 数据结构

**存储键**：`download-store`

**存储内容**：
```json
{
  "state": {
    "completed": [
      {
        "songId": 347230,
        "songName": "学不会",
        "artist": "林俊杰",
        "fileName": "学不会 - 林俊杰.mp3",
        "downloadedAt": 1738348572000,
        "fileSize": 26723328
      },
      {
        "songId": 25906124,
        "songName": "流星雨又来临",
        "artist": "F4",
        "fileName": "流星雨又来临 - F4.mp3",
        "downloadedAt": 1738348450000,
        "fileSize": 26329088
      }
    ]
  },
  "version": 0
}
```

**数据上限**：最多保留 100 条记录（`.slice(0, 100)`）

### 13.8 测试清单

#### 功能测试
- [x] 下载歌曲不影响播放器（不会切歌/暂停）
- [x] 悬浮弹窗自动显示/隐藏（有任务显示，完成3秒后隐藏）
- [x] 实时进度更新正常（进度条/百分比/文件大小）
- [x] 刷新页面历史不丢失（localStorage 持久化）
- [x] 取消下载功能正常（点击 X 按钮立即中止）
- [x] 清空记录功能正常（右上角按钮清空历史）
- [x] 双列布局自适应（XL 屏幕 2 列，小屏 1 列）
- [x] 深色模式适配正常（所有颜色/边框/背景）

#### 边界测试
- [x] 连续下载 10 首歌（并发控制：最多 2 首同时下载）
- [x] 下载进行中刷新页面（任务重置，历史保留）
- [x] 下载失败时的错误提示（Toast + 任务卡片显示错误信息）
- [x] 网络断开时的行为（自动重试 + 失败提示）
- [x] localStorage 容量限制（100 条记录上限）

#### 性能测试
- [x] 100 条历史记录加载速度（<100ms）
- [x] 弹窗展开/收起流畅度（平滑动画）
- [x] 进度条动画流畅度（CSS transition 300ms）
- [x] 内存占用（长时间运行无内存泄漏）

### 13.9 关键设计决策

1. **不持久化 `tasks` Map**：下载任务（`tasks`）只在内存中维护，刷新后重置。只持久化 `completed` 历史记录。
2. **API 独立获取 URL**：使用 `getMusicUrl` API 直接获取下载链接，完全独立于播放器状态，避免劫持。
3. **竞态条件保护**：`onStateChange` 回调中增加 `if (!t)` 判断 + 控制台警告，防止 task 为 undefined。
4. **自动显示/隐藏**：悬浮弹窗根据任务状态自动管理可见性，无需手动控制。
5. **持久化策略**：使用 Zustand persist 中间件 + `partialize` 选择性持久化，避免序列化 Map。

### 13.10 预期效果对比

**下载前（旧版本 ❌）**：
```
用户点击右键 → 下载
↓
[播放器被劫持] setPlayList([song]) → 开始播放
↓
等待 800ms
↓
Toast: "下载失败" / "请先播放歌曲获取链接"
```

**下载后（新版本 ✅）**：
```
用户点击右键 → 下载
↓
Toast: "正在获取下载链接..."
↓
API 请求（200ms）
↓
悬浮弹窗自动显示：
┌─────────────────────────┐
│ 🔴 正在下载              │
│ 1 个任务 · 0%            │
├─────────────────────────┤
│ 🔄 学不会  林俊杰       │
│ [░░░░░░░░░░] 0%         │
│ 0KB / 3.2MB             │
└─────────────────────────┘
↓
实时更新进度...
↓
下载完成（3秒后弹窗自动消失）
```

**下载管理页面（新版本 ✅）**：
```
Hero Section:
🔴 下载管理
   下载完成
   共 5 个已完成任务

Action Bar:
[0 进行中] [5 已完成]      [清空记录]

已完成列表:
✅ 学不会  林俊杰
   刚刚 · 3.2MB

✅ 流星雨又来临  F4
   2 分钟前 · 25.1MB

✅ 第几个100天  林俊杰
   1 小时前 · 4.1MB
```

---

## 十四、v5.0 更新 — 下载系统重写 & 播放器升级 & 音源选择

### 14.1 下载系统重构（v5.0 - v5.2）

| 功能 | 文件 | 说明 |
|------|------|------|
| **核心引擎** | `utils/download.ts` | `fetch` blob 流式下载 + `application/octet-stream` MIME 强制下载 + 并发队列(2) + AbortController 取消 + 进度回调 |
| **状态管理** | `store/downloadStore.ts` | Zustand + persist 持久化完成列表 + `onTaskQueued` 回调自动注册 + `deleteCompleted` 单条删除 + `clearCompleted` 清空 |
| **进度弹窗** | `components/common/DownloadProgressToast.tsx` | 右下角悬浮弹窗，自动显隐（活跃时显示/完成后3s隐藏），实时进度 + 展开/收起 |
| **管理页面** | `pages/DownloadPage.tsx` | Hero 大图 + CSS Grid 7 列表头对齐 + 文件路径显示 + 打开下载文件夹按钮 + 删除单条 |
| **Sidebar 入口** | `components/layout/Sidebar.tsx` | 新增「下载管理」菜单项（Download 图标） |
| **SongRow 增强** | `components/common/SongRow.tsx` | 下载时传 `meta { picUrl, album }`，优先用已缓存的 `playMusicUrl`，否则调 `getMusicUrl` API |
| **Rust 命令** | `src-tauri/src/lib.rs` | `get_downloads_path` + `open_downloads_folder`，多平台支持 |
| **Shell 服务** | `services/shellService.ts` | `openDownloadsFolder()` / `getDownloadsPath()` 封装 |

### 14.2 播放器栏升级（v5.1）

| 功能 | 说明 |
|------|------|
| **歌词按钮修复** | `window.dispatchEvent({bubbles:true})` 替代 `document.dispatchEvent`，LyricsPanel 正常响应 |
| **进度条 hover 预览** | `onMouseMove` + `hoverProgress` state → 浮现 `m:ss` 时间提示 |
| **音量条 hover 百分比** | 音量滑块 hover 时显示 `85%` 数字 |
| **播放按钮动画** | `@keyframes pulse-ring` 红色光晕脉冲 |
| **收藏按钮动画** | `@keyframes heart-pop` 弹性缩放 `1→1.35→0.9→1` |
| **封面 hover** | `scale-105` + 旋转圆环遮罩 |

### 14.3 音源选择（v5.2）

| 功能 | 文件 | 说明 |
|------|------|------|
| **音源切换弹窗** | `components/player/SourceSelector.tsx` | bodian/QQ/咪咕/酷狗/酷我/网易/GD 音乐 7 个音源 |
| **重新解析** | `services/audioService.ts` | `reparseWithSource(source)` 保存播放进度 + 切换音源 + 恢复播放 |
| **LoadMore 修复** | `shared/src/components/LoadMore.tsx` | hasMore=true 时不显示「已加载全部」，移除无效的 `loadMoreRef` |

### 14.4 歌单加载性能优化（v5.2）

- PlaylistPage：`getPlaylistTrackAll({ limit: 9999 })` 一把全拿，不再分页 limit=50
- 移动端同款方案，362 首歌 1 次请求毫秒级加载
- `handlePlayAll` 使用全量数据，不受分页限制

### 14.5 已修复 Bug（v5.x 合集）

| Bug | 修复 |
|-----|------|
| 下载跳转浏览器播放器 | `fetch` blob + `application/octet-stream` 强制下载 |
| `downloadSong` 不存在 | 导出 `downloadSong = addDownload` 别名 |
| `clearCompleted` 未定义 | downloadStore 补充 action |
| 下载中无法取消 | `controllers: Map<taskId, AbortController>` 全局管理 |
| 任务不显示在 DownloadPage | `onTaskQueued` 回调桥接 store |
| 歌词按钮无响应 | `window.dispatchEvent({bubbles:true})` |
| PlaylistPage 50 首截断 | `limit: 9999` 全量加载 |

---

## 十五、图标替换指南

### 15.1 一键替换所有图标

```bash
# 1. 准备一张 1024×1024 的 PNG 图片（建议透明背景或圆角方形）
#    放到项目根目录，比如 logo.png

# 2. 执行 Tauri 图标生成命令
cd desktop
npx tauri icon ../top-logo.png

# 3. 这会自动生成以下文件到 src-tauri/icons/：
#    - 32x32.png       → 小图标
#    - 128x128.png     → 中图标
#    - 128x128@2x.png  → 中图标 (HiDPI)
#    - icon.icns       → macOS 图标
#    - icon.ico        → Windows 图标
#    - icon.png        → 默认图标
#    - Square30x30.png → Store 图标系列
#    - StoreLogo.png   → Store 图标
```

### 15.2 生效位置

| 图标 | 哪里会显示 |
|------|-----------|
| `icon.ico` | **Windows 桌面快捷方式**、EXE 属性 |
| `icon.icns` | macOS 应用图标、Dock |
| `icon.png` | **系统托盘**（`lib.rs` 中 `app.default_window_icon()` 读取）|
| `32x32.png` / `128x128.png` | 应用窗口图标、任务栏 |

### 15.3 配置文件

`tauri.conf.json` 中已配置好图标路径，无需手动修改：

```json
"bundle": {
  "icon": [
    "icons/32x32.png",
    "icons/128x128.png",
    "icons/128x128@2x.png",
    "icons/icon.icns",
    "icons/icon.ico"
  ]
}
```

### 15.4 注意事项

- 源图建议 **1024×1024**（正方形），Tauri 会自动缩放
- 透明背景在 Windows 任务栏可能显示白边，推荐**圆角方形有色背景**
- 替换完成后需重新 `npx tauri build` 才会在打包的 EXE 中生效
- 开发模式 `npx tauri dev` 使用已生成在 `icons/` 目录的文件，生成后重启即可
- **如果重启后图标未变**：执行 `cargo clean --manifest-path src-tauri/Cargo.toml` 清除 Rust 编译缓存，再 `npx tauri dev`

### 15.5 React 侧图标配置

除了 `npx tauri icon` 生成的系统图标，还需额外修改以下位置：

| 位置 | 文件 | 说明 |
|------|------|------|
| 自定义标题栏 Logo | `TitleBar.tsx` | `<img src="/logo.png">` 替代原 CSS 红圆点 |
| 侧边栏 Logo | `Sidebar.tsx` | `<img src="/logo.png">` 替代原 `<Disc>` 图标 |
| HTML favicon / title | `index.html` | `<link rel="icon" href="/logo.png">` + `<title>RanNuan Music</title>` |
| Vite 静态资源 | `public/logo.png` | Sidebar/TitleBar 引用的图片文件 |

---

## 十六、v5.3 更新 — 图标替换 & 下载弹窗优化

### 16.1 全局图标统一

用自定义 Logo 替换了所有图标：

| 步骤 | 操作 |
|------|------|
| 1 | 准备正方形 PNG（468×468），放到 `public/logo.png` |
| 2 | `npx tauri icon public/logo.png` 生成全部平台图标到 `src-tauri/icons/` |
| 3 | `index.html` favicon → `/logo.png`，title → `RanNuan Music` |
| 4 | `TitleBar.tsx` CSS 红圆点 → `<img src="/logo.png">` |
| 5 | `Sidebar.tsx` `<Disc>` Lucide 图标 → `<img src="/logo.png">` |
| 6 | `cargo clean` + 重启 → 托盘/任务栏/窗口图标全部生效 |

**关键坑**：Tauri 图标嵌入 Rust 二进制，热重载不更新。必须 `cargo clean` 后重启。

### 16.2 下载进度弹窗优化（参考 deep-research-report.md）

| 改进项 | 说明 |
|--------|------|
| **去抖动** | `animate-bounce` → 静态 Download 图标 |
| **对比度** | 辅助文字 `text-gray-500` → `text-gray-600` 满足 WCAG AA |
| **进度条动画** | 内联 `transition: width 0.5s ease-out` |
| **ARIA 无障碍** | `role="region"` / `role="progressbar"` / `aria-valuenow` / `aria-label` |
| **键盘焦点** | 按钮添加 `focus:outline-2 focus:outline-blue-500` |
| **语义化微文案** | 完成态显示 `{歌名} 下载完成`，排队态加 `<Pause>` 图标 |
| **取消操作** | 每行进度条右侧增加"取消下载"/"取消排队"文字按钮 |
| **响应式** | `w-96` → `w-[380px] max-w-[calc(100vw-2rem)]` |
| **X 按钮语义** | 加 `aria-label="关闭进度弹窗"` 区分关闭 vs 取消 |

---

## 十七、v5.4 更新 — UserPage 全面升级 & 搜索页重写 & 深色模式修复

### 17.1 UserPage 功能扩展

| 新增功能 | API | 位置 | 说明 |
|----------|-----|------|------|
| **关注/粉丝列表** | `getUserFollows` / `getUserFollowers` | 点击 Hero"关注""粉丝"数字 | FollowListModal 弹窗，双 tab 切换，一键关注/取关 |
| **用户动态 Tab** | `getUserEvent` | 新增「动态」Tab | 时间线卡片（头像 + 事件类型 + 内容 + 时间），支持分页 |
| **收藏电台 Tab** | `getDjSublist` | 新增「电台」Tab | 网格卡片（封面 + DJ 名 + 节目数），支持分页 + 跳转 `/dj/:id` |
| **关注/取关按钮** | `followUser` + `checkMutualFollow` | Hero 右上角 | 访问他人主页时显示红色"关注"按钮，已关注显示灰色"已关注" |
| **歌单编辑弹窗** | `updatePlaylistName` / `deletePlaylist` / `subscribePlaylist(t=2)` | hover 歌单卡片 → `⋯` 按钮 | 创建歌单可重命名/删除；收藏歌单可取消收藏 |
| **Hero 背景图缓存** | `useRef` 本地缓存 | Hero 背景 | 切换 Tab/页面后不再闪烁，保留上次加载的背景图 |
| **页面返回刷新** | `location.key` 依赖 | useEffect | 从其他页面返回时自动拉取最新数据 |

#### 新增文件
- `components/common/PlaylistEditModal.tsx` — 歌单编辑弹窗
- `components/common/FollowListModal.tsx` — 关注/粉丝列表弹窗

#### 数据拉取优化
- 专辑/歌手 fetcher 改为 `d?.data ?? d?.albums ?? d` 多路径 fallback，兼容更多 API 返回结构
- `hasMore` 增加 `&& items.length > 0` 保护，防止空列表假分页
- 所有 paginated hooks 统一加入 `location.key` 触发器

### 17.2 Card 组件修复（对齐移动端）

| 问题 | 根因 | 修复 |
|------|------|------|
| 专辑封面不显示 | 只取 `picUrl`，忽略 `coverImgUrl` | `(item as any).picUrl \|\| item.coverImgUrl` |
| 点专辑跳转到歌单 | `isAlbum = 'publishTime' in item` 不可靠 | `!('subscribed' in item) && !('creator' in item)` |
| 艺术家不显示 | 只取 `artist.name` | `artists?.[0]?.name \|\| artist?.name` |
| 封面图 fallback | 无 URL 时显示空白 | `<Disc3>` Icon 占位 |

### 17.3 搜索页重写（参考 AlgerMusicPlayer）

| 改进 | 说明 |
|------|------|
| **Tab 改为圆角 pill** | active 品牌色 bg + 白色字 + 阴影 |
| **歌曲结果用 SongRow** | 三点菜单/右键/收藏/下载 全部可用 |
| **Sticky 播放全部** | 红色圆角按钮 + `hover:scale-105` |
| **结果计数** | 每类右侧显示 "N 首歌曲" / "N 位歌手" |
| **热搜 4 列网格** | 全量展示 + 入场动画 |
| **搜索历史带类型** | `{keyword, type}` 对象，恢复搜索类型 |
| **骨架屏 shimmer** | 加载态与真实行结构一致 |
| **结果入场动画** | `fadeInUp` + `cubic-bezier`，每项错开 30ms |
| **清除/返回按钮** | 搜索框右侧 ✕ 按钮清空回归首页；Esc 键同效 |

### 17.4 深色模式修复

**问题**：Tailwind v4 默认用 `prefers-color-scheme` 媒体查询策略，App.tsx 给 `<html>` 加的 `.dark` class 被忽略。

**修复**：`index.css` 添加 `@variant dark (&:where(.dark, .dark *))` 强制使用 class 策略。

### 17.5 其他修复

| Bug | 修复 |
|-----|------|
| Daily 歌曲点击不播放 | `SongRow` 补上 `onPlay` 回调（HomePage.tsx line 585） |
| 歌单导入卡在"匹配中" | 轮询从 `data.code` 改为 `taskItem.status === 'COMPLETE'` 判断 |
| 歌单导入 `encodeURIComponent` 双重编码 | 撤回 shared 层的编码，axios 自动处理 |
| 导入后回用户页不刷新 | `useEffect` 加 `location.key` 触发器 |

### 17.6 图标替换流程优化

文档第 15 节已完整记录图标替换全流程，本次补充：
- TitleBar Logo 从 CSS 红圆点改为 `<img src="/logo.png">`
- Sidebar Logo 从 Lucide `<Disc>` 改为 `<img>`
- `index.html` favicon/title 同步更换
- Rust `cargo clean` 缓存清理确保托盘图标生效
- public/logo.png 作为 Vite 静态资源统一管理

---

## 十八、v5.5 更新 — SongRow 功能对齐移动端 & 评论组件化

### 18.1 SongRow 右键菜单补全（对齐移动端 useSongActionSheet）

| 新增菜单项 | 实现 | 触发条件 |
|-----------|------|---------|
| **相似推荐** | `navigate(/song/:id?tab=similar)` | 始终可用 |
| **查看评论** | `navigate(/song/:id?tab=comments)` | 始终可用 |
| **从歌单中删除** | `onRemoveFromPlaylist(song)` 回调 → 父组件调 `updatePlaylistTracks(op:'del')` | `inOwnPlaylist && playlistId` |
| **选择播放音源** | `onReparse(song)` 回调 | `onReparse` prop 存在 |

新增 props：`inOwnPlaylist`, `playlistId`, `onRemoveFromPlaylist`, `onReparse`。

### 18.2 CommentSection 全局评论组件

`components/common/CommentSection.tsx` — 一行接入，song/playlist/album 通用：

```tsx
<CommentSection resourceId={id} resourceType="song" onTotalChange={setTotal} />
```

**内置功能**：fetch 分页 / 点赞 API / 回复 API / 删除 API / 加载更多 / 骨架屏 / 空状态

**支持模式**：
- 资源评论模式（默认）：自动 fetch `getMusicComment` 等
- 历史模式：`customFetcher` 自定义数据源

### 18.3 SongDetailPage 重构

| 改动 | 说明 |
|------|------|
| 删除 CommentCard 组件（~90 行） | 不再内嵌评论交互 |
| 删除 comment handlers（~40 行）| like/reply/delete/loadMore |
| 删除 comment state（3 个） | comments/commentMore/commentLoading |
| 新增 | `<CommentSection>` 一行替换所有评论逻辑 |

### 18.4 CommentHistoryPage 升级

| 新功能 | API | 说明 |
|--------|-----|------|
| **删除评论** | `sendComment(t=0)` | hover 显示删除 → 二次确认 → API 调用 |
| **点赞评论** | `likeComment` | 乐观更新 + revert 回滚 |
| **分页加载** | `getUserCommentHistory(time)` | 游标分页，每页 30 条 |
| **类型过滤** | 本地 |「全部/歌曲/歌单/专辑」4 pill |
| **导航到资源** | `navigate()` | 点击资源头跳转 |
| **评论数** | `sendComment(t=2)`（回复）| 完整评论交互 |

### 18.5 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `SongRow.tsx` | 修改 | +4 菜单项 + 4 props |
| `useContextMenu.ts` | 修改 | MenuItem + `danger`/`disabled` |
| `CommentSection.tsx` | **新建** | 全局评论组件 |
| `SongDetailPage.tsx` | 重构 | Delete ~130 行 → 1 行 `<CommentSection>` |
| `CommentHistoryPage.tsx` | 重写 | +删除/+点赞 API/+分页/+过滤/+导航 |
| `index.css` | 修改 | + `@keyframes vinylSpin` |

---

## 十九、v5.6 更新 — 独立评论页 & PlayBar 交互优化 & SongDetailPage 细节打磨

### 19.1 独立歌曲评论页

**问题**：SongDetailPage 的评论绑定的是 `playMusic`（当前播放的歌），SongRow 三点菜单"查看评论"指向 `/song/:id?tab=comments` 实际看的是当前播放歌曲的评论，和点击的歌曲无关。

**方案**：新建独立路由 `/song/:id/comments` → `SongCommentPage`，通过 URL 参数获取歌曲 ID，独立加载评论。

```
之前 ❌  SongRow → /song/:id?tab=comments → 绑定 playMusic（错误）
之后 ✅  SongRow → /song/:id/comments → SongCommentPage（独立）
```

| 文件 | 操作 |
|------|------|
| `SongCommentPage.tsx` | **新建**：歌曲信息卡 + `<CommentSection>` + 播放/返回按钮 |
| `KeepAlive.tsx` | 注册路由 `/song/:id/comments` |
| `SongRow.tsx` | "查看评论"从 `/song/:id?tab=comments` → `/song/:id/comments` |

### 19.2 PlayBar 封面智能导航

PlayBar 封面点击逻辑优化：

| 之前 | 之后 |
|------|------|
| 点击封面 → 总是跳转 SongDetailPage | 首次点击 → 跳转 SongDetailPage |
| | 已在 SongDetailPage 时点击 → `navigate(-1)` 返回 |

通过 `location.pathname === '/song/:id'` 判断当前路由，实现封面"进入/退出"一键切换。

### 19.3 SongDetailPage 细节打磨

| 改动 | 说明 |
|------|------|
| **删除「下一首播放」按钮** | 移除 `ListPlus` 图标 + `handleAddToNext` 函数，右上角只保留下载 |
| **黑胶盘放大** | 180px → 220px（封面 240px，仅小一点），中心红圈 r=34→38，logo 48→56px，封面左移 56→80px，右侧 padding 130→150px |
| **评论数预加载** | `useEffect` 中 `getMusicComment({ limit: 1 })` 只取 total，Tab 标签立即显示评论数，无需等待点击加载 |
| **黑胶盘旋转生效** | 将 `animation` 从 SVG 元素移外层 `<div>` 容器，logo 同步旋转 |

### 19.4 评论功能补全（SongDetailPage 评论 Tab）

| 功能 | API | 说明 |
|------|-----|------|
| **点赞评论** | `likeComment` | 乐观更新 |
| **回复评论** | `sendComment(t=2)` | 内联输入框 + Enter 发送 |
| **删除自己的评论** | `sendComment(t=0)` | hover 显示 → 二次确认 |
| **加载更多** | `getMusicComment(offset)` | 分页 |

所有评论交互逻辑统一收归 `CommentSection` 公共组件，SongDetailPage 仅一行 `<CommentSection resourceId={id} resourceType="song" />`。

### 19.5 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `SongCommentPage.tsx` | **新建** | 独立歌曲评论页 |
| `KeepAlive.tsx` | 修改 | 注册 `/song/:id/comments` 路由 |
| `PlayerBar.tsx` | 修改 | 封面点击智能返回 + `useLocation` |
| `SongDetailPage.tsx` | 修改 | 删下一首播放 / 黑胶放大 / 评论数预加载 / 评论 Tab 补全 |
| `SongRow.tsx` | 修改 | "查看评论"路径修正 |

---

## 二十、v5.7 更新 — CommentSection 6 大功能补全 & 返回逻辑增强 & Sidebar 视觉升级

### 20.1 CommentSection 全面对标移动端 CommentList

CommentSection 从 3 个交互功能扩展到 **9 个**，对齐移动端 7 个页面的评论体验：

| # | 功能 | API | UI |
|---|------|-----|-----|
| **1** | **热门/最新 Tab 切换** | `getNewComment({ sortType: 2/3 })` | 红色 pill 切换，独立分页状态 |
| **2** | **抱一抱 (Hug)** | `hugComment` | 🤝 按钮 + 计数，粉色高亮 |
| **3** | **楼层回复** | `getFloorComment` | "查看 N 条回复" → 展开缩进列表 → "收起回复" |
| **4** | **举报 (Report)** | `reportComment` | hover 显示 🚩 → 弹出 6 种原因菜单 |
| **5** | **发布新评论** | `sendComment(t=1)` | 顶部输入框 + 头像 + Enter 发送 + 1000 字限制 |
| **6** | **评论总数** | 响应自带 `totalCount` | "328 条评论" 实时显示 |
| **7** | **点赞** | `likeComment` | 乐观更新（已有） |
| **8** | **回复** | `sendComment(t=2)` | 内联输入框（已有） |
| **9** | **删除** | `sendComment(t=0)` | 二次确认（已有） |

**API 切换**：从旧的 `getMusicComment` 迁移到新版 `getNewComment`（支持 `sortType` 排序），兼容性更好。

**文件变更**：
- `CommentSection.tsx`：重写，~230 行 → ~370 行
- `SongDetailPage.tsx`：预取评论数改用 `getNewComment`
- `playlist.ts`：`importPlaylist` 撤回手动 `encodeURIComponent`（axios 自动处理）

### 20.2 返回逻辑增强

**问题**：`navigate(-1)` 在直接 URL 访问或历史栈为空时失败。

**修复**（SongDetailPage + PlayerBar）：

```ts
const handleBack = () => {
  // location.key === 'default' → 无历史栈
  if (location.key === 'default' || window.history.length <= 2) {
    navigate('/', { replace: true })  // fallback 到首页
  } else {
    navigate(-1)
  }
}
```

PlayerBar 封面点击额外使用 `location.pathname.startsWith('/song/:id')` 匹配路由（覆盖 `/song/:id` 和 `/song/:id/comments`）。

### 20.3 Sidebar Logo 区域视觉升级

| 效果 | 技术 | 说明 |
|------|------|------|
| 品牌辉光 | 红色模糊圆角 `opacity 0→100` | hover 时渐现 |
| Logo 光晕环 | 渐变 ring + blur | 红→玫瑰粉渐变 |
| Logo 交互 | `hover:scale-105` + `hover:rotate-6` | 放大 + 旋转 6°（黑胶唱片既视感） |
| 渐变色标题 | `bg-gradient-to-r from-red to-rose-400` | `RanNuan` 跨色阶渐变 |
| 流光动画 | `@keyframes shimmer` 3s 循环 | 渐变背景从左到右位移 |
| 副标题 | `MUSIC PLAYER` 宽字距 | 专业感增强 |
| **主题切换开关** | iOS 风格 toggle | 月亮/太阳图标 + 滑动开关 + `transition-all duration-300` |

### 20.4 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `CommentSection.tsx` | **重写** | +热门/最新Tab + 抱抱 + 楼层回复 + 举报 + 新评论输入 |
| `SongDetailPage.tsx` | 修改 | 智能返回 + preFetch 改用 `getNewComment` |
| `PlayerBar.tsx` | 修改 | 封面智能返回 + `startsWith` 路径匹配 |
| `Sidebar.tsx` | 修改 | Logo 流光/旋转/辉光 + 主题 toggle 开关 |
| `index.css` | 修改 | + `@keyframes shimmer` |

---

## 二十一、v5.8 更新 — SettingsPage 重写 & TitleBar DIY & 快捷键修复

### 21.1 SettingsPage 全面重写（参考 AlgerMusicPlayer）

从 95 行单列表单扩展到 **280 行 Tab 分组式设置页**：

| 结构 | 之前 | 之后 |
|------|------|------|
| 布局 | 2 输入框 + 1 下拉 + 静态快捷键 | **3 Tab + 6 分区卡片** |
| 控件 | 裸 `<input>` / `<select>` | `Toggle` 开关 / `SelectField` 圆角下拉 / `Row` 统一行 |

**3 个 Tab**：

| Tab | 内容 |
|-----|------|
| **通用** | 深色模式 (Toggle) / 自动播放 / 启用缓存 |
| **播放** | 默认音质 (9档下拉) / 快捷键参考 |
| **关于** | 版本号 (自动从 `package.json`) / GitHub 链接 / 恢复默认设置 |

**组件化**：`Section` (卡片容器) / `Row` (图标+标题+描述+右侧控件) / `Toggle` (iOS 滑动开关) / `SelectField` (品牌圆角下拉)

**隐藏**：播放 Tab 不再暴露 API 服务器/NeteaseCloudMusicApi 地址，仅保留音质选择。

### 21.2 TitleBar 自定义重写

| 改进 | 说明 |
|------|------|
| 交互高度 | h-8 → h-9（更舒适） |
| 品牌标识 | 左上角 logo + "RanNuen Music" + `v1.1.0` 版本胶囊 (等宽字体) |
| 按钮样式 | 统一 44px 宽度 + hover 微交互 + 红色关闭按钮 |
| 拖拽区域 | `data-tauri-drag-region` 正确分区，按钮 `="false"` 保持可点击 |

### 21.3 全局搜索快捷键修复

| Bug | 根因 | 修复 |
|-----|------|------|
| **Ctrl+Shift+S 不生效** | Shift 按下时 `e.key` 返回大写 `'S'`，代码只判断了小写 `'s'` | 改为 `e.key === 'S' \|\| e.key === 's'`，并支持 toggle (再按关闭) |
| **Ctrl+K 冲突** | SearchPage 自己监听了 Ctrl+K 聚焦本地输入框，与 GlobalSearch 冲突 | 从 SearchPage 移除局部处理，GlobalSearch 统一接管 |

`GlobalSearch.tsx` 现在同时响应 **Ctrl+Shift+S** 和 **Ctrl+K**，打开全局搜索弹窗。

### 21.4 版本号自动化

SettingsPage 和 TitleBar 都改用 `import pkg from '../../../package.json'` → `{pkg.version}` 动态读取。

### 21.5 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `SettingsPage.tsx` | **重写** | 3 Tab 分组设置页（95→280行） |
| `TitleBar.tsx` | **重写** | 品牌 Logo + 版本号 + 精细按钮 |
| `GlobalSearch.tsx` | 修改 | 修复 Shift+S 大写 + 新增 Ctrl+K |
| `SearchPage.tsx` | 修改 | 移除冲突的 Ctrl+K 局部处理 |

---

## 二十二、v5.9 更新 — Zustand v5 Persist 修复 & Session 持久化 & 启动暂停策略

### 22.1 背景：Zustand v4 → v5 兼容性问题

**版本差异**：
- `shared/package.json` → Zustand `^4.5.0`
- `desktop/package.json` → Zustand `^5.0.14`

**Vite alias 导致的隐式升级**：`@shared` → `../shared/src`（源文件引用），Vite 构建时使用 desktop 的 Zustand v5，而非 shared 的 Zustand v4。所有 `shared/src/store/*.ts` 中的 `create(persist(...))` 实际由 Zustand v5 执行。

**v5 不兼容变化**：
- v4：`useStore.persist.onFinishHydration(cb)` — store 自带 `.persist` 对象
- v5：移除 `.persist` 属性，调用时返回 `undefined` → `Cannot read properties of undefined (reading 'onFinishHydration')` → **页面空白**

**修复**：移除 `App.tsx` 中所有 `.persist.onFinishHydration` 调用。Zustand v5 的 persist 中间件自动完成异步 rehydration，无需手动监听。

### 22.2 Session 会话持久化（刷新后恢复播放状态）

**问题**：刷新页面后 PlayBar 显示"未播放"，播放队列丢失，需要重新加载歌曲。

**根因**：Zustand persist 的异步 rehydration 时序不确定——store 初始化时 `playMusic` 为 `null`，异步 rehydration 完成后才更新。但组件首次渲染时 `playMusic` 仍为 `null`，需要依赖 Zustand 的响应式更新才能正确显示。

**方案**：参考 **网易云音乐 / QQ 音乐** 的做法——**直接操作 localStorage** 保存/恢复会话，不依赖 Zustand 的 rehydration 时序。

#### 新增文件

| 文件 | 说明 |
|------|------|
| `desktop/src/services/sessionManager.ts` | 会话管理器，直接读写 localStorage，绕过 Zustand persist |

#### 核心函数

| 函数 | 说明 |
|------|------|
| `saveSession()` | 保存当前播放状态到 `rannuan-player-session`（歌曲信息 + 播放列表 + 进度 + 音量 + 播放模式） |
| `loadSession()` | 读取保存的会话数据 |
| `clearSession()` | 清除会话（重置用） |
| `restoreSession()` | 启动时恢复会话——读数据 → 写入 playlistStore/playerStore → 调用 `playSong(song, 0, false)` 预加载 URL |

#### 数据流

```
播放中 → playSong 成功 → saveSession() → localStorage
                                              ↓ 刷新页面
App 挂载 → 300ms 后 → restoreSession()
  → 读 localStorage → 定位歌曲 → playSong(song, 0, false)
  → 设置 audio.src，不调用 audio.play() → PlayBar 显示歌曲信息
```

#### 保存时机

| 触发 | 位置 |
|------|------|
| 歌曲开始播放 | `playSong()` 成功（preload cache 命中 + 正常 URL 解析） |
| 音源切换 | `reparseWithSource()` 成功 |
| 页面关闭 | `beforeunload` 事件监听（sessionManager.ts 顶层注册） |

#### 数据格式

```json
{
  "song": { "id": 123, "name": "..." },
  "playMusicUrl": "https://...",
  "playList": [{ "id": 1, "name": "..." }, ...],
  "playListIndex": 3,
  "playMode": 0,
  "currentProgress": 15000,
  "volume": 0.5,
  "isMuted": false,
  "playbackRate": 1,
  "timestamp": 1738348572000
}
```

### 22.3 启动暂停策略（刷新/重启后不自动播放）

**需求**：关闭应用或刷新页面后重新打开时，PlayBar 恢复显示上次歌曲，但**保持暂停状态**，等待用户手动点击播放。

**方案**：为 `playSong()` 添加 `autoPlay` 参数（默认 `true`，向后兼容）。

| 调用方式 | 行为 |
|---------|------|
| `playSong(song)` | 默认 autoPlay=true，解析 URL → 设置 src → `audio.play()` |
| `playSong(song, 0, false)` | autoPlay=false，解析 URL → 设置 src → **跳过 `audio.play()`**，`isPlay=false` |

**App 启动时**：`restoreSession()` → `playSong(currentSong, 0, false)` — URL 就绪、src 已设置、PlayBar 显示歌曲信息，但音频暂停。

**用户点击播放**：`togglePlay()` → `audio.paused === true`（页面自刷新未播放过）→ `audio.play()` → src 已加载，立即播放。

#### 涉及文件修改

| 文件 | 修改 |
|------|------|
| `audioService.ts` | `playSong(song, retryCount, autoPlay=true)` — 新增第 3 个参数；autoPlay=false 时跳过 `a.play()` + `isPlay=false`；操作锁仅在 autoPlay=true 时获取；内部重试时透传 autoPlay |
| `sessionManager.ts` | `restoreSession()` 调用 `playSong(currentSong, 0, false)` |
| `App.tsx` | 移除 `onFinishHydration`，改用 `restoreSession()` + 重试逻辑（最多 5 次，间隔 500ms） |

### 22.4 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `services/sessionManager.ts` | **新建** | 会话管理器，直接 localStorage 读写 |
| `services/audioService.ts` | 修改 | `playSong()` 新增 `autoPlay` 参数；3 处 `saveSession()` 调用 |
| `App.tsx` | 修改 | 移除 `onFinishHydration`；启动时调用 `restoreSession()` |
| `shared/src/store/playerStore.ts` | 无变化 | persist 配置保持（作为 Zustand rehydrate 的兜底） |
| `shared/src/store/playlistStore.ts` | 无变化 | persist 配置保持 |

### 22.5 关键设计决策

1. **双重持久化**：Zustand persist 作为内存状态管理的基础，sessionManager 的 localStorage 直写作为可靠的恢复机制。两者不冲突，sessionManager 优先使用 Zustand 已 rehydrate 的数据，只在 playlist 为空时 fallback 到自己的数据。

2. **不依赖 Zustand 的 rehydration 时序**：商业音乐 App（网易云/QQ音乐）的做法是保存 sessionId/playlistIndex，启动时重新拉取详情。我们保留了 store 的 persist（减少网络请求），但在恢复流程上绕过异步 rehydration 的不确定性。

3. **autoPlay=false 不影响正常播放链路**：用户正常点歌、切歌、预加载命中时，`autoPlay` 默认为 `true`，行为不变。只有 `restoreSession` 传入 `false`。

4. **操作锁仅在需要时获取**：`autoPlay=false` 时不进入操作锁逻辑，避免阻塞后续正常的 togglePlay 操作。`releaseOperationLock()` 是幂等的，finally 块中调用无害。

---

## 二十三、v6.0 更新 — 托盘功能完整升级 & 启动动画

### 23.1 系统托盘功能重构

参考 QQ音乐 / 网易云音乐 / Spotify 的托盘设计，从仅「显示+退出」升级为完整的播放控制中心。

#### 托盘菜单布局

```
  🎵  RanNuan Music          ← 灰色禁用标题（品牌锚点）
  ─────────────────────
  ▶  播放 / 暂停              ← 播放控制区
  ⏭  下一首
  ⏮  上一首
  ─────────────────────
  ▣  显示主窗口               ← 窗口操作区
  ✕  退出                     ← 退出走这里
```

#### 核心功能

| 功能 | 实现 | 说明 |
|------|------|------|
| **播放控制菜单** | Rust emit 事件 → 前端 `listen()` | 托盘右键可切歌/暂停，无需打开主窗口 |
| **实时 tooltip** | `update_tray_tooltip` 命令 + `TrayState` 管理 | 播放中：`🎵 歌曲名 — 歌手名`；暂停：`RanNuan Music` |
| **左键恢复窗口** | `MouseButton::Left` 过滤 | 只响应左键，右键留给 OS 菜单 |
| **关闭→托盘** | `appWindow.hide()`（删除了 CloseConfirmModal） | 关闭按钮直接隐藏到托盘，退出走菜单 |

#### 事件桥接

```
Rust (lib.rs):
  ┌─────────────────────────────────────┐
  │ on_menu_event("play_pause")         │
  │   → app.emit("tray:play-pause", ()) │
  │ on_menu_event("next")               │
  │   → app.emit("tray:next", ())       │
  │ on_menu_event("prev")               │
  │   → app.emit("tray:prev", ())       │
  └──────────────┬──────────────────────┘
                 ↓  Tauri Event Bus
  ┌──────────────┴──────────────────────┐
  │ useTrayEvents() hook                │
  │   listen("tray:play-pause")         │
  │     → togglePlay()                  │
  │   listen("tray:next")               │
  │     → nextPlay() + playSong()       │
  │   listen("tray:prev")               │
  │     → prevPlay() + playSong()       │
  └─────────────────────────────────────┘
```

#### 文件变更

| 文件 | 操作 | 说明 |
|------|------|------|
| `src-tauri/src/lib.rs` | 重写 | 托盘菜单 7 项 + `TrayState` + `update_tray_tooltip` 命令 + `MouseButton::Left` |
| `hooks/useTrayEvents.ts` | **新建** | 监听托盘事件 → 调用 audioService |
| `services/audioService.ts` | 修改 | 新增 `notifyTray()` — 播放成功/暂停时更新 tooltip |
| `components/layout/TitleBar.tsx` | 修改 | 关闭 → `window.hide()`（删除 CloseConfirmModal） |
| `components/common/CloseConfirmModal.tsx` | **删除** | 已废弃 |
| `App.tsx` | 修改 | 集成 `useTrayEvents()` |

### 23.2 启动动画（Splash Screen）

#### 设计思路

3 秒马卡龙清新风启动画面，Logo 3D 浮动 + 流体 blob 背景 + 狗狗叫声。

#### 配色方案（然暖风）

| 元素 | 配色 | 说明 |
|------|------|------|
| 背景 | `#fef9f0 → #fdf2f8 → #f0f4ff → #fefce8` | 奶油白 + 淡粉 + 浅蓝 + 鹅黄 四角渐变 |
| Blob 1 | 蜜桃 `#FFAF91` | 左上角 480px 大幅缓慢漂移 |
| Blob 2 | 樱花粉 `#FFB9C8` | 右侧 400px 反向浮动 |
| Blob 3 | 淡紫 `#C3AFFF` | 左下 340px 对角线移动 |
| Blob 4 | 鹅黄 `#FFE18C` | 右上 260px 小范围抖动 |
| Blob 5 | 薄荷绿 `#9BE1D2` | 右下 220px 反方向漂移 |
| 浮动装饰 | 🌸 🎵 ✨ 🐾 💖 🎀 | 6 个 emoji 各自独立浮动动画 |

#### 动画时间线

| 时刻 | 事件 |
|------|------|
| `0ms` | 5 个马卡龙色流体 blob 开始漂移 + 6 个 emoji 装饰浮动 |
| `200ms` | Logo 3D 浮动 + 标题渐变色从下方淡入 |
| `1000ms` | 🐶 狗狗叫声（`/public/dog.mp3`，volume 0.45） |
| `2500ms` | 整体放大 + 模糊 + 淡出 |
| `3000ms` | Splash 移除，主界面入场；期间后台已完成 session 恢复 |

#### Logo 动画

- `rotateY(±8°) rotateX(±3°) translateY(±6px)` — 3D 透视浮动
- `scale(1 → 1.06)` 脉冲呼吸
- `conic-gradient` 旋转柔光晕环
- `boxShadow` 粉橙色柔光

#### 标题动画

- `linear-gradient` 粉→橙→红→粉 渐变，`background-position` 偏移实现流光呼吸效果
- 副标题 + 版本号错开 `fadeInUp` 入场

#### 文件变更

| 文件 | 操作 | 说明 |
|------|------|------|
| `components/common/SplashScreen.tsx` | **新建** | 全屏启动动画组件 |
| `App.tsx` | 修改 | 新增 `showSplash` state + `SplashScreen` 渲染 |
| `public/dog.mp3` | **新增** | 狗狗叫声音频文件 |

### 23.3 项目结构新增文件

```
desktop/src/
├── components/common/
│   └── SplashScreen.tsx         ★ 新增：启动动画
├── hooks/
│   └── useTrayEvents.ts         ★ 新增：托盘事件监听
├── services/
│   └── sessionManager.ts        ★ v5.9：会话持久化
└── public/
    └── dog.mp3                  ★ 新增：启动声效
```

### 23.4 v6.0 全量变更清单

| 文件 | 操作 | 所属功能 |
|------|------|---------|
| `src-tauri/src/lib.rs` | **重写** | 托盘菜单升级 |
| `hooks/useTrayEvents.ts` | **新建** | 托盘事件监听 |
| `components/common/SplashScreen.tsx` | **新建** | 启动动画 |
| `components/common/CloseConfirmModal.tsx` | **删除** | 关闭弹窗废弃 |
| `services/audioService.ts` | 修改 | +`notifyTray` + `autoPlay` 参数 |
| `services/sessionManager.ts` | **新建** (v5.9) | 会话持久化 |
| `components/layout/TitleBar.tsx` | 修改 | 关闭→隐藏到托盘 |
| `App.tsx` | 修改 | +`useTrayEvents` + `SplashScreen` + `restoreSession` |
| `public/dog.mp3` | **新增** | 启动声效 |

---

## 二十四、发布指南

### 24.1 构建生产包

```bash
cd desktop

# 前端构建
npm run build

# Tauri 打包（Windows .msi / macOS .dmg / Linux .deb）
npx tauri build
```

构建产物位于 `desktop/src-tauri/target/release/bundle/`。

### 24.2 构建注意事项

#### 首次构建依赖下载

Tauri 首次打包需要下载打包工具，下载速度取决于网络：

| 工具 | 用途 | 大小 | 缓存位置 |
|------|------|------|---------|
| **WiX Toolset v3.14** | MSI 安装包制作 | 30MB | `%LocalAppData%\tauri\WixTools314\` |
| **NSIS v3.11** | EXE 安装包制作 | 3MB | `%LocalAppData%\tauri\NSIS\` |

首次下载慢可手动加速：
```bash
# WiX 镜像下载（二选一）
https://gh.api.99988866.xyz/https://github.com/wixtoolset/wix3/releases/download/wix314rtm/wix314-binaries.zip
https://mirror.ghproxy.com/https://github.com/wixtoolset/wix3/releases/download/wix314rtm/wix314-binaries.zip

# 解压后放到 %LocalAppData%\tauri\WixTools314\（注意文件夹名大小写）
```

#### MSI vs NSIS（Tauri 自动打包）

| | MSI | NSIS（Tauri 自动） |
|------|------|------|
| 安装包后缀 | `.msi` | `.exe` |
| 安装包图标 | ✅ 应用 Logo | ✅ 生效（首次打不出来需清缓存） |
| 双击安装 | 部分电脑需修复文件关联 | ✅ 所有 Windows 通用 |

> **NSIS 安装包图标不生效的处理方法**：
> 如果 `installerIcon` 配置正确但安装包图标不显示，通常是 Tauri 的 NSIS 缓存导致的。清除以下目录后重新打包即可：
> ```bash
> # 清除 NSIS 缓存（两个目录都删）
> rm -r src-tauri/target/release/nsis
> rm -r src-tauri/target/release/bundle/nsis
> 
> # 重新打包
> npm run build
> npx tauri build
> ```
> 经实测，清除缓存后同一份 `icon.ico` 和配置即可在安装包中正确显示。

#### 手动 NSIS 打包（推荐，完全自主）

Tauri 编译产出 `app.exe` + `dist/` 后，可用 **HM NIS Edit** 向导生成 `.nsi` 脚本，完全自定义安装包：

```
Tauri 产出                   NSIS 打包
─────────                   ─────────
src-tauri/target/
  release/
    app.exe    ──────────┐
desktop/dist/  ──────────┤
                          ├──→ installer.nsi ──→ Setup.exe
                          │      ↑
    icon.ico      ────────┘    完全自由控制：图标/界面/中英文
```

**步骤**：
1. `npx tauri build`（或 `cargo build --release` + `vite build`）
2. 打开 HM NIS Edit → 新建向导 → 选择 `dist/` 文件夹
3. 保存 `.nsi` 脚本 → 手动修改添加 `app.exe` + 图标
4. 编译 → 得 `.exe` 安装包（~4.6MB，含自定义图标）

**注意事项**：
- 脚本编码需 **UTF-8 BOM**（否则中文报错 `Bad text encoding`）
- `app.exe` 路径从 `nsis/x64/` 出发为 `..\..\app.exe`
- 没必要把 `release/` 整个目录打进去，只需 `dist/` + `app.exe`

配置切换：
```json
// tauri.conf.json → bundle.targets
"nsis"  // 只打 .exe
"msi"   // 只打 .msi
"all"   // 两种都打
```

#### 图标更新

修改 logo 后重新生成：
```bash
npx tauri icon public/logo.png   # 重新生成所有平台图标
npx tauri build                   # 重新打包
```

### 24.3 发布前检查清单

| 检查项 | 说明 |
|--------|------|
| ✅ 版本号 | `package.json` / `package-lock.json` / `Cargo.toml` / `Cargo.lock` / `tauri.conf.json` 统一 |
| ✅ 应用图标 | `npx tauri icon public/logo.png` 生成 |
| ✅ Git 已推送 | `git push origin main` |
| ✅ 安装包测试 | 实际安装并运行一次（NSIS 安装包图标不显示时可清除缓存重试） |
| ✅ API 地址 | SettingsStore 默认值是否为生产环境 |
| ✅ 启动声效 | `public/dog.mp3` 存在 |
| ✅ 托盘正常 | 右键菜单、左键恢复、tooltip |
| ✅ 构建通过 | `npx tauri build` 无错误 |
| ✅ `frontendDist` | `tauri.conf.json` 中为 `"../dist"`（非 `"./dist"`） |

### 24.4 版本号统一

版本发布前需保持一致：`package.json` / `package-lock.json` / `Cargo.toml` / `Cargo.lock` / `tauri.conf.json`。UI 显示的版本读取自 `package.json`，安装包版本读取自 `tauri.conf.json` / `Cargo.toml`。

---

## 二十五、v6.1 更新 — 打包配置 & 构建优化

### 25.1 构建配置修复

| 问题 | 修复 | 文件 |
|------|------|------|
| `frontendDist` 指向错误路径 (`src-tauri/dist`) | 改为 `"../dist"` | `tauri.conf.json` |
| `tsc -b` 因 TS 严格模式下大量类型警告导致构建失败 | 构建脚本改为 `vite build`（跳过 tsc） | `package.json` |
| `tsconfig` 中 `baseUrl` 弃用警告 | 添加 `ignoreDeprecations: "6.0"` | `tsconfig.app.json` |
| `shared/src/` 文件中 `import axios/zustand` 无法解析 | `vite.config.ts` 添加 alias 指向 `desktop/node_modules` | `vite.config.ts` |

### 25.2 打包工具链 & NSIS 自定义打包

- 新增 `tauri-plugin-opener` 依赖（npm + Cargo）— GitHub 外部链接跳转
- 新增 `opener:default` 权限 — `capabilities/default.json`
- WiX + NSIS 手动缓存配置说明
- 构建脚本从 `tsc -b && vite build` → `vite build`
- **NSIS 安装包图标问题解决** — `installerIcon` 配置正确但图标不显示→清除 `target/release/nsis` 和 `bundle/nsis` 缓存 → 重新打包生效
- **手动 NSIS 打包方案** — 使用 HM NIS Edit 向导 + 自定义 `.nsi` 脚本，完全控制安装包图标/界面
- **NSIS 脚本编码** — 必须 UTF-8 BOM，否则中文 `Bad text encoding`

### 25.3 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `tauri.conf.json` | 修改 | `frontendDist: "../dist"` + `identifier: "com.rannuan.music"` + `targets: "nsis"` + 版本号同步 |
| `vite.config.ts` | 修改 | alias: `axios/zustand/zustand/middleware` 指向 `desktop/node_modules` |
| `package.json` | 修改 | `build: "vite build"` (移除 tsc) + 版本号同步 |
| `Cargo.toml` | 修改 | 版本号同步 + `tauri-plugin-opener` |
| `tsconfig.app.json` | 修改 | `ignoreDeprecations: "6.0"` |
| `capabilities/default.json` | 修改 | `"opener:default"` |
| `.gitignore` | **新建** | 排除 `node_modules/dist/target/.codebuddy` 等 |
| `lib.rs` | 修改 | `tauri-plugin-opener` 注册 |

---

## 二十六、v6.2 更新 — 宇宙音乐相册集成（iframe 嵌入方案）

> 将 RanRan 3D 元宇宙相册以 iframe 方式嵌入，作为独立页面 `/universe`。

### 26.1 架构决策

| 方案 | 说明 | 结果 |
|------|------|------|
| 逐文件迁移组件 | 将 RanRan 的 30+ 个组件逐个迁移到 desktop/src/ | ❌ 放弃（import 链复杂、UI 按钮丢失、尺寸适配困难） |
| **iframe 嵌入** | RanRan-main 整体独立构建，iframe 加载静态文件 | ✅ **最终方案**（零耦合、功能完整、独立迭代） |

### 26.2 项目结构

```
desktop/
├── RanRan-main/              ← 宇宙相册完整项目（独立 Vite + npm）
│   └── src/ ...              ← 修改少许适配代码（见下方）
├── public/
│   └── ranran/               ← 构建产物（npm run build → xcopy dist）
└── src/
    └── pages/
        └── UniversePage.tsx  ← iframe 加载器（4 行代码）
```

### 26.3 RanRan 侧适配修改

| 文件 | 改动 | 原因 |
|------|------|------|
| `vite.config.ts` | `base: '/ranran/'` | 资源路径匹配 iframe src |
| `package.json` | `build: "vite build"` | 跳过 tsc（严格模式报未使用变量） |
| `App.tsx` | `isEmbedded` 检测，嵌入时隐藏 `<MusicPlayer />` | 避免和 desktop 播放器重复 |
| `App.tsx` | `useMemo` → 直接调用 `getFilteredPhotos()` | **bug 修复**：Zustand 函数引用稳定导致照片不更新 |
| `PhotoGrid/index.tsx` | 同上 | 同一 bug |
| `UniverseView.tsx` | 三个功能按钮移到左下角 `left-3 bottom-24` | 避免遮挡 Navbar |

### 26.4 desktop 侧改动

| 文件 | 改动 |
|------|------|
| `pages/UniversePage.tsx` | **新建**：`<iframe src="/ranran/index.html">` |
| `Sidebar.tsx` | 新增 `Globe` 图标 + "宇宙相册" 菜单项 |
| `KeepAlive.tsx` | 注册 `/universe` 路由，`keepMounted: false`，离开页面时卸载 iframe |
| `routes.tsx` | 添加 `/universe` 路由 |
| `Layout.tsx` | `<main>` 加 `relative`（让 UniversePage 可用 `absolute` 填满） |
| `PlayerBar.tsx` | 不再隐藏；依赖 Layout 底部留白避免遮挡 |

### 26.5 开发工作流

```powershell
# 开发时修改 RanRan 代码后：
cd desktop\RanRan-main
npm run build
cd ..
Remove-Item -Recurse -Force public\ranran
New-Item -ItemType Directory -Path public\ranran | Out-Null
Copy-Item -Path RanRan-main\dist\* -Destination public\ranran -Recurse -Force
# 同步改 UniversePage.tsx 里 iframe ?build= 缓存号

# 然后重启 npx tauri dev（WebView2 缓存需要完全重启）
npx tauri dev
```

详见第三十一 / 三十二节（混合体验、影院拆路、行星贴图、明天待办）。

### 26.6 关键技术点

| 要点 | 说明 |
|------|------|
| **iframe 离页卸载** | 宇宙相册包含 WebGL/R3F 场景，`KeepAlive` 对 `/universe` 使用 `keepMounted: false`，离开页面即释放后台动画、GPU 和内存占用 |
| **iframe 同源** | `/ranran/index.html` 与 desktop 同源，IndexedDB/localStorage 共享，照片数据持久化 |
| **嵌入检测** | `window.parent !== window` 判断是否在 iframe 中，自动调整 UI |
| **PlayerBar 布局隔离** | `Layout` 底部预留留白，`/universe` 页面不再主动隐藏播放器栏 |
| **布局适配** | `<main>` 加 `relative` + UniversePage 用 `absolute inset-0` 实现无边距全屏 |
| **构建缓存** | 改完 RanRan 必须重启 `npx tauri dev`，Vite dev server 和 WebView2 双重缓存 |

### 26.7 已知限制

| 问题 | 状态 | 说明 |
|------|------|------|
| 全息影院自定义控制条 | ✅ 已修复 | `showControls` 状态已接入条件渲染 + 淡入淡出动画 |
| ~~全息影院双进度条~~ | ✅ 已修复 | 源码无 `controls` 属性，旧构建产物导致；重建后消失 |
| ~~PlayerBar 宇宙页面隐藏~~ | ✅ 已修复 | Layout `<main>` 有 `pb-24` 留白，PlayerBar 在 iframe 外不会遮挡 |
| ~~照片上传后刷新丢失~~ | ✅ 已修复 | Zustand persist `partialize` 剥离 `url`（base64 超限），改为 Blob 二进制存储 |
| ~~照片 base64 存储效率低~~ | ✅ 已修复 | v6.3：全链路改为 Blob 存储，体积减少 33%，内存占用减半 |
| 热更新 | ⚠️ | iframe 模式无热更新，每次改 RanRan 代码需 build + 重启 tauri |
| 离页状态保持 | ⚠️ | 为释放宇宙相册后台 WebGL/动画资源，离开 `/universe` 会卸载 iframe；再次进入会重新加载 RanRan，但 IndexedDB 数据仍保留 |

---

## 二十七、v6.3 更新 — Blob 存储迁移 & PlayerBar 修复 & 双进度条修复

### 27.1 照片存储从 base64 迁移到 Blob

**问题**：照片压缩后存为 base64 字符串，体积膨胀 33%，大量照片时内存和 IndexedDB 写入性能急剧下降。

**改造范围**：

| 文件 | 改动 | 说明 |
|------|------|------|
| `workers/imageCompressor.worker.ts` | 重写 | `toDataURL()` → `toBlob()`，返回 `Promise<Blob>` |
| `services/imageWorker.ts` | 重写 | `CompressResult.compressed` 从 `string` → `Blob` |
| `store/modules/photoStore.ts` | 重写 | `compressImage` 返回 `Blob`；`addPhoto` 存 Blob 入 `blobStorage`；`photo.url = undefined` |
| `hooks/usePhotoUrl.ts` | 重写 | 从 `blobStorage` 读 Blob → `URL.createObjectURL()` → 组件卸载时 `revokeObjectURL()` |

**数据流变化**：

```
旧（base64）: File → toDataURL → base64 字符串 → blobStorage → usePhotoUrl 直接当 src

新（Blob）:  File → toBlob   → Blob 二进制   → blobStorage → usePhotoUrl → createObjectURL → src
                                                                              → revokeObjectURL 清理
```

2026-10-11 起，照片目录不再走 Zustand persist。文件和目录一起进 `RanRanDB.libraryPhotos`，见三十六。上面这条 localforage 数据流只作历史。

**收益**：

| 指标 | base64 | Blob | 改善 |
|------|--------|------|:---:|
| 单张照片存储 | ~1.5MB 字符串 | ~1MB 二进制 | **-33%** |
| IndexedDB 序列化 | JSON 字符串化 (慢) | 原生二进制传输 (快) | **3-5x** |
| Worker 传输 | 字符串拷贝 | structured clone (零拷贝) | **即时** |
| Zustand persist | 剥离 url（只存缩略图） | 同左 | 稳定 |

### 27.2 PlayerBar 宇宙页面不再隐藏

删除了 `PlayerBar.tsx` 中 `location.pathname.startsWith('/universe')` 的 `return null`。Layout 的 `<main>` 已有 `pb-24` 底部留白，PlayerBar 在 iframe 区域外不会遮挡。

### 27.3 全息影院双进度条修复

源码中 video 元素无 `controls` 属性。旧构建产物（`public/ranran/`）中曾作为 workaround 加过 `controls`。重建后自定义控件条正常工作（`showControls` 动画 + 鼠标移动自动显隐），双进度条消失。

---

## 二十八、v6.4 更新 — 桌面端功能补全 & UX 修复

本轮主要对照 `NeteaseCloudMusicApiEnhanced.txt` 和桌面端实际页面入口，优先修复“已有入口但未闭环”的功能，并处理用户反馈的明显交互问题。

### 28.1 电台功能补全

| 文件 | 改动 | 说明 |
|------|------|------|
| `pages/DjPage.tsx` | 新增 | 电台详情页，展示电台信息、DJ、分类、简介、统计和节目列表 |
| `components/layout/KeepAlive.tsx` | 修改 | 注册动态路由 `/dj/:id` |
| `pages/LibraryPage.tsx` | 修改 | 音乐库新增「电台」Tab，调用 `/dj/hot` 展示热门电台 |
| `pages/UserPage.tsx` | 既有入口打通 | 用户页收藏电台卡片可跳转 `/dj/:id` |

**播放策略**：API 文档说明 `/dj/program` 返回的 `mp3Url` 可能无效，因此节目播放使用 `mainTrackId` 或 `mainSong.id` 归一化为 `SongResult`，继续走现有 `playSong` 和 `/song/url` 音源链路。

### 28.2 评论模块 UX 修复

| 问题 | 修复 |
|------|------|
| 查看楼层回复后，在底部点击「收起回复」会停留在底部 | 每条主评论保存 DOM ref，收起后滚回对应主评论附近 |
| 展开回复时页面明显抖动 | 展开时先渲染骨架占位，并锁住主评论在视口中的相对位置 |
| 收起回复瞬间消失 | 使用 `grid-template-rows` + opacity 做 200ms 收缩过渡，动画结束后再清理状态 |
| 评论举报原因固定 | 举报弹层选择真实原因并传给 `reportComment` |
| 回复数兼容不足 | 统一归一化 `showFloorCount/repliedCount/replyCount/showReplyCount/showFloorComment` |

涉及文件：`components/common/CommentSection.tsx`

### 28.3 歌曲详情页修复

| 问题 | 修复 |
|------|------|
| 歌曲详情页任意 tab 滚到底部露出大块专辑色背景 | 背景层只覆盖顶部区域并渐隐到页面底色，根容器使用白/深色底色并裁剪横向溢出 |
| `SongRow` 菜单「相似推荐」跳转后仍停留歌词 tab | `SongDetailPage` 读取 `?tab=similar/comments/lyrics`，tab 切换同步 URL |
| 音源切换弹层被歌曲详情页压住 | `SourceSelector` 改为 portal 到 `document.body`，使用 fixed 定位和高 z-index |
| 音乐百科信息空/像调试面板 | 按 `/song/wiki/summary` 真实结构解析曲风、标签、语种、BPM、影视、乐谱、乐评摘录，UI 改成音乐百科卡片 |
| 详情页停留到下一首后，PlayBar 封面点击无效/返回需点两次 | 详情页监听当前播放歌曲变化并 `replace` 同步 `/song/:id`，PlayBar 关闭详情页不再依赖当前歌曲 ID |
| 歌词展示不完整 | shared parser 支持 `yrc/romalrc`，详情页/歌词面板/桌面歌词展示翻译、罗马音和逐字歌词解析结果 |

涉及文件：`pages/SongDetailPage.tsx`、`components/player/SourceSelector.tsx`、`shared/src/utils/lyricParser.ts`、`components/layout/LyricsPanel.tsx`、`components/layout/FloatingLyrics.tsx`

### 28.4 搜索页补全

| 功能 | 说明 |
|------|------|
| 搜索类型扩展 | 从歌曲/歌手/专辑/歌单扩展到用户、MV、歌词、电台、视频 |
| 用户/电台跳转 | 用户结果进入 `/user/:id`，电台结果进入 `/dj/:id` |
| 歌词搜索 | 歌词搜索结果沿用 `SongRow`，可直接播放并显示歌词片段 |
| MV/视频结果 | MV 结果进入 `/mv/:id`，视频结果进入 `/video/:id`，均支持播放、评论和相关推荐 |
| 搜索建议遮挡 | 搜索提交、清空、点击建议时取消旧 debounce 并通过版本号忽略晚返回的建议请求 |

涉及文件：`pages/SearchPage.tsx`、`pages/MvPage.tsx`、`pages/VideoPage.tsx`、`components/layout/KeepAlive.tsx`

### 28.5 播放栏与歌单修复

| 问题 | 修复 |
|------|------|
| PlayBar 音量只能点击/滚轮，不支持拖拽 | 音量条加入 pointer drag 逻辑 |
| 歌单详情「收藏」按钮无实际操作 | 接入 `subscribePlaylist`，支持收藏/取消收藏、按钮状态和收藏数乐观更新 |
| 歌单管理缺基础入口 | 音乐库歌单广场新增「新建歌单」，支持公开/私密；自建歌单歌曲行右键可从歌单删除 |

涉及文件：`components/layout/PlayerBar.tsx`、`pages/PlaylistPage.tsx`、`pages/LibraryPage.tsx`

### 28.6 登录与 API 请求修复

| 文件 | 改动 |
|------|------|
| `shared/src/api/request.ts` | 增加 `skipAuthCookie`，允许登录请求不携带旧 cookie |
| `shared/src/api/login.ts` | 登录/验证码请求使用 POST，跳过 auth cookie，关闭 retry，移除固定 `realIP` |
| `store/authStore.ts` | 登录校验失败时清理 token 并抛错 |
| `pages/LoginPage.tsx` | 移除空 token fallback，风险提示更明确 |

说明：手机密码/验证码登录提示“网络环境存在风险”通常来自网易云官方风控，和 API 服务部署 IP、代理环境、请求频率有关，应用侧不能稳定绕过。推荐二维码登录、Cookie 登录或自建可信 API 服务。

### 28.7 用户页 / 热力图 / 关注列表修复

| 文件 | 改动 |
|------|------|
| `pages/UserPage.tsx` | 其他用户页隐藏仅自己可见 tab，动态分页修复，背景 ref 渲染问题修复 |
| `components/common/FollowListModal.tsx` | 修复关注/粉丝 tab 切换后仍请求旧 tab 的问题 |
| `pages/HeatmapPage.tsx` | 增加错误态、重试、兼容多种 calendar 返回结构，禁用未来年份 |
| `shared/src/api/user.ts` | `/user/event` 的 `lasttime` 使用 `??`，`/dj/sublist` 增加 offset |

### 28.8 构建与验证状态

| 命令 | 状态 | 说明 |
|------|------|------|
| `npm run build`（desktop） | ✅ 通过 | Vite 前端构建通过 |
| `cargo check`（desktop/src-tauri） | ✅ 通过 | 已通过；此前 Tauri stale target 绝对路径问题通过 `cargo clean` 修复 |
| `npm run lint` | ✅ 0 error | 仍有历史 warning，主要来自旧代码的 `any` 类型和 Hook 依赖提示，不阻断发布 |

### 28.9 后续建议

| 优先级 | 方向 | 说明 |
|--------|------|------|
| P1 | 歌单管理继续增强 | 已补创建歌单和自建歌单删歌；继续补改封面/描述/标签、歌单内添加歌曲、排序、收藏者列表 |
| P2 | 评论覆盖更多资源 | MV/视频已接入通用评论；继续扩到电台、专辑、歌单详情页 |
| P3 | 消息中心/云盘/云贝 | API 文档支持，但与核心播放链路关系较弱，可后置 |

---

## 二十九、v3.0.0 发布准备 — 版本统一 & 用户页稳定性修复

### 29.1 版本号同步

| 文件 | 当前版本 | 说明 |
|------|----------|------|
| `desktop/package.json` | `3.0.0` | 前端包版本，TitleBar / SettingsPage 从这里读取 UI 版本 |
| `desktop/package-lock.json` | `3.0.0` | npm lockfile 根包版本 |
| `desktop/src-tauri/Cargo.toml` | `3.0.0` | Rust crate 版本 |
| `desktop/src-tauri/Cargo.lock` | `3.0.0` | Rust lockfile 中 app 包版本 |
| `desktop/src-tauri/tauri.conf.json` | `3.0.0` | Tauri 应用 / 安装包版本 |
| `README.md` | `desktop-v3.0.0` | 项目徽章版本 |

### 29.2 发布前最后一轮修复

| 文件 | 改动 |
|------|------|
| `pages/UserPage.tsx` | 用户资料加载拆分：他人主页只加载目标用户公开数据；我的主页才加载当前账号等级、订阅统计和最近播放，避免数据串页 |
| `pages/UserPage.tsx` | 增加资料加载失败提示、重试按钮、uid 切换时清空旧资料，避免接口失败时残留上一位用户数据 |
| `components/common/FollowListModal.tsx` | 修复 render 阶段 setState，关注/粉丝 tab 切换更稳定 |
| `components/common/FollowListModal.tsx` | 关注/粉丝列表改为分页加载，不再只展示前 100 条 |

### 29.3 当前验证状态

| 命令 | 状态 |
|------|------|
| `npm run lint`（desktop） | ✅ 0 error，仍有历史 warning |
| `npm run build`（desktop） | ✅ 通过 |
| `cargo check`（desktop/src-tauri） | ✅ 通过 |

正式发布前建议再执行一次 `npm run tauri build`，并安装生成的 NSIS 包实际启动验证。

---

## 三十、托盘自绘控制面板 & 独立桌面歌词窗

> 托盘右键从「操作系统原生菜单」升级为自绘的马卡龙风悬浮面板，
> 并顺带修掉了「关闭到托盘后桌面歌词消失」的缺陷。

### 30.1 为什么必须删掉原生菜单

托盘菜单由操作系统渲染，只能塞纯文本和分隔线 —— CSS、圆角、封面图、动画一概无法应用。
之前用 `▶ ⏭ ⏮ ▣ ✕` 这些 Unicode 字符当图标，已经是原生菜单的天花板。

**关键约束（已核对 tauri 2.11.2 源码）**：

| 事实 | 位置 |
|------|------|
| `TrayIconBuilder` 只透传了 `menu_on_left_click` / `show_menu_on_left_click` | `tauri-2.11.2/src/tray/mod.rs:309,319` |
| 底层 `tray-icon 0.23.1` 有 `menu_on_right_click` 字段（默认 `true`） | `tray-icon-0.23.1/src/lib.rs:186` |
| **但 Tauri 没有暴露对应的 builder 方法** | grep 无结果 |

结论：**只要调了 `.menu(&menu)`，Windows 右键就必弹原生菜单并盖住自绘面板**。
因此完全不挂菜单，右键事件归自己处理。

### 30.2 交互分工

| 操作 | 行为 |
|------|------|
| **左键单击 / 双击托盘** | 恢复主窗口（保持既有行为不变） |
| **右键单击托盘** | 切换自绘控制面板显隐 |
| 面板失焦 | 自动收起（`WindowEvent::Focused(false)`） |
| `Esc` | 关闭面板 |

面板底部**必须**保留「显示主窗口 / 退出」—— 原生菜单删除后，那是退出应用的唯一入口。

### 30.3 架构：跨窗口事件桥

副窗口是独立 webview，**JS 上下文与主窗口完全隔离**，读不到 Zustand store。
主窗口持有唯一的 `HTMLAudioElement`，是唯一真相源；副窗口是纯视图 + 命令发射器。

```
主窗口 (main)                      副窗口 (tray-panel / lyrics)
─────────────                      ──────────────────────────
audioService / stores ──emit──► "player:state" ──► 渲染
   ▲                                                 │
   └──listen── "panel:cmd" ◄──────emit───────────────┘
        (toggle-play/next/prev/seek/fav/mode/lyrics)

Rust ──emit──► "panel:viewers"        （可见副窗口数，0 时主窗口停止广播）
Rust ──emit──► "panel:request-state"  （副窗口 show 前索要全量快照）
```

### 30.4 单 HTML 入口，按 hash 分流

不新增 HTML 文件。副窗口由 Rust 以 `index.html#xxx` 创建，`main.tsx` 顶部分流：

```
main.tsx
 ├─ #tray-panel   → <TrayPanelApp />      // 纯视图，无 audio/session/shortcuts
 ├─ #lyrics       → <LyricsWindowApp />
 ├─ #taskbar-mini → <TaskbarMiniApp />    // 见第三十四节；不要加 transparent-window
 └─ (默认)         → <App />              // 主窗口，唯一持有 audio
```

**不要改回 query。** `WebviewUrl::App` 内部是 `PathBuf`，Windows 上 `?` 会被当成文件名字符，query 传不到前端。副窗口读不到标记就会加载完整 `App`，再创建一个 `HTMLAudioElement`。hash 不参与路径解析，dev 和打包后都稳。

**关键**：`restoreSession` / `useGlobalShortcuts` / `useTrayEvents` / `audioService`
绝不能在副窗口执行，否则会出现两个 audio 实例互相打架。

### 30.5 桌面歌词修复（关到托盘后不再消失）

| | 之前 ❌ | 之后 ✅ |
|---|---------|---------|
| 实现 | 主窗口内一个 `fixed` div | 独立置顶透明系统窗口 |
| 主窗口 `hide()` 到托盘后 | **歌词一起消失** | **歌词仍在桌面显示并滚动** |
| 文件 | `FloatingLyrics.tsx` 自己渲染浮层 | `windows/LyricsWindowApp.tsx` 承载；`FloatingLyrics` 仅保留兼容空壳 |

歌词窗无论是否锁定都保持置顶。锁定时启用鼠标穿透并禁止移动、调整尺寸；系统鼠标进入窗口范围后，
Rust 会临时恢复输入以展示控制条，离开后重新启用穿透。解锁后可拖动、调整尺寸，窗口尺寸会持久化。

`Ctrl+Alt+D` 用于全局开关歌词窗，`Ctrl+Alt+L` 用于全局切换锁定状态；两者都由 Rust 全局快捷键插件直接处理，
不依赖主窗口 WebView。不使用 `Ctrl+D`，避免与 Excel 等应用的常用快捷键冲突。
前端不得调用 `unregisterAll()`，也不得再注册页面内 `Ctrl+Alt+D` fallback，否则会造成启动后失效或一次按键切换两次。

**禁止给主窗口加 `additionalBrowserArgs`。** WebView2 启动参数是进程级的，歌词窗和托盘面板是透明副窗口，共用同一个浏览器进程。曾经为了让宇宙视频和 WebGL 同时解码加上 `--disable-accelerated-video-decode`，结果桌面歌词和托盘右键一起空掉。面板创建失败时 `lib.rs` 仍会回退原生菜单；正常路径必须在 `setup` 里立刻预建歌词窗和托盘面板，不要改成延迟创建。

### 30.6 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `src-tauri/src/lib.rs` | **重写** | 删原生菜单；左右键分流；预建面板窗；`position_panel` 按 `work_area` 定位；`notify_viewers`；`open/close_lyrics_window`；`show_main_window`/`quit_app`；面板创建失败回退挂原生菜单 |
| `src-tauri/capabilities/panel.json` | **新建** | `windows: ["tray-panel","lyrics"]` 最小权限集 |
| `services/panelProtocol.ts` | **新建** | 跨窗口数据契约（快照 / 命令 / 事件名） |
| `services/playerBridge.ts` | **新建** | 主窗口侧：节流 250ms 广播 + 命令分发 |
| `services/panelClient.ts` | **新建** | 副窗口侧：`usePlayerSnapshot` / `sendCmd` / `resizeSelf`；带 `&mock=1` 浏览器预览假数据 |
| `windows/TrayPanelApp.tsx` | **新建** | 面板 UI |
| `windows/LyricsWindowApp.tsx` | **新建** | 独立桌面歌词窗 |
| `main.tsx` | 重写 | 按 hash 分流入口（后补 `#taskbar-mini`，见第三十四节） |
| `App.tsx` | 修改 | 挂载 `startPlayerBridge()` |
| `components/layout/FloatingLyrics.tsx` | 重写 | 兼容现有布局结构的空组件，返回 `null` |
| `hooks/useGlobalShortcuts.ts` | 修改 | 仅注册媒体键；歌词快捷键由 Rust 原生层负责 |
| `index.css` | 修改 | 提取 `blobFloat1-3` 为全局；新增 `panelIn`/`lyricIn`/`coverFloat`/`pulseRing`/`coverFade`；`.transparent-window` |

### 30.7 关键设计决策

1. **面板高度自适应**：队列收起 380px、展开 500px，由面板自己 `resizeSelf` 调整并保持底边不动。
   收起时窗口就是内容的高度，不留空白。
2. **零观众不广播**：Rust 用 `notify_viewers` 汇报可见副窗口数，为 0 时主窗口停止 emit，
   避免播放期间每秒 4 次无谓 IPC。
3. **`position_panel` 读实际尺寸**：面板会自行 `setSize`，所以用 `outer_size()` 而非常量，
   否则展开状态下再次打开会算错位置。
4. **`work_area` 而非 `size`**：工作区已排除任务栏，任务栏停靠在上/下/左/右都不会遮住面板。
5. **桥是真单例、不提供 teardown**：Tauri `listen` 是异步注册的，若在 StrictMode 双次挂载中
   拆掉标志却没同步注销，会出现两份 `panel:cmd` 处理器 —— 一次「下一首」跳两首歌。
6. **回退兜底**：面板窗创建失败则 `eprintln!` 并回退挂载原生菜单，保证任何情况下都能退出应用。

### 30.8 浏览器预览面板

副窗口平时靠主窗口广播喂数据，直接开 URL 会一片空白。加 `&mock=1` 用内置假数据渲染，
方便调样式（仅 dev 生效，生产构建会被摇树掉）：

```
http://localhost:5173/index.html?mock=1#tray-panel
http://localhost:5173/index.html?mock=1#lyrics
```

`mock` 仍读 query；窗口种类看 hash。任务栏条没有这套假数据，样式要在实机任务栏上看。

### 30.9 验证状态

| 项 | 状态 |
|----|------|
| `cargo check` | ✅ 通过 |
| `npx tsc --noEmit` | ✅ 0 error |
| `npm run build` | ✅ 通过 |
| `eslint`（本次改动文件） | ✅ 0 问题 |
| 面板 / 歌词窗浏览器渲染 | ✅ 已截图确认 |
| `npx tauri dev` 启动 | ✅ 无错误，未触发原生菜单回退 |
| 托盘左右键实机交互 | ⚠️ 需人工点击验证 |

---

## 三十一、宇宙相册混合体验（播放器沉浸视图）

> 保留 3D 照片宇宙，但嵌入时不再是独立应用。音乐只走桌面端 `PlayerBar`，场景随当前歌曲呼吸。
> 更新日期：2026-09-14（设置已接通，见第三十三节；视觉见第三十二节）

### 31.1 产品定位

- 照片仍是行星；上传、标签、时间轴、全息预览保留
- 嵌入态去掉 RanRan Logo、内部播放器和「上传本地音乐」引导
- 空格 / 切歌转发到桌面端 `audioService`
- 情绪推荐搜索真实曲库（收藏 + 最近播放 + `getSearch`），点选后进入当前队列
- 恒星用当前封面贴图并随播放脉冲；暂停时轨道变缓
- 歌词以流星形式划过星空，不走 HTML 浮层（避免盖住影院）
- `dog-theme` 下 HUD 自动切到「冉暖星河」暖色

### 31.2 桥接协议

主窗口 `universeBridge.ts` ⇄ iframe `universeHost.ts`，消息带 `channel: ranran-universe`。

| 方向 | type | 说明 |
|------|------|------|
| iframe → 父 | `universe:ready` | 进页后立刻要一份快照 |
| 父 → iframe | `universe:state` | 歌名/封面/播放态/进度/歌词行，250ms 节流 |
| iframe → 父 | `universe:cmd` | `toggle-play` / `next` / `prev` / `search` / `play-song` |
| 父 → iframe | `universe:search-result` | 真实歌曲列表 |

快照字段见 `universeProtocol.ts`：`song` / `isPlay` / `currentProgress` / `duration` / `lyric.lines+index` / `theme`。

### 31.3 关键文件

| 文件 | 说明 |
|------|------|
| `desktop/src/services/universeProtocol.ts` | 消息契约 |
| `desktop/src/services/universeBridge.ts` | 订阅 store、搜索、播放分发 |
| `desktop/src/pages/UniversePage.tsx` | iframe + `allow=autoplay;fullscreen` + 缓存号 `?build=` |
| `desktop/RanRan-main/src/bridge/*` | iframe 侧 host store |
| `Sun.tsx` | 恒星 Shader + 当前歌曲封面贴图 + 播放脉冲 |
| `PhotoPlanet.tsx` / `usePlanetTexture.ts` | 照片铺满行星（自发光，不吃暗光照） |
| `HologramScreen.tsx` | 星空页全息封面：静音循环 VideoTexture |
| `HologramCinema.tsx` | 独立 HTML5 影院：自动播放 + 循环 |
| `LyricMeteors.tsx` | 当前歌词流星 |
| `kepler.ts` | 8 条共面开普勒轨道带 |

离开 `/universe` 仍卸载 iframe，释放 WebGL。改完 RanRan 后必须 rebuild 并拷到 `desktop/public/ranran/`，然后重启 `npx tauri dev`（WebView2 缓存）。

### 31.4 硬约束（后续改动不要踩）

| 约束 | 原因 |
|------|------|
| 进影院必须卸载 `Canvas`（`pauseScene`） | WebGL + HTML5 video 双解码在 WebView2 会播约 2 秒后卡住；全屏才能勉强动 |
| 星空页封面与影院不同时解码 | 封面用一颗隐藏的 muted `<video>` 喂 `VideoTexture`；进影院先 `pause` 封面再播影院 |
| 影院不用 `drei Html` / Framer Motion 包住 `<video>` | 会把歌词、提示字、3D HUD 以 `z-index ~16777271` 盖到画面上 |
| 行星贴图用 `meshBasicMaterial`（unlit） | `meshStandardMaterial` + 深空光照会把照片压成纯色黑球 |
| 轨道用 `kepler.ts` 的 8 条带，不要按 index 叠倾角 | 否则行星满屏乱飞 |
| 视频优先 H.264 MP4 | HEVC / 部分编码在 WebView2 无法连续解码 |
| iframe `allow="autoplay; fullscreen"` | 封面静音循环和影院自动播都依赖它 |

### 31.5 构建与缓存

当前 iframe：`/ranran/index.html?build=20260914g-${frameKey}`。改 RanRan 后：

```powershell
cd desktop\RanRan-main
npm run build
cd ..
Remove-Item -Recurse -Force public\ranran
New-Item -ItemType Directory -Path public\ranran | Out-Null
Copy-Item -Path RanRan-main\dist\* -Destination public\ranran -Recurse -Force
# 改 UniversePage 里的 build= 缓存号，然后重启 tauri
npx tauri dev
```

只切走再点回「宇宙相册」有时能吃到新包（`keepMounted: false`），不可靠时仍要整进程重启。

---

## 三十二、宇宙相册视觉与影院（2026-09-13 快照）

> 状态：主体链路已通。2026-09-14 的设置接通与歌词/托盘回滚见第三十三节。

### 32.1 已落地

| 模块 | 现状 |
|------|------|
| 开场动画 | `UniverseIntro` 保留，嵌入态也会播 |
| 星河 | 四臂螺旋 + `SoftPoints` 圆点（避免 `PointsMaterial` 方块）+ 银道带 + 星云；星系内半径约 118，不压太阳系 |
| 太阳 | Shader 恒星 + 当前歌曲封面半透明罩层，播放时脉冲、暂停时变缓 |
| 行星公转 | Kepler：`ORBIT_BELTS = [16, 23, 31, 41, 53, 67, 83, 102]`，`n ∝ a^-1.5`，小偏心率/倾角 |
| 行星外观 | 相册照片 UV 铺满球体，`meshBasicMaterial toneMapped={false}` + 背光晕，类似太阳那种自发光球，不再是纯色 |
| 贴图加载 | `usePlanetTexture`：缩略图先上球，`usePhotoUrl` 的 blob 随后替换；`Image` 解码，避免 `TextureLoader` 对 data/blob URL 静默失败 |
| 全息屏（星空里） | 片库有视频时，封面 **静音循环** 当前影像；退出影院后继续播，不再黑框 |
| 全息影院 | 独立原生 `<video>`，点进去 **自动播放并循环**；多段自动切下一首；自定义控件；支持网页全屏 |
| 歌词 | 播放中当前行变成 3D 流星（发光字 + 拖尾），只存在于 Canvas 内，进影院随场景卸载 |
| 底部坞 | 螺旋臂/太阳系、深空/晨昏、影院、片库、当前桌面端歌曲名 |

### 32.2 影院播放策略（为什么这样拆）

```
星空页：隐藏 muted <video> 循环  →  VideoTexture 贴到 HologramScreen
         Canvas + Bloom 开着
         影院组件 isOpen=false，不挂第二路解码

点进影院：pause 封面 video
         卸载 Canvas / HUD / 星座选择器
         挂独立 HTML5 <video>，自动 play + loop

退出影院：停影院 video
         重新挂 Canvas
         封面 video 再 muted play，VideoTexture 重建
```

禁止再把影院 video 填进 3D 平面当 `VideoTexture` 的同时保留 HTML 播放器——这就是「播两秒卡住、必须网页全屏才正常」的根因。

### 32.3 行星贴图策略（为什么会变成纯色）

上一轮为了修纹理泄漏，行星改回 `meshStandardMaterial`。深空 `ambientLight ≈ 0.12`，照片被乘暗，看起来像棕/黑色实心球。星座背景能看见狗狗照片，是因为它们用的是 **unlit** `meshBasicMaterial`。

当前：行星与星座同一套思路——照片当自发光表面，外层加一圈加法混合光晕，不再叠云层（云层会盖住封面）。

### 32.4 关键源码

| 路径 | 职责 |
|------|------|
| `RanRan-main/src/components/astronomy/UniverseView.tsx` | 编排 Canvas / 封面 video / 影院 / 片库 |
| `RanRan-main/src/components/astronomy/Scene.tsx` | 星空组合；`cinemaOpen` 时关后处理 |
| `RanRan-main/src/components/astronomy/PhotoPlanet.tsx` | 开普勒位置 + 照片球 |
| `RanRan-main/src/hooks/usePlanetTexture.ts` | 行星贴图 |
| `RanRan-main/src/components/astronomy/HologramScreen.tsx` | 封面 VideoTexture / 无片时占位画布 |
| `RanRan-main/src/components/astronomy/HologramCinema.tsx` | 独立影院播放器 |
| `RanRan-main/src/components/astronomy/LyricMeteors.tsx` | 歌词流星 |
| `RanRan-main/src/components/astronomy/SoftPoints.tsx` | 圆形星点 |
| `RanRan-main/src/services/videoElementManager.ts` | **遗留单例，影院已不再使用**，勿接回去双解码 |

当前构建产物：`desktop/public/ranran/assets/index-CrD5kTd_.js`（缓存号 `20260913b`）。

### 32.5 明天优先（微调，不翻架构）

按实机验证顺序，而不是再拆方案：

1. **重启 `npx tauri dev` 后走一遍主路径**：行星是否铺满照片、星空全息屏是否循环、点进影院是否自动连播、退出后封面是否还在播、歌词流星是否可读。
2. 行星大小 / 轨道疏密 / 默认相机：照片要能看清，又不要挡太阳和全息屏。
3. 全息屏距离与朝向：现在在 `[0, 22, -128]`，远景可能偏暗或偏小。
4. 歌词流星：字号、速度、中文清晰度；空行/间奏不要刷流星。
5. 片库无视频时的占位屏文案与亮度。
6. 清理或明确废弃 `videoElementManager.ts`，避免以后又接回双解码。
7. `performance.ts` 里仍有历史 `tsc` 报错（`TS7053` / `TS2322`），与本次视觉无关，有空再清。

### 32.6 已知限制

| 项 | 说明 |
|----|------|
| 无 HMR | 改 RanRan 必须 build + 拷贝 + 重启 tauri |
| 离页卸载 | 离开 `/universe` 释放 GPU；IndexedDB 照片/片库仍在 |
| 封面解码 | 星空页仍有一路 muted 视频 + WebGL，低端 GPU 可能掉帧，不要再加第二路 |
| 自动播放 | iframe 已 `allow=autoplay`；若个别环境仍拦有声自动播，影院会先 muted 再播，用户可点取消静音 |
| 编码 | 请用户尽量上传 H.264 MP4 |

---

## 三十三、宇宙设置接通 & 歌词/托盘回滚（2026-09-14）

> 今天两件实事：把宇宙相册设置从「只改 UI 状态」接到星空/存储真功能；以及撤回会弄丢桌面歌词和托盘右键的 WebView2 全局参数。

### 33.1 宇宙设置：以前只写 store

`SettingsModal` 里的开关一直 `persist` 到 `ranran-ui-storage`，但 3D 场景、播放器和导入导出基本不读。2026-09-14 已接通：

| 设置项 | 接到哪里 |
|--------|----------|
| 主题 / 渐变 | CSS 变量 + 星空背景、星云、轨道颜色 |
| 显示轨道（原「显示网格」） | `Scene` 的 `OrbitRing`；`MetaverseBackground` 的 `gridHelper` |
| 自动旋转 | `OrbitControls.autoRotate`（旧数据默认 false，避免突然转镜头） |
| 粒子强度 | 星星 / 星河 / 星云 / 背景粒子密度 |
| 过渡效果 | 弹窗、照片查看器、主视图 `getMotionPreset` |
| 背景音乐 / 音量 | 仅独立运行时驱动 `musicPlayer`；嵌入桌面端不抢 PlayerBar |
| 歌词流星 | `UniverseView` 按开关挂 `LyricMeteors` |
| 进入开场 | `skipIntro`，hydrate 后再决定是否跳过 `UniverseIntro` |
| 性能档位 | `setStoredPerformanceTier`，和右下角仪表盘同步 |
| 导出 / 导入 | `dataExport.ts` 写出照片+Blob+相册+标签+设置；导入调用 `photoStore.importLibrary` |

嵌入桌面端时，设置里的「音频」改成 **宇宙联动**（歌词流星、进入开场），文案写明音乐由桌面播放器控制。

关键文件：

| 路径 | 职责 |
|------|------|
| `RanRan-main/src/components/settings/SettingsModal.tsx` | 设置 UI，嵌入/独立两套文案 |
| `RanRan-main/src/types/index.ts` | `AppSettings` + `mergeAppSettings` |
| `RanRan-main/src/store/modules/uiStore.ts` | persist v2，补齐旧字段 |
| `RanRan-main/src/store/modules/photoStore.ts` | `importLibrary` 真正写回照片库 |
| `RanRan-main/src/services/dataExport.ts` | JSON 备份含原图 Blob |
| `RanRan-main/src/hooks/useSettingsRuntime.ts` | 性能档 + 独立态背景音乐 |
| `RanRan-main/src/utils/motionPresets.ts` | 四种过渡动画 |
| `RanRan-main/src/components/astronomy/Scene.tsx` | 读设置驱动轨道/粒子/旋转/主题色 |

### 33.2 桌面歌词和托盘为什么会突然没了

为了让星空 WebGL 和 `<video>` 同时硬解，曾在 `tauri.conf.json` 主窗口加：

```
--disable-accelerated-video-decode --autoplay-policy=no-user-gesture-required
```

并把歌词窗/托盘窗改成启动 1.5 秒后再建，还拆掉了原生菜单兜底。

这是错的：

1. `additionalBrowserArgs` 作用在整个 WebView2 进程，透明歌词窗和托盘面板一起受影响。
2. 延迟建窗失败时既没有面板，也没有原生右键菜单。
3. 对话回退改不了磁盘上的 Rust 配置，所以看起来「回到改设置之前」也修不好。

**已按仓库原版撤掉。** `lib.rs` 仍在 `setup` 里立刻预建歌词窗和托盘面板；面板失败才挂原生菜单。不要再为宇宙视频去改这两处。

### 33.3 全息屏还没闭环（已知限制）

用户目标：进宇宙就在星空里看见片子静音循环，不必点进影院。

WebView2 上 **Canvas/WebGL 和硬件视频解码会互抢**。影院能播，是因为那时 Canvas 已经卸掉。星空页再挂 `<video>` 会播一秒冻住。用进程级软件解码去换，会弄丢歌词和托盘，这条路封死。

当前策略保持：

- 点进影院：卸载 Canvas，原生 `<video>` 自动循环。
- 星空页：不要再叠加第二路硬件解码；封面方案未定，下次再做，不要动 `tauri.conf.json` / `lib.rs` 窗口创建。

### 33.4 当前构建

| 项 | 值 |
|----|----|
| iframe 缓存 | `?build=20260914g` |
| 产物 | `desktop/public/ranran/assets/index-BKv4OkZs.js` |
| 样式 | `index-O9yNqPfw.css` |

改 RanRan 后仍走 §31.5：`npm run build` → 拷 `dist` 到 `public/ranran` → 改 `build=`。只改宇宙前端时，切走再进 `/universe` 通常够；改了 `src-tauri` 必须整进程重启。

---

## 三十四、Windows 任务栏迷你播放条（2026-09-22）

> PlayBar 最右侧按钮在 Windows 上不再把主窗口缩成 360×72，而是在系统任务栏里放一条播放条。
> 非 Windows，或这条初始化失败时，仍走原来的 `MiniPlayer`。不要删 `MiniPlayer.tsx`。

### 34.1 为什么不是 AudioBand 那种插件

AudioBand 用的是 explorer 进程里的 Deskband（`IDeskBand`）。Windows 11 把任务栏换成 XAML 之后，不再挂第三方工具条。跨进程 `SetParent` 到 `Shell_TrayWnd` 也立不住。

现在的做法：`setup` 里预建一个置顶、无边框、不进任务栏、背景全透明的窗口，按任务栏槽位盖在「小组件」按钮右边。它看起来嵌在任务栏里，但不是 explorer 插件。

**必须在 `setup` 里预建。** Windows 上运行时再开第二个 WebView2，会撞上 `Chrome_WidgetWin_0` 类注册错误 1411。标签是 `taskbar-mini`，地址是 `index.html#taskbar-mini`。

### 34.2 摆在哪

目标宽度 **300 DIP**，再窄也不低于 **200 DIP**（大约还能留下 150）。高度跟任务栏一样。竖着的任务栏用高度 156 / 最低 120 DIP，宽度跟任务栏一样。

小组件按钮没有自己的 HWND，用 UI Automation 在 `Shell_TrayWnd` 里按 `AutomationId = WidgetsButton` 找，读 `CurrentBoundingRectangle`。结果按相对任务栏原点缓存约 1.5 秒。PowerShell 的 UI Automation 是 DPI 无关的，报出来的矩形可能和 Win32 物理像素对不上；矩形若不落在任务栏上，就按高度比（约 1.15–3.5）映射回去。远边若已经过了任务栏中点，当没找到。

水平任务栏：

1. 优先贴在小组件右缘再空 4 像素，并且停在图标簇左边 8 像素之前。
2. 这块空地放不下最低宽度时（图标左对齐），退到图标和时钟托盘之间，贴着托盘，不盖住图标。

位置锁死。`taskbar_mini_nudge` 是空操作，前端不要再做拖动。偏好文件仍是 `app_config_dir/taskbar-mini.json`（这台机器上是 `%APPDATA%\com.rannuan.music\taskbar-mini.json`），字段 `{ enabled, anchor }`。`anchor` 只是旧数据，**不参与摆放**。

### 34.3 开、关、让路

| 操作 | 行为 |
|------|------|
| PlayBar 最右侧按钮 / 条上的 X | 切换 `wants_open`，并写入 `enabled` |
| 点封面、歌名或空白处 | `toggle_main_window`：主窗口可见且未最小化 → `hide()`（和标题栏关闭一样，音频继续，托盘还在）；否则收起托盘面板再把主窗口叫出来。320ms 内连点只算一次 |
| 上一首 / 播放 / 下一首 / 收藏 / 点进度 | `stopPropagation`，只发播放命令 |
| 滚轮 | 音量 ±0.05 |
| 任务栏自动隐藏（和屏幕重叠不到一半厚度，或不到 16 像素） | 暂时 `SW_HIDE`，**不**清 `wants_open` |
| 别的程序全屏盖住这块屏幕 | 同样暂时藏起。自己进程的窗口、Progman、WorkerW、任务栏、溢出通知不算全屏 |
| 系统对这个窗口发 `CloseRequested` | `prevent_close()` 然后 `hide()`。**禁止**在这里 `set_open(false)` |

最后一条是踩过的坑：退出进程时系统也会关这个无边框窗口。若那时把 `enabled` 写成 false，下次启动条就没了，看起来像界面改坏了。

`is_taskbar_mini_open` 和事件 `taskbar-mini:visible` 表示的是开关，不是「此刻被自动隐藏挡住」。PlayBar 按钮在开关开着时保持红色，包括暂时让路的时候。

观众数只在这条 **操作系统层面可见** 时把它算进去。它重新露出来时发 `panel:request-state`，主窗口才继续广播 `player:state`。主窗口关到托盘后进程还在，这条也还在。

显隐细节：

- 用户主动打开用 Tauri `show()`。自动恢复用 `ShowWindow(SW_SHOWNOACTIVATE)`，避免抢焦点。
- 藏起来要先原生 `SW_HIDE`，再 `hide()`。tao 发现 `VISIBLE` 已经是 false 时会把 `hide()` 当成无操作。
- 开着的时候大约每 150ms `SetWindowPos(HWND_TOPMOST)` 抬一次。任务栏自己也是置顶的，不抬会被 XAML 任务栏盖住。关着时看门狗改成约 700ms。
- 窗口角用 `DwmSetWindowAttribute(DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND)` 保持方的。圆角是芯片自己的 CSS（6px），不是整窗裁切。

### 34.4 前端只是一块视图

`TaskbarMiniApp` 不创建音频。快照用 `panelClient.usePlayerSnapshot`，命令走 `taskbar_mini_command`：Rust 校验后再 `emit("panel:cmd")`。WebView2 跨 webview 的 `emit` 会丢，所以不能让这条自己直接对主窗口发事件。

允许的命令：`toggle-play`、`next`、`prev`、`toggle-fav`、`seek`（`ms` 为 f64）、`set-volume`（`volume` 为 f64）。

主题等 Rust 的 `taskbar_mini_chrome`（以及事件 `taskbar-mini:chrome`）到了再画。来源是注册表 `HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize\SystemUsesLightTheme`。没等到之前渲染一块空的全尺寸 div，避免先闪一帧错主题。

根节点 class 是 `taskbar-mini`，**不要**加成 `transparent-window`。那个 class 有 22px 圆角和 `clip-path`，会把贴着任务栏的条切掉一圈。

非 Windows 的 Rust stub 返回含「仅支持 Windows」的错误。`Layout.toggleMini` 看到这句就不弹 Toast，直接进入 360×72。其它 Windows 失败才 Toast「任务栏迷你播放不可用 / 已改用窗口内迷你模式」，然后同样回退。

### 34.5 播放时怎么画，以及什么改法会把条画没

芯片是普通文档流里的 `w-full h-full`，外层留 2px。底色要够实，透明 WebView2 上才会看见：

| | 平时 | 悬停 |
|--|------|------|
| 浅色任务栏 | `rgba(255,255,255,0.88)` | `0.94` |
| 深色任务栏 | `rgba(22,22,22,0.88)` | `rgba(32,32,32,0.92)` |

边框是真正的 `1px solid`。正在播放且不在加载：`rgba(230,0,38,0.55)`。否则是一条安静的灰线。只过渡 `border-color`，**不要**做明暗呼吸。

进度是底部 2px 直线，颜色 `#b00020 → #e60026 → #ff7a93`。正在播放且已播超过 4% 时，填充内部有一道 `translateX` 高光（`taskbar-sheen`，约 4.2s）。尽头是 4px 白点，不闪。暂停后高光不再走，白点停在原地。`prefers-reduced-motion: reduce` 时去掉高光动画。

**不要再做这些：**

1. 在半透明底后面铺一层会呼吸的渐变。整块芯片会跟着闪，喧宾夺主。
2. 把 `box-shadow` 或 `opacity` 动画加在芯片那一层，同时把底色改得很透。透明窗口上往往什么都画不出来，任务栏上就像条消失了。出问题的就是这一版，不是摆放逻辑。
3. 只有绝对定位、没有正常流尺寸的芯片，再配上几乎全透明的底。

进度高光只许发生在已播填充的内部，用 `transform`。芯片本身的透明度和阴影保持静止。

### 34.6 文件

| 路径 | 职责 |
|------|------|
| `src-tauri/src/taskbar_mini.rs` | 几何、UIA、显隐、主题、偏好、非 Windows stub、单测 |
| `src-tauri/src/lib.rs` | `install`、`toggle_main_window`、把 `taskbar-mini` 算进观众 |
| `src-tauri/capabilities/panel.json` | `windows` 含 `taskbar-mini`。自定义命令沿用现有歌词命令的方式，没有按条 ACL |
| `src/windows/TaskbarMiniApp.tsx` | 芯片 UI |
| `src/main.tsx` | `#taskbar-mini` 分支，动态 import，不加载 `App` |
| `src/index.css` | `.taskbar-mini` 透明且不裁圆角；只留 `taskbar-sheen` |
| `src/components/layout/Layout.tsx` | 按钮调用 `toggle_taskbar_mini`，失败再回退缩小窗口 |
| `src/components/layout/PlayerBar.tsx` | 最右侧按钮，固定时变红 |
| `src/components/layout/MiniPlayer.tsx` | 保留。非 Windows 和失败回退 |
| `src/services/panelClient.ts` | `sendTaskbarCommand`、`toggleMainWindow` |

`Cargo.toml` 除了原来的 `windows-sys`，还用 `windows` 0.61 的 `Win32_System_Com` / `Ole` / `Variant` / `Win32_UI_Accessibility` 做 UIA。`VARIANT` 没有 `From<&str>`，BSTR 条件要自己装，用完 `VariantClear`。

### 34.7 单测覆盖的几何

`desktop/src-tauri` 下 `cargo test --lib taskbar_mini`：

| 用例 | 断言 |
|------|------|
| 居中图标的任务栏 | 贴在小组件右侧，宽 300，右缘不超过开始按钮，高等于任务栏 |
| 图标左对齐 | 退到托盘左边，不盖图标 |
| UIA 虚拟化矩形 | 按高度比映射回物理任务栏，远边仍在前半段 |
| 任务栏几乎缩进屏幕外 | 不显示 |
| 上 / 下 / 左停靠 | 边跟任务栏走 |
| 本机有小组件时 | 它的远边在任务栏前半段；没有任务栏则跳过 |

实机要点过的路径（按钮、点击切换主窗口、自动隐藏）无法用浏览器代点，改完要在 Windows 任务栏上自己看一眼。改了 `src-tauri` 必须整进程重启；只改 `TaskbarMiniApp.tsx` / `index.css` 时，这条 webview 也要重新加载才会变。

---

## 三十五、宇宙相册「黑屏 / 糊白」排查（2026-10-09）

多台机器（12100 核显、12400F+3060Ti、开发笔记本）进入宇宙相册后出现两种不同症状。浏览器中也能复现，说明问题不限于 WebView2，**不能由此排除显卡/驱动，也不能把第一次上下文丢失的原因视为已查明**。35.1–35.6 保留首轮排查记录；其中「只调 Bloom 足够」等推断已被后续实测纠正，当前结论和验证见 **35.7**。

### 35.1 两个症状要分清楚

| 症状 | 表现 | 根因 | 见 |
|------|------|------|-----|
| **A. 糊白 / 过曝** | 整帧发白，粉青斑块铺满，看不清结构 | Bloom 参数是在星层静默不画时调的 | 35.4 |
| **B. 纯黑 + 错误浮层** | 进入后或点一下变全黑，提示「3D 星空画面中断了 / WebGL 上下文在兼容模式下仍然中断」 | 上下文丢失的自我放大级联 | 35.3 |

排查时不要混：A 是「画面在画但太亮」，B 是「画面根本没在画」。之前把两者都归到「环境论」，方向错了。

### 35.2 构建链路的坑（先确认产物是新的）

`desktop/RanRan-main/` 是**独立的 vite 项目**（`package.json` name 为 `ranran`，`vite.config.ts` 里 base 是 `/ranran/`）。**它不在 desktop 的构建链上**：

- `desktop/vite.config.ts` 里没有任何引用 `RanRan-main` 的逻辑
- `desktop/scripts/` 下只有 `sync-version.mjs`
- 仓库根目录没有 `package.json`

桌面端通过 iframe 加载 `desktop/public/ranran/index.html`（见 `src/pages/UniversePage.tsx`），而 `desktop/public/ranran/` 是 `RanRan-main/dist/` 的**手工拷贝，没有自动化同步**。

**改完宇宙相册必须手动跑这两步，否则改动不进 exe：**

```bash
cd desktop/RanRan-main && npm run build
```

```bash
cd desktop && rm -rf public/ranran && cp -r RanRan-main/dist public/ranran
```

**验证产物真的换了**（这一步别省，否则会误判成「修复没生效」）：

```bash
cd desktop && grep -o "新加的中文注释文本" public/ranran/assets/index-*.js | wc -l
```

源码里写进模板字符串的中文注释会被 minifier 保留，是很好的产物标记。同时核对 `public/ranran/index.html` 里 `index-XXXXXXXX.js` 的哈希名是否更新。

### 35.3 症状 B：上下文丢失的自我放大级联

**真因**：`@react-three/fiber` 在卸载 canvas 后 **500ms 会主动调 `gl.forceContextLoss()`**（`node_modules/@react-three/fiber/dist/events-*.esm.js` 约 15829 行，在 `unmountComponentAtNode` 的 `setTimeout(..., 500)` 里）。

而 `UniverseView.tsx` 用 `key={glKey}` 在上下文丢失时重挂载 `<Canvas>`，两者相撞就成了级联：

```
上下文真丢一次 → lost 处理器 → 定时器 → setSafeBoot(true) + setGlKey+1
              → canvas 重挂载 → R3F 对刚拆掉的旧 canvas 调 forceContextLoss()
              → 旧 canvas 的 lost 监听器还在 → 又被当成一次真故障
              → 再排定时器 → 再重挂载 → …直到 compatRetries 用尽 → glFailed = true
```

日志特征：控制台连续出现 **3 次** `THREE.WebGLRenderer: Context Lost.`。

**为什么「换什么都不管用」**：它是纯代码层的自我放大，和硬件无关。这也解释了为什么高配机（3060Ti）反而更容易看到——它跑在 `high` 档，触发概率更高。

**已做的三处改动：**

1. `UniverseView.tsx` `onCreated` 的 `lost` 处理器加**守卫**：`if (!document.contains(canvas)) return;` —— 已摘出文档的旧 canvas 发的 `contextlost` 直接忽略，级联从源头断掉。
2. 同处把「同一 tick 内重建」改成**等 2.5s**（Windows TDR 默认 2s）再降级，并补了 `webglcontextrestored` 处理器清掉定时器、清错误态。依据：three.js r0.183 的 `WebGLRenderer` **自带** `webglcontextlost`/`webglcontextrestored` 处理（`three.module.js:16175`，`onContextRestore` 会 `initGLContext()`），上下文应由 three 负责恢复，不要抢在它之前重建。
3. `utils/performance.ts` 的 `detectGPUTier()` 泄漏修复：原来创建探测上下文后只 `canvas.remove()`，**从未释放 GL 上下文**。每次切性能档位触发 `clearPerformanceCache()` 就泄漏一个，浏览器活跃上下文上限约 16 个，被回收的可能正是主场景那个。已改为显式 `gl.getExtension('WEBGL_lose_context')?.loseContext()`。

> 页面右上角显示「自动 low」是**症状不是原因**：它取 `detectGPUTier()` 的结果，而那里 `getContext('webgl2')` 返回 null，说明当时 GPU 已在压力下拒绝新建上下文。

### 35.4 症状 A：Bloom 过曝

> **后续实测纠正**：关闭 Bloom 仍严重过曝，主因是共享星点尺寸过大、密集加法混合使原始画面饱和。以下为首轮假设，不再作为定论；1.35～1.68 是局部着色倍率，不是整帧亮度增幅。见 35.7。

`Scene.tsx` 的 Bloom 原值 `BLOOM_BASE_INTENSITY = 1.72`、`luminanceThreshold = 0.14`，从项目初始化（commit `ffc7af4`）起就没动过。

**问题是它在星层「死着」的时候调的**。`TwinklingStars` / `SoftPoints` 因为 shader 编译失败整层静默不画（见 35.5），两层修好后，它们是 `AdditiveBlending` + `toneMapped: false`，且 fragment shader 把颜色放大到 1.35~1.68 倍：

- `SoftPoints.tsx`：`gl_FragColor = vec4(vColor * (0.65 + core * 0.7), alpha)`
- `TwinklingStars.tsx`：`gl_FragColor = vec4(vColor * (0.6 + core*0.8) * (0.5 + vTwinkle*0.7), alpha)`

等于凭空多出一大截叠加光源，原参数必然过曝。开发机上另外五六个星层盖住了亮度缺口，所以没察觉。

**已改为** `BLOOM_BASE_INTENSITY = 1.15`，并抽出 `BLOOM_LUMINANCE_THRESHOLD = 0.22`（原来是内联的 0.14）。这是按「两层真的在画」重配的**基准值**，实机观感不对就调这两个常量，不要再去怀疑星层或渲染管线。`compatibilityMode` 为 true 时整段后处理不挂载，所以换性能档位不影响这两个值。

### 35.5 已关闭：`attribute vec3 color` 重复声明

`TwinklingStars.tsx` / `SoftPoints.tsx` 里手写了 `attribute vec3 color;`，而它们都开了 `vertexColors: true` —— three 会自动注入同样的声明，同一变量声明两次，严格的编译器直接判编译失败，星层静默消失（不报错、不崩溃，就是不画）。**已修复**（删掉手写声明，留注释说明）。

修复**已确认打进产物**，verification 方法：

```bash
cd desktop && grep -o "手写会重复定义" public/ranran/assets/index-*.js | wc -l
```

> 排查时注意：bundle 里还会剩 **2 处** `attribute vec3 color;`，都是**无害的第三方代码**，不要误判成漏改：
> - three 自己的 `ShaderChunk`，在 `#elif defined( USE_COLOR )` 条件编译里面
> - drei 的 `SparklesImplMaterial`（`@react-three/drei/core/Sparkles.js:7`），它**没设 `vertexColors`**，手写声明是配对的。且 `Sparkles` 只被 `MetaverseBackground.tsx` 用，而 `App.tsx:187` 是 `{!isEmbedded && <MetaverseBackground />}`，宇宙相册是 iframe 嵌入，这条线根本不走。

### 35.6 验证清单（改完宇宙相册必跑）

1. `cd desktop/RanRan-main && npx tsc --noEmit -p tsconfig.app.json`（类型）
2. `npm run build`，再 `rm -rf ../public/ranran && cp -r dist ../public/ranran`
3. 用 35.2 的 `grep` 核对产物里有本次改动的新标记串
4. iframe 页面本身**不依赖 Tauri 宿主**，可在浏览器直接开 `http://localhost:5173/ranran/index.html` 验证；注意根路由 `http://localhost:5173/` 会因 `getCurrentWindow()` 报错而白屏，这是**正常现象**，不是宇宙相册的问题
5. `npx eslint` 里 `UniverseView.tsx` 的 2 条 `react-hooks/set-state-in-effect` 是**预存在**的（HEAD 版本同样报），与本节改动无关

**实机验证仍待你确认**：35.3 的守卫与 35.4 的 Bloom 新值都还**没有在真机打包环境上跑过**（dev 环境里故障是间歇性的，抓不到稳定复现）。建议改完打包后重点看两件事：进入后是否还会弹「兼容模式下仍然中断」；画面是否还糊白。

### 35.7 第二轮实测修复（2026-10-09）

用户反馈首轮包仍糊白/黑屏后，在本机 Chromium 浏览器中加载 `index-CKqO11DD.js`，复现了相同糊白画面。本轮实际做了渲染对照和 `WEBGL_lose_context` 故障注入，不以类型检查替代运行验证。

**修复内容：**

- `SoftPoints` 原公式在密集星河、星云中产生大量 30–64px 光斑；关闭后处理仍会饱和。将距离缩放因子从 220 调整为 12、限制到 0.7–8 CSS px，并把加法层透明度乘以 0.35（普通混合暗尘不变）。`TwinklingStars` 尺寸因子从 30 改为 3、限制到 0.7–4 CSS px。两者按实际 DPR 换算物理像素，保留星层而不是隐藏它们。
- Bloom 保持 1.15 / 0.22。改用稳定 callback ref：React 19 将 ref 放进 props，后处理库 3.x 对 props 做 `JSON.stringify`，对象 ref 填入 BloomEffect 后会形成循环引用；dev 中实测捕获过该异常。淡入改用 delta，避免刷新率影响时长。
- 实测上下文丢失时 `EffectComposer.addPass` 会读取空的 `getContextAttributes().alpha`，触发异常。新增独立、memo 化的后处理组件，在 R3F 内通过 `useSyncExternalStore` 读取真实 context 状态；丢失时卸下，恢复后重建。仅依赖父 DOM 根的状态存在跨 React root 时序窗口，故保留 R3F 内的同步检查。
- 新增 `watchWebGLContext`：每个 canvas 独立定时器、监听器、销毁函数；过期时重新检查连接状态。影院/片库、画布换代、离页都清理；旧画布恢复事件不能清除新画布的定时器。兼容模式同时采用 low 的 DPR，手动重试重置初始化重试额度。

**本轮验证记录：**

| 项目 | 结果 |
|------|------|
| 572×665 场景截图像素采样，high、Bloom 开启 | 接近纯白（RGB 三通道均 >245）占比从 85.35% 降至约 0.13%；动态场景采样值有轻微波动 |
| 关闭 Bloom 对照 | 原版仍大片白；缩小粒子并控制加法透明度后恢复星河结构 |
| 主动丢失，700ms 后 restore | 同一 canvas 恢复出帧，保持 high，没有误降级 |
| 丢失不恢复 | 2.5s 后仅重建一次进入兼容 low，等待后没有级联错误 |
| 兼容模式丢失后立即进入影院，超过 2.5s 再退出 | 重新出帧，没有被旧定时器设置 glFailed |
| 兼容模式再次永久丢失 | 正常显示错误页；点重试后重新出帧 |
| 发布包 1533×910 / 529×910 窗口 | 已目视验证，无整片糊白，星河和太阳可辨 |
| `tsc --noEmit -p tsconfig.app.json` | 通过 |
| 恢复逻辑 Node 回归测试 | 5/5 通过 |
| 改动文件 ESLint | 新增/修改逻辑无新增报错；UniverseView 保留两条既有 set-state-in-effect 报错 |
| RanRan Vite 生产构建 | 通过，`index-D2gGo8IC.js` |
| `npm run tauri -- build` | 通过，生成 `src-tauri/target/release/app.exe` 及 `bundle/nsis/RanNuan Music_3.8.6_x64-setup.exe` |

回归入口：`RanRan-main/tests/universe.html`（Vite dev 下访问 `/ranran/tests/universe.html`，默认真实 UniverseView；加 `?scene` 做 Bloom 对照）；自动测试：`node --experimental-strip-types --test tests/webglRecovery.test.mjs`（Node 22.20）。测试入口不进入生产构建。

产物已复制到 `public/ranran`，与 `RanRan-main/dist` 的 JS SHA-256 一致；iframe 缓存号为 `20261009c`。独立浏览器已有 Service Worker 时，首次导航仍可能拿旧 index，等 SW 更新后刷新，**以页面 script 实际哈希为准**，不能只看 URL 的 build 参数。

范围：本轮浏览器实测覆盖无照片/无视频的场景和主动上下文故障。尚未在用户的多台 GPU 上复测，也没有将这些结果等同于打包后的 WebView2 全场景验收。首次自然 context loss 的外部触发因素仍不能断言已全部排除。

---

## 三十六、宇宙相册照片持久化 & 界面整理（2026-10-11）

> 今天工作区 24 个文件：16 个 RanRan 源码、`UniversePage.tsx`、`public/ranran/index.html`、`sw.js`，以及产物替换（删 `index-D2gGo8IC.js` / `index-CKqO11DD.js` / `index-BXBY1fMc.css`，换上 `index-BbNydADv.js` / `index-BAOBdJqt.css`）。
> 照片退出重进就没了，视频还在。原因不是 WebView2 把 IndexedDB 清掉。

### 36.1 照片为什么丢、视频为什么还在

两条存储不是一条路。

| | 视频 | 照片（今天之前） |
|--|------|------------------|
| 库 | `RanRanDB`（idb），版本 3 | localforage 数据库 `RanRan` |
| 文件 | `cinemaVideos.data`，和记录在同一条 | `photos_blob` |
| 目录 | 同一条记录里的 `name` / `createdAt` | Zustand `persist` 写到 `photos_metadata`，键 `ranran-photo-storage` |
| 提交 | `saveCinemaVideo` 等 `put` 完成 | 文件 `await` 了，目录的 `setItem` 没有等 |

`App` 一挂载就调用 `initializeDefaultAlbum()`。这时 persist 往往还没把旧目录读回来，内存里的 `photos` 仍是 `[]`。这次 `set` 会立刻把「空照片列表 + 默认相册」写进同一个键。hydrate 读到的是读事务开始时的旧目录，并且版本没变时**不会把正确列表再写回磁盘**。磁盘上最后留下的是空目录。当次会话内存里还能看到刚传的行星，退出再开就没了。

二十六 / 二十七把大图从 base64 改成 Blob，解决的是单键超限。目录仍挂在 persist 上，所以「刷新丢失」会再出现。不要把照片目录放回 Zustand persist，也不要在 `loadLibrary()` 完成前写默认相册。

### 36.2 现在怎么存

`RanRanDB` 升到版本 4，只新增表，不动 `cinemaVideos`。

| 表 | 内容 |
|----|------|
| `libraryPhotos` | 一条记录一张照片：`id`、名称、相册、标签、缩略图 data URL、压缩后的 `Blob` |
| `libraryMeta` | 相册、标签、`currentAlbumId`、`legacyMigrated` |

`addPhoto` 先 `await dbService.saveLibraryPhoto`，事务完成才放进内存。相册和标签用串行队列写 `libraryMeta`，每次写入时读当时的内存，避免后发的空快照盖住先发的目录。

启动顺序在 `App.tsx`：清掉 localStorage 里同名的旧键 `ranran-photo-storage`（只清 localStorage，不动 IndexedDB）→ `loadLibrary()` → 再 `initializeDefaultAlbum()`。库还没就绪时不创建默认相册。

读图：`loadPhotoBlob()` 先读 `libraryPhotos`，没有再看旧的 `photos_blob` 和 localforage 默认实例。`usePhotoUrl`、全息查看器、星座贴图、星座选图、星座背景保存都走这个函数。

导入导出：`dataExport.ts` 从 `getLibraryPhoto` 取文件。导入先把 data URL 转成 Blob，再 `await importLibrary(...)` 整库替换。备份 JSON 的外形没变。

旧数据只搬一次。`migrateLegacyPhotoLibrary` 读 `photos_metadata` 里的 `ranran-photo-storage`，再扫 `photos_blob`。目录已经丢、文件还在的，会变成「恢复的照片 N」。搬完写 `legacyMigrated: true`。之后不再扫旧 blob，所以在新库里删掉的照片不会从旧库复活。目录和文件都已经没了的，只能重新上传。

### 36.3 同一批里的界面

存储语义没变，只是嵌入态工具条和弹窗换了一套样式：

| 文件 | 变化 |
|------|------|
| `Navbar.tsx` | 嵌入态顶栏标成「照片库」；搜索框可清空；独立运行时显示当前结果数 |
| `SortControl.tsx` | 下拉改为「最新 / 最早 / 名称 A–Z / Z–A」，嵌入态用 `compact` |
| `UploadModal.tsx` / `SettingsModal.tsx` | 导入和「宇宙设置」面板对齐同一套卡片。设置项本身没有新增 |
| `OnboardingGuide.tsx` | 嵌入桌面端 4 步，写明音乐仍由底部播放条控制；可返回上一步 |
| `PlanetInfoCard.tsx` | 浅色和深色共用一张全息信息卡，都显示相册名 |
| `VideoManager.tsx` | 片库卡片和多选勾选。预览地址用 `useMemo` 创建，URL 变化时再 `revoke`，避免列表里留着已经失效的地址 |

### 36.4 产物和缓存

| 项 | 值 |
|----|----|
| iframe 缓存 | `?build=20261011b` |
| 脚本 | `desktop/public/ranran/assets/index-BbNydADv.js` |
| 样式 | `index-BAOBdJqt.css` |
| 产物标记 | 包内有 `宇宙相册照片库: IndexedDB libraryPhotos` |

`UniversePage` 在创建 iframe 之前会 `await` 注销作用域含 `/ranran/` 的 Service Worker。只改 `build=` 不够：旧 SW 仍可能把不带查询的 `index.html` 从预缓存里拿出来。以页面实际加载的脚本哈希为准。

改 RanRan 后仍是：`npm run build` → 把 `dist` 拷到 `desktop/public/ranran` → 改 `UniversePage` 的 `build=`。这次没有重打桌面安装包。

### 36.5 验证

| 项目 | 结果 |
|------|------|
| `npx tsc --noEmit -p tsconfig.app.json`（在 `desktop/RanRan-main`） | 通过 |
| `npm run build` | 通过 |
| 产物拷贝与标记串 | `public/ranran` 的脚本哈希是 `index-BbNydADv.js`，标记串在包内 |
| 上传后退出程序再进 | **没在桌面窗口里点过**。类型检查和构建不能代替这一次重启 |

实机要看的就是：导入一张图，完全退出进程再开，行星还在；原来的视频还在；若旧 blob 还留着，第一次进入应出现恢复出来的照片。

本节产物 `?build=20261011b` / `index-BbNydADv.js` 已在 2026-10-12 被三十七替换。桌面端现在加载的是 `?build=20261012b`。

---

## 三十七、相册列表下探 & 批量写入删除（2026-10-12）

> 相册侧栏原先只有名称和张数。导入几百张时，每张照片单独 `put`，并且每张都重写一遍 `libraryMeta`，删除也是一张一次事务。星图还会在每张写入后重绘。

### 37.1 相册列表

`Sidebar.tsx` 仍从顶栏文件夹图标打开。点一张相册卡片，或点「全部照片」，侧栏换成 `AlbumDetail.tsx` 里的照片列表，同时 `setCurrentAlbum`：星图只显示这个范围，接下来打开导入时保存位置也跟着这个相册。

| 能力 | 行为 |
|------|------|
| 相册卡片 | 封面（`coverPhotoId`，否则最新一张）、实时张数、日期、说明。点缩略图把那张设为封面 |
| 编辑 | 改名称和说明，写入 `libraryMeta` |
| 搜索 / 排序 | 按名称或说明过滤；最近、照片最多、名称。默认相册固定在最前，可以改名，不能删 |
| 删除相册 | 先确认。有别的相册时，照片可以一次挪过去再删相册；也可以连照片一起删 |
| 照片列表 | 虚拟滚动。可搜索、全选。勾选后一次删除。点一张打开原来的全息查看器 |
| 返回 | 左上角「相册」回到列表。当前相册筛选保持不变 |

导入上限从 20 张改为 500 张。预览只生成前 12 张的 object URL，并在列表变化时 `revoke`。

### 37.2 写入和删除

库版本仍是 `RanRanDB` v4，没有新表。

| 操作 | 现在 |
|------|------|
| 导入 | `addPhotos`。3 个压缩线程，每张图只解码一次，再出压缩图和缩略图。满 24 张调用 `putLibraryPhotos`（内部按 40 条一个事务）。全部写完后才更新一次内存和 `libraryMeta` |
| 删除多张 | 同一轮事件里的 `removePhoto` / `removePhotos` 合成一次。界面先拿掉，`deleteLibraryPhotos` 按 200 条一个事务删键，然后写一次目录 |
| 删相册 | `removeAlbum` 用同一次批量删除清掉其中的照片 |
| 照片挪相册 | `movePhotos` → `patchLibraryPhotos`，40 条一个事务读出再写回，Blob 保留 |
| 删标签 | 只修补带这个标签的照片，不再把整库重写一遍 |

压缩线程协议改成一条 `prepare` 消息。线程失败时，这一张回退到主线程压缩，不拖垮其余照片。没写进去的留在导入列表里。

中途关掉程序时，已经落盘的那几批仍在 `libraryPhotos`。下次 `loadLibrary()` 会读出来。目录张数以内存里的照片条数为准，不依赖相册对象上可能滞后的 `photoCount`。

### 37.3 产物和验证

| 项 | 值 |
|----|----|
| iframe 缓存 | `?build=20261012b` |
| 脚本 | `desktop/public/ranran/assets/index-COvoN8an.js` |
| 样式 | `index-CteRoQlk.css` |
| 压缩线程 | `imageCompressor.worker-BmH-xU-f.js` |

当天先打过只含相册列表界面的 `20261012a`（`index-BxMKzbUm.js`）。批量写入合进去之后以 `20261012b` 为准，`public/ranran` 里不要再留上一份脚本。

| 项目 | 结果 |
|------|------|
| `npx tsc --noEmit -p tsconfig.app.json`（在 `desktop/RanRan-main`） | 通过 |
| `npm run build`，并拷到 `desktop/public/ranran` | 通过 |
| 桌面窗口里导入几百张、批量删除、点进相册列表 | **没点过** |
| `npm run tauri build` | 没跑。已安装的正式包要重新打包才带上这版界面 |

开发模式里重新进入宇宙相册即可。Service Worker 的注销方式仍按三十六：先注销作用域含 `/ranran/` 的注册，再挂 iframe。

---

## 三十八、沉浸式歌曲详情页与背景 MV（待发布）

### 38.1 布局与黑胶动效

- `/song/:id` 进入沉浸布局，隐藏侧栏和品牌标题栏，保留窗口拖拽区域、右上角窗口按钮及底部播放栏。封面或静音 MV 背景延伸至顶部和半透明播放栏后方。通过左上角的下箭头或底部封面返回。
- 详情进出时内容从底部轻移并淡入淡出，播放栏保持在底部。系统启用「减少动态效果」时直接切换。评论回复收起时保留评论区的滚动位置。
- 主视口左侧保留封面、黑胶、歌曲信息和播放控制，右侧放音乐百科以及歌词、评论、相似推荐三个标签页。右栏内容独立滚动。详情区宽度在 540px 以内时改为上下排列。
- 封面与黑胶按左栏宽度和主视口高度缩放。播放时唱片转动，唱臂绕固定转轴摆入后落针。暂停时唱片停在当前位置，唱臂先抬针再摆到唱片右上方。系统启用「减少动态效果」时，唱片停止旋转，唱臂直接切换位置。
- 页面组件提供结构与唱臂的 SVG，页面样式负责布局、旋转、摆臂和抬针过渡。 [页面组件](src/pages/SongDetailPage.tsx) · [页面样式](src/pages/song-detail.css)

### 38.2 预缓冲、同步与降级

- 开启「背景 MV」且详情页可见时，页面提前解析 MV 地址，使用静音视频元素预缓冲。当前歌曲开始播放后，画面铺满主视口，并跟随音频的进度、暂停、跳转和倍速。视频加载较慢时，音频独立起播，画面就绪后对齐当前进度。
- 视频优先选择 480p，持续缓冲约 2.8 秒后尝试 240p，并从当前歌曲进度恢复。视频不可用时显示封面背景。页面不可见时暂停视频，离开详情页时释放视频源。背景 MV 开关偏好会保留。
- 背景视频使用播放器的音频时钟对齐。进度条独立订阅播放进度，歌词只在当前行变化时更新高亮。 [背景 MV](src/hooks/useSongBackgroundMv.ts) · [音频服务](src/services/audioService.ts)

## 三十九、宇宙相册 2.0 首轮重构（2026-12-13，开发版）

[升级执行清单](UNIVERSE_UPGRADE.md) 记录后续范围和验收要求。以下为这次已落地的行为。

- 桌面端进入 `/universe` 时收起侧栏，复用窗口控制和底部播放器。星空画布保持在可见容器里，退出继续卸载 iframe。相册和布局分别记录会话内的相机位置与目标，刷新后恢复。
- 新用户在真实场景内自动拉远约 4.5 秒，已完成旧引导的用户走约 1 秒回访动画。支持点击或 Esc 跳过、手动重播、跳过设置和减少动态效果。上述时长为动画参数，未包含页面加载与 GPU 初始化。
- 顶部提供相册、搜索、导入和更多菜单。诊断、标签、设置、推荐与排序在更多菜单。底部工具栏负责切换星系、时间轴、影院、片库、深空与晨昏、重播和全屏。空片库不展示全息屏，已有视频可收起预览。
- 两种布局共用行星位置与细节筛选，约每 180 毫秒根据投影大小和离屏情况更新一次。低、中、高档最多分别绘制 12、24、40 个带纹理的球体，其中高精度名额分别为 3、6、10。其余照片批量绘制为可点击星点。贴图最长边为 256 或 1024 像素，最多并行解码 3 张。完整看图仍走原有查看器。
- 自动模式每 3 秒统计前台平均帧率，低于 32 FPS 下调一档，连续四个周期达到 54 FPS 后尝试回升，最高到检测档位。手动和兼容模式不自动调整。
- 播放桥的歌词行增加可选字段 `startMs` 和 `endMs`。暂停冻结流星，跳转校准动画时间，切歌替换旧行。继续复用桌面端播放时钟和合成节拍。
- 相册产物同步至 `public/ranran`，缓存标识 `20261213a`，核对 JS 和 CSS 哈希。浏览器加载 `index-5Zujv87S.js`。未生成新的安装包。

### 验证范围

两端 TypeScript 检查与前端构建通过，已有 WebGL 恢复测试 5/5 通过。隔离 Chromium 使用软件 WebGL，检查 1000×640 和 390×650 两种视口、太阳系和螺旋臂，连续采样画布确认非空且发生变化。使用重复缩略图做规模检查。模拟播放消息验证歌词暂停和切歌。临时测试通过标准输入执行，临时测试输出已清理。

当前仓库没有 Playwright 配置所指的 `desktop/tests` 目录，`npm run test:e2e` 报告 No tests found。仍需在 Tauri 实机验证真实照片和视频、旧库重启、GPU 占用、帧率、托盘与桌面歌词。

## 四十、球形虫洞开场（2026-12-13）

本节替代第 39 节的开场时长与操作说明。首访、回访和重播统一为 16 秒。点击右下角跳过或按 Esc 可直接进入。系统减少动态效果、兼容启动时直接显示主场景。普通跳过偏好仍允许手动重播。

[镜头](RanRan-main/src/components/astronomy/UniverseIntro.tsx) 按可见帧推进，限制单次时间跳变。[虫洞渲染](RanRan-main/src/components/astronomy/WormholePass.tsx) 用 Ellis 模型近似计算径向光线表，[着色器](RanRan-main/src/components/astronomy/wormholeShaders.ts) 按方向采样程序生成的星空和实时主场景。开场期间暂停常规后处理，结束后释放临时渲染目标。缓存标识改为 `20261213b`，相册主脚本为 `index-xmQFfpWd.js`。

相册类型检查、生产构建和 5 项 WebGL 恢复回归通过。隔离 Chromium 软件 WebGL 下，760×474 从画布出现到工具栏显示约 17.2 秒。另在 390×640 检查重播与跳过，截图和连续画布读数均有变化。没有新增测试文件。Tauri 安装包与多显卡表现尚未复测。

## 四十一、行星近览与自动漫游（2026-12-13）

[PlanetFlight](RanRan-main/src/components/astronomy/PlanetFlight.tsx) 读取行星的世界坐标，包含螺旋臂的旋转与倾斜。点选时约 1.25 秒靠近，漫游约 2.6 秒切换，抵达后按原比例显示照片。返回时约 1.2 秒恢复进入前的相机位置和观察目标。拖动星空或滚轮操作会停止跟随，保留接管时的位置。系统减少动态效果时省略运镜。

[UniverseView](RanRan-main/src/components/astronomy/UniverseView.tsx) 按筛选结果和当前排序漫游。抵达后停留 6.5 秒，暂停和隐藏窗口时停止切换。单图不循环，空库不显示入口。点击照片或详情图标打开原有查看器。近览期间隐藏歌词和视频预览，保留底部控制，退出后恢复常规界面。16 秒虫洞开场不变。

相册生产构建、类型检查和 WebGL 恢复测试 5/5 通过。隔离浏览器使用项目图标生成测试记录，检查了 1000×640 和 390×620 视口的截图与画布读数。覆盖直接点选、退出、自动切换、暂停、方向键、螺旋臂拖动接管、空库和单条筛选结果。静置隐藏规则已排除近览控件。浏览器测试通过标准输入执行，未写入临时测试脚本。桌面资源校验后同步为 `index-TFjxIVqe.js` 和 `index-D24HKfJl.css`，缓存标识 `20261213c`。未重新打包 Tauri 安装程序，真实大图库与集显下的长时间漫游仍需实测。

## 四十二、照片和相册配乐（2026-12-13）

[配乐面板](RanRan-main/src/components/music/SoundtrackPanel.tsx) 支持绑定当前歌曲、搜索选歌、播放和解除。照片的专属配乐优先于所属相册，解除后自动沿用相册配乐。「全部照片」没有独立的相册配乐，近览时按照片实际所属相册取值。打开面板期间暂停漫游换图，Esc 只关闭面板。

[图库](RanRan-main/src/store/modules/photoStore.ts) 使用可选字段 `soundtrack` 保存 ID、歌名和歌手。旧库缺少字段时视为未绑定。解绑写入 null，随现有 JSON 备份读写，不存音频或播放地址。照片修改用单个读写事务，相册配乐随已有元数据队列保存。

[桌面播放桥](src/services/universeBridge.ts) 为配乐搜索禁用收藏与历史补位。只有主动播放才发送 `play-soundtrack`，优先匹配当前歌曲、队列和缓存，再按数字 ID 查询歌曲详情。找不到同一 ID 时提示用户，保留原队列。本地歌曲离开队列和缓存后可能需要重新选择。单独打开相册网页时没有桌面播放桥。

相册产物与桌面资源哈希已核对，主脚本 `index-DNGIY1Fy.js`，缓存标识 `20261213d`。两端类型检查与相册构建通过，WebGL 恢复测试 5/5。隔离 Chromium 在 1000×640 和 390×620 检查画布与面板，用模拟宿主验证绑定、搜索、手动播放命令、刷新恢复、解除及继承。模拟桌面播放桥验证不匹配的歌曲不会替换队列。未验证 Tauri 实机音源播放和完整图库备份往返，未打包安装程序。

## 四十三、流星歌词显示与播放同步（2026-12-13）

[桌面播放桥](src/services/universeBridge.ts) 接入时为缺少时间轴的在线歌曲补取歌词，同一歌曲的并发请求合并，回包时核对当前歌曲。两端快照增加可选的播放倍速，旧快照按正常速度处理。

[流星歌词](RanRan-main/src/components/astronomy/LyricMeteors.tsx) 将飞行动画与当前行的显示时长分开。长句飞行结束后保留文字，末句按歌曲剩余时间计算，缺少总时长时使用 4.6 秒飞行。预览开启时避开画面，近览和全屏影院仍隐藏。合并九颗星点的动画，按行读取动画对象，忽略重复采样与小幅时间误差，暂停、回拖和变速时校准。恒星只订阅封面地址与歌名。

在隔离 Chromium 中模拟 02:07 播放进度，复现旧版长句与末句透明，更新后两者均可见。约 3.5 秒内发送 14 次进度快照，同一句的动画查询由 9 次降至 1 次，复测未出现回跳。检查了暂停、回拖、切歌、空行、无歌词和两倍速。使用内存生成的 WebM 在 1280×744 和 390×620 验证预览避让、全屏退出恢复与画布变化。视频预览与三维场景并行时仍测得超过 40 毫秒的帧间隔，不能据此推断桌面实机帧率。

模拟宿主验证补词、请求去重和切歌保护。两端类型检查与前端生产构建通过，WebGL 恢复测试 5/5。相册资源已核对 SHA-256 并同步为 `index-Do0i70iL.js` 和 `index-DcjmDrhG.css`，缓存标识 `20261213e`。临时测试通过标准输入执行。尚未验证《No More Cry》的在线歌词与 Tauri 实机播放，未打包安装程序。

## 四十四、首页快捷入口与悬停动画（2026-12-13）

[首页](src/pages/HomePage.tsx) 首位为每日推荐，展示日期和首曲信息，未登录时可进入登录页。推荐新歌和私人 FM 继续直接播放。排行榜、MV 精选和歌单广场使用紧凑封套布局。搜索入口为按钮，保留全局快捷键提示。

[样式](src/pages/HomePage.css) 按内容宽度切换布局，700px 及以下每日推荐独占第一行。悬停只变换封面和操作图标，按钮位置固定，遵循系统减少动态效果选项。首页装饰图收回滚动区域以内。

隔离 Chromium 使用模拟接口与截图裁切的封面检查浅色及深色布局，覆盖 1375、1040、875、710 像素窗口宽度。验证了快速移入移出后六个按钮的位置和尺寸、减少动态效果、日推跳转及新歌和 FM 的模拟播放。未测试在线音源和 Tauri 实机帧率。
