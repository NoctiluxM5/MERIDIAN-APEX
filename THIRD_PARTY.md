# MERIDIAN APEX P5 R2 · 组件说明

桌面完整版与独立 HUD 内测版，面向 Windows x64 上的初代 Assetto Corsa。桌面程序复用 MERIDIAN 1.6.0 系列的便携运行环境、配对、数码字形、标志和字体，已替换入口、数据源与仪表。LICENSE、NOTICE、TRADEMARK.md 保留原项目许可与标识声明。原项目 NOTICE 中提到的其他游戏与传感器组件未装入本测试包。本软件与游戏厂商及 CSP 开发者无隶属关系。

- 仅桌面版包含 Electron 45.8.2 与 Chromium 的许可在 runtime/LICENSE 和 runtime/LICENSES.chromium.html。
- Barlow、Barlow Condensed、Inter、Manrope 的许可在 runtime/resources/app/licenses。
- 仅桌面版包含 ws 8.23.4 与 qrcode-terminal 0.12.0 在 runtime/resources/app/node_modules，各自附 LICENSE。
- 可选 CSP 应用位于 HUD/apps/lua，安装工具随附 Setup.go 和 LICENSE-Go.txt。CSP 本身不包含在本包中。
- 主程序、配对界面和仪表源码位于 runtime/resources/app，AC 共享内存桥及启动器源码随附在 Sources/bridge。
- 不随包提供游戏、车辆模型、录音或账户信息。

## QRCode for JavaScript

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Distribution scope

Both builds include the APEX Lua app, original graphics and the Go installer.
The Go runtime notice is in HUD/LICENSE-Go.txt. Only Desktop ships Electron,
Chromium, ws, qrcode-terminal and font files. Their licenses accompany the
installed components. The source tree pins dependencies in app/package-lock.json
and tools/runtime.sha256. The original MERIDIAN notice is retained for attribution.
The upstream sensor components, CSP, game and SDK are not bundled.
