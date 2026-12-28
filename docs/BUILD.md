# Build · 构建与复核

The repository builds Windows x64 packages on Ubuntu 24.04. Use Python 3.12, Node 24 with npm, a native C11 compiler and curl. From the repository root run the following commands in a fresh virtual environment.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install --only-binary=:all: ziglang==0.13.0 lupa==2.9 go-bin==1.24.11
python tools/build.py
cd dist
sha256sum -c *.sha256
```

- **app/** holds the desktop entry point, telemetry state and mobile renderer. **fixtures/** stores the synthetic 240 Hz driving sequence in frame order. The build reassembles these samples in the staged renderer. Run tests against that layout.
- **Sources/** holds Node tests and the C reader, launcher and simulation suite. **HUD/** holds the independent CSP app, Go installer and LuaJIT replay. Edit the payload here once for both packages.
- The build uses locked npm dependencies with install scripts disabled. It verifies the entire MERIDIAN 1.6.0 Desktop archive, then copies only the 21 runtime files listed in tools/runtime.sha256 and verifies them individually. The original flight app is excluded.
- For offline development only, APEX_RUNTIME may point to an extracted matching runtime and APEX_MODULES to a trusted, preinstalled P5 R2 dependency directory containing ws and qrcode-terminal. The latter bypasses npm verification. CI never sets these overrides.
- Windows game testing is separate. Start with a clean install and a known P5 upgrade. Verify AC alone, then older and newer CSP builds with Lua Apps. Record the detected service, clean laps, flags, reference times and display size. Keep pairing data private.

## 私有构建

在 Ubuntu 环境按上方步骤执行。推送 main 或手动运行 Actions 均会触发测试和打包。工作流只读仓库，仅在私有状态运行，保留两组附件七天。若以后公开源码，先复核工作流的可见性条件。脚本不会创建标签或发布版本。

构建目录 build 用于临时展开和缓存。dist 中的两个 ZIP 各有独立摘要，包内另含逐文件校验清单。请以成功完成的当前任务为准。校验失败时保留原始下载，先核对文件来源及版本。不要直接替换预期摘要。

验包会检查 x64 程序头、安装器内嵌的八个原生资源、CRC、逐文件摘要与解压后模拟回放。测试不使用真实玩家数据。实机反馈可填仓库内的实测记录表。
