[English](README.md)　·　**[APEX 官网 ↗](https://meridian.moe/apex/)**　·　[使用指南](README-中文.txt)　·　[构建与测试](docs/BUILD.md)

# MERIDIAN APEX 子午线　·　1.0

> **Windows x64　·　1.0.0**　　[更新说明与校验值](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/tag/v1.0.0)
>
> **[↓ 下载桌面完整版](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-Desktop-1.0.0-win-x64.zip)**　副屏、手机或平板，内含游戏 HUD<br>
> **[↓ 下载独立 HUD 版](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-HUD-1.0.0-win-x64.zip)**　只在游戏内显示，需支持 Lua Apps 的 CSP

[![末圈，五挡。点击前往 APEX 官网查看动态演示（模拟遥测）](docs/drive.png)](https://meridian.moe/apex/)

## 你只管开。

刚才那个弯，追回了多少时间？进站还要再慢一点吗？最后一圈，守住了第几名？

**等你看向仪表，答案已经在那里。**

MERIDIAN APEX 是为初代《Assetto Corsa》设计的只读仪表。双手留在方向盘上，不用按键，也不用翻页。APEX 根据实时遥测，把此刻最重要的信息送到眼前。驶出维修区，画面自动回到驾驶仪表。冲线后，它会等你收油、停稳，再展开这一场的回顾。

[在官网看动态演示 ↗](https://meridian.moe/apex/)

## 从发车到方格旗

**在赛道上**　出弯给油，换挡灯随转速依次亮起。车速、挡位、圈速差和踏板读数一眼可见。遇到旗语或处罚，提示优先显示。换挡灯参考车辆报告的转速上限，油门保留游戏原始读数。

**进入维修区**　先看限速，再看停车对位。停稳后，仪表开始计时，显示检测到的换胎、加油和维修。车辆和 CSP 版本决定了能读到哪些信息。仅修改策略不会确认作业完成。只有整组轮胎数据时，动画里的拆装顺序不代表实机逐轮时序。

## 停稳之后，再看这一场

**正赛　·　名次是在哪一圈变的？**

沿着名次曲线找到那一圈。画面切到圈速时，圈号留在原位，你可以接着看那一圈跑得有多快。

![模拟正赛，12 圈中有 10 圈参与统计](docs/pace.png)

净名次变化包含进站带来的位置变动。进站圈、出站圈和未完成圈在圈速图上留空。至少有三圈有效样本，才会显示稳定性。

**排位　·　第二段慢了，还能刷新个人最佳吗？**

这一圈，第二段慢了 **0.142 秒**，冲线时却比此前的个人最佳快了 **0.385 秒**。

![模拟排位，第二段损失时间，全圈仍刷新个人最佳](docs/qualifying.png)

曲线按相同赛道位置对齐此前的个人最佳圈，显示一路累积的时间差。下方数字单独计算每一段的得失。把本场各段可信的最快用时相加，就得到理论最快圈。参考数据不足时，仪表会显示实测分段或摘要。

## 第一次上车

**[桌面完整版](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-Desktop-1.0.0-win-x64.zip)　·　原版 AC 即可，CSP 可选**

完整解压，保留启动器旁的 `runtime` 文件夹，双击 `MERIDIAN APEX.exe`。可在副屏显示，也可使用无边框置顶窗口。

| 想做什么 | 桌面端快捷键 |
| --- | --- |
| 连接手机或平板 | 按 **M**，在同一可信局域网内扫码或输入配对码 |
| 调整大小或切换全屏 | **+ / −** 缩放，**F11** 切换全屏 |
| 预览正赛和排位结算 | **R** · 46 秒 |
| 预览进站作业 | **D** · 64 秒 |

两段演示均使用无声模拟数据，再按一次对应键即可回到实机。请勿公开配对截图或将本地服务暴露到公网。

**[独立 HUD 版](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-HUD-1.0.0-win-x64.zip)　·　适合游戏独占全屏**

退出 AC，完整解压，运行 `HUD/Install.cmd`，选择含有 `acs.exe` 的游戏目录。进入赛道后，从右侧应用栏打开 **MERIDIAN APEX**。拖动顶部移动，拖动边缘按 16:9 等比缩放。

游戏内 HUD 需要支持 Lua Apps 的 Custom Shaders Patch（CSP），直接读取游戏，无需启动桌面端。完整版已包含同一个 HUD，装一次即可。[安装与卸载说明](docs/HUD.md)

## 兼容性与反馈

未签名的 Windows x64 正式版。已开展读取器、作业识别、仪表与过渡的模拟测试。P5 R2 已收到实机运行正常的反馈，尚未覆盖所有车型、手机与 CSP 组合。请优先在单人模式验证。[实测记录](实测记录.txt)可用于反馈，勿附原始遥测、地址和配对码。

[Apache-2.0](LICENSE) · [版权说明](NOTICE) · [第三方组件](THIRD_PARTY.md) · [品牌使用](TRADEMARK.md)

基于 [MERIDIAN](https://github.com/NoctiluxM5/MERIDIAN) 的独立项目，与 Kunos Simulazioni 和 CSP 团队无隶属关系。暂不支持 ACC 或 EVO。
