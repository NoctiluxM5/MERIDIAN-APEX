# MERIDIAN APEX · 子午线

**专注驾驶。** 从点火、刷圈、进站到冲线，仪表随赛况自动切换。适用于初代《Assetto Corsa》。

[English](README.md) · [详细使用说明](README-中文.txt) · [独立 HUD](docs/HUD.md) · [构建与测试](docs/BUILD.md)

![模拟末圈驾驶仪表](docs/drive.png)

## 选择使用方式

| 1.0.0 正式版 | 桌面完整版 | 独立 HUD 版 |
|---|---|---|
| Windows x64 主表、置顶副屏、手机扫码 | 支持 | — |
| 游戏内可缩放 16:9 仪表 | 可选安装 | 随包提供 |
| 游戏环境 | 初代 AC，CSP 可选 | 支持 Lua Apps 的 CSP |
| 第一次启动 | 完整解压，双击 **MERIDIAN APEX.exe** | 退出游戏，运行 **HUD/Install.cmd** |

**[下载桌面完整版](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-Desktop-1.0.0-win-x64.zip)** · **[下载独立 HUD](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-HUD-1.0.0-win-x64.zip)** · [更新说明与校验值](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/tag/v1.0.0)

两个版本带有相同的游戏内 HUD，只需安装一次。桌面版须保留启动器旁的 runtime 文件夹。

## 从发车到停车

**驾驶中**　车速、转速、挡位和踏板留在视线中央。换挡灯参考车辆报告的最高转速。油门保留原始读数，旗语与处罚优先。

**维修区**　自动切换限速、停车对位和作业进度。可用信息取决于车辆与 CSP 接口。仅修改策略不会触发完工确认。只有整组信号时，动画顺序不代表各轮的实际操作时刻。

**正赛**　冲线后收油停稳，逐圈名次沿原有圈号过渡到圈速。净提升包含进站造成的位次变化。进出站圈和不完整圈保留空位，至少三圈有效样本才统计稳定性。

![模拟正赛，12 圈中有 10 圈参与统计](docs/pace.png)

**排位**　按相同赛道位置对齐上一条个人最佳圈。曲线代表累计差，下方数字代表单段得失。图中第二段慢了 0.142 秒，整圈仍快了 0.385 秒。理论最快圈取本场各段可信的最短用时之和。参考数据不足时显示实测分段或摘要。

![模拟排位圈的分段和全圈差距](docs/qualifying.png)

## 快速体验

- **R** 播放 46 秒正赛与排位结算，**D** 播放 64 秒进站演示。再按一次对应按键回到实机。两段均为无声模拟。独立 HUD 始终读取游戏。
- **M** 打开配对页。在同一可信局域网内扫码或输入配对码。请勿公开配对截图或将端口映射到公网。
- **+ / −** 调整大小，**F11** 切换全屏。游戏独占全屏时建议使用原生 HUD。

## 测试范围

未签名的 Windows x64 正式版。已开展读取器、作业识别、仪表与过渡的模拟测试。P5 R2 已收到实机运行正常的反馈，尚未覆盖所有车型、手机与 CSP 组合。请优先在单人模式验证。[实测记录](实测记录.txt)可用于反馈，勿附原始遥测、地址和配对码。

[Apache-2.0](LICENSE) · [版权说明](NOTICE) · [第三方组件](THIRD_PARTY.md) · [品牌使用](TRADEMARK.md)

基于 [MERIDIAN](https://github.com/NoctiluxM5/MERIDIAN) 的独立项目，与 Kunos Simulazioni 和 CSP 团队无隶属关系。暂不支持 ACC 或 EVO。
