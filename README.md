# 拾光自习室

[打开在线预约系统](https://chenyifan-hub.github.io/shiguang-study/)　[查看演示视频](docs/demo.mp4)

广东技术师范大学人工智能学院　陈溢帆、姚捷帆

Vue 3、React、TypeScript、Node.js 和 SQLite 实现的自习座位预约课程项目。可选择两间自习室、七天内的三个时段，按靠窗、有电源、靠过道筛选。每间 32 座，绿色高亮表示当前选择，灰色表示已占用，虚线表示不符合筛选条件。

## 直接运行

1. 安装 Node.js 24，测试版本为 24.16.0。解压整个项目，保留目录结构。
2. Windows 双击 **start.cmd**，或在项目根目录执行 `npm start`。浏览器访问 [本机首页](http://127.0.0.1:4317)。如果当前已有服务运行，直接打开首页即可。
3. 保持服务窗口开启，按 Ctrl+C 停止。交付包包含 dist，可离线启动，不需要先安装前端依赖。直接双击 index.html 无法连接预约接口。

首次启动会创建 data/study.db，并填充部分样例占座。日期、时段按北京时间判断，进行中的时段可预约剩余时间。访客身份由浏览器 Cookie 保存。当前版本不能跨设备找回身份，请勿清除 Cookie 后再尝试管理原预约。

## 两分钟复现

- 普通窗口和无痕窗口都打开首页，分别代表甲和乙。两个普通标签页通常共用身份。
- 甲选择明晚、四楼共享研习室，在有电源的空座中选择一个，确认提交。刷新后从“我的预约”核对记录。
- 乙保留最初的页面，选择相同条件和座位并提交。系统提示冲突并同步座位图。若已刷新，原座直接显示灰色。
- 甲取消，乙刷新座位并重新预约。演示录制时使用 B01，随日期变化请以实际可用座位为准。

[演示视频（中文字幕，无音轨）](docs/demo.mp4)　[课程报告 PDF](docs/report.pdf)　[可编辑报告](docs/report.docx)

## 开发和检查

在根目录运行 `npm ci`。终端一执行 `npm run api`，终端二执行 `npm run dev`。使用 Vite 打印的开发地址，默认将 /api 请求转发至 127.0.0.1 的 4317 端口。如已运行交付版，可复用其后端。

| 命令 | 作用 |
| --- | --- |
| npm test | Vitest 和 V8 覆盖率，生成 coverage/index.html |
| npm run verify | 使用独立端口 14317 和临时数据库验证两个访客并发、重启、取消和重约。可设 TEST_PORT 改端口 |
| npm run build | vue-tsc 类型检查，再由 Vite 生成 dist |
| npm start | 提供构建产物和后端 API |

本地实测 14 项单元及组件测试通过。前端组件及传输模块合计行覆盖率 99.44%，分支 91.77%，函数 73.33%，语句 99.44%。统计范围见 vite.config.ts，入口脚本不计入。真实 HTTP 回归单独运行。

## 关键代码

- src/App.vue 保存界面状态并通过 JSON API 与后端通信。
- src/MapBridge.vue 将 React 根节点挂载到 Vue 容器，传入三个属性，并将回调转换成 pick 事件。
- src/SeatMap.tsx 按状态绘制 React 座位图。src/study.svg 是本项目的矢量插图。
- model.ts 提供共享类型、日期计算、房间与座位定义。
- server/start.ts 提供静态文件和 HTTP 接口。server/core.ts 使用数据库唯一约束分别防止同座冲突和访客同时占用多座。
- tests 目录保存组件、数据库与 HTTP 测试。

## 部署说明

前端托管于 GitHub Pages，预约 API 使用 Cloudflare Workers，数据保存在 D1。GitHub Pages 版使用浏览器本地存储区分访客，清除网站数据后将无法管理原有预约。已使用两个独立 Chrome 会话完成创建、冲突提示、刷新、取消和重新预约测试。网站使用浏览器访客身份，首次访问时可能需要完成浏览器验证。公开仓库中的报告省略学号。

在项目根目录执行 `npm run build:pages`，将 pages-dist 的内容（包含 .nojekyll）发布到 gh-pages 分支根目录。仓库的 Pages 发布源为 gh-pages 分支的根目录。若更换地址，需要同步修改 package.json 中的 base、.env.pages 的接口地址以及 cloud 下的来源限制和首页跳转目标。

云端代码位于 cloud 目录，沿用根目录的 model.ts。使用 Node.js 24，进入 cloud 并执行 `node build.mjs`，可生成独立的 dist/server/index.js。部署到新的 Worker 时，先在新的 D1 数据库执行 cloud/drizzle/0000_bookings.sql，绑定名为 DB。线上用户预约写入 D1，样例占座按固定公式生成。本机 SQLite 和云端 D1 各自保存数据。推送 main 不会自动更新 gh-pages 或云端接口。

可选 Docker 部署命令如下，当前环境未安装 Docker，未实机验证。以下配置将服务绑定至主机回环地址，供同机反向代理使用。

```sh
docker build -t shiguang-study .
docker volume create shiguang-data
docker run -d --name shiguang --restart unless-stopped -p 127.0.0.1:4317:4317 -v shiguang-data:/app/data shiguang-study
```

- 将 HTTPS 域名的所有路径代理至本机 4317，转发 Cookie，禁止缓存 /api。启用 HTTPS 后，在启动容器时增加 `-e SECURE=1`。仅 HTTP 本机调试时保持默认值。
- 非容器方式可用进程管理器在项目根执行 `node server/start.ts`。环境变量 HOST、PORT、DB_FILE 的默认值依次为 127.0.0.1、4317 和 data/study.db。服务用户需要数据库目录写权限。
- 只运行一个服务实例。避免将运行数据库放在临时文件系统中。若需要全空座，首次启动前设 DEMO=0，或配合新 DB_FILE 使用。旧数据不会被清空。
- 本项目按浏览器访客区分身份，仅供课程演示。正式使用前应增加统一登录、请求频率限制和数据保留策略。
