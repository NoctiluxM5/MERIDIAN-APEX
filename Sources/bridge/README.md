# MERIDIAN APEX P5 R2 · AC 共享内存桥

仅适配 Windows x64 上初代《Assetto Corsa》。主程序以隐藏控制台方式启动 ACBridge.exe，读取 UTF-8 NDJSON。无须安装 Python、.NET SDK、SimHub 或车内应用。建议 AC 和本程序以同一 Windows 用户、相同权限运行。

## 连接行为

- 通过 OpenFileMappingW 和 MapViewOfFile 的 FILE_MAP_READ 权限接入现有 acpmf_physics、acpmf_graphics 和 acpmf_static 三页。只读取，跳过玩家姓名与昵称。桥接器只写标准输出，不打开网络端口。
- 接入时检查 ACC 的常见进程名，避免将同名内存误读为初代 AC。请勿同时运行两款游戏。每五秒重开映射，游戏退出后可重新附着。连接前不输出未确认更新的静态帧。
- 驾驶时目标采样率 60 Hz，实际取决于游戏与调度器。暂停或回放时约 4 Hz 心跳。状态为 off、live、paused、replay、stale、error。连续约 1.8 秒没有新数据会进入 stale 并重试。无映射时自动等待。访问被拒绝时输出 access_denied。
- 渲染端可按 status 区分实时数据和历史帧。零值的圈速、总圈数或最高转速可能表示数据缺失。无效浮点值序列化为 null。使用游戏提供的轮胎温度、胎压、进站与限速器状态。本场限速与停车对位依靠 P5 的可选 CSP 读取。没有逐轮锁紧状态或维修区放行命令。

## 原版字段依据

- [AC Japan LABS · Shared Memory](https://labs.assettocorsa.jp/documents/reference/shared_memory)
- [Custom Shaders Patch · AccExtHelper / sim_info.py](https://github.com/ac-custom-shaders-patch/acc-extension-apps/blob/master/apps/python/AccExtHelper/sim_info.py)
- [Assetto Corsa Mods · Shared Memory Reference](https://assettocorsamods.net/threads/doc-shared-memory-reference.58/)

结构按 4 字节最大对齐，UTF-16 LE 字符占 2 字节。下表为页内字节偏移。

| 页 | 字段 |
| --- | --- |
| Physics | 油门 4，刹车 8，燃油 12，挡位 16，转速 20，方向角 24，车速 28，胎压 88，磨损 120，胎芯温度 152，车辆损坏 224，离开赛道轮数 244，限速器 248，空气与赛道温度 288 / 292，performanceMeter 312，离合器 364 |
| Graphics | 状态 4，会话 8，已完成圈数 132，排名 136，当前、上圈与最佳圈时 140 / 144 / 148，维修位 160，当前区段 164，上一区段时间 168，总圈数 172，轮胎配方 176，归一化赛道位置 248，车辆坐标 252，旗语 268，维修通道 276，强制停站计入 284 |
| Static | 车辆数 64，车型 68，赛道 134，区段数 400，最大转速 412，油箱容量 416，赛道长度 520，布局 524，计时赛 596，加赛圈 600，进站窗口 676 / 680 |

gear 为游戏原值减一，倒挡 −1、空挡 0、一挡 1。lap 和 sector 从 1 计数，completedLaps 是已完成圈数。踏板量为 0–100，速度 km/h，四轮依次为左前、右前、左后、右后，温度 °C，胎压 PSI。圈速为毫秒，performanceMeter 保留原值。

## P5 维修区数据

不安装 CSP 也能启动桌面与手机仪表。P5 保留原版 `carDamage[5]` 和 `carCoordinates[3]`，新增 `pitWindowStart` 和 `pitWindowEnd` 两个原始整数。指定圈数的比赛使用圈序，指定时长的比赛可能使用分钟，不用未校准的比赛计时推断停站是否有效。缺失扩展静态页时，回退到 604 字节前缀并将窗口置零。车身损坏值、位置、油量、四轮胎况与胎种用于判断实际变化和排除传送。状态判断在 `runtime/resources/app/state.js` 中处理。数据不足时可能没有作业提示。停站时长本身不证明任何维修作业。

启用同包内 CSP Lua 应用时，Lua 脚本尝试通过 `ac.writeMemoryMappedFile` 把本车的维修状态写入独立的本地页面 `AcTools.CSP.Limited.MERIDIAN.APEX.P5.Pit.2`。它不会写入 AC 原有内存页。桥接器仅以 `FILE_MAP_READ` 打开这张附加页。Lua API 缺失或被禁用时，桥接器仍读取原版 AC。CSP 脚本是否在后台运行取决于游戏是否加载该应用。

附加页采用小端 32 位整数或单精度浮点数，固定 168 字节。字段顺序见 HUD 的 `publishPit` 与 `ACBridge.c` 的 `validPit`。

| 偏移 | 内容 |
| --- | --- |
| 0 / 164 | 写入开始时首序号为奇数。提交后首尾序号必须相同且为正偶数 |
| 4 / 8 / 12 | 标识 0x4135504D、长度 168、格式版本 2 |
| 16 / 20 | 发布者实例号、有效标志 |
| 24 / 28 | 本车位和维修通道标志 |
| 32 / 36 / 40 | 换胎、加油、维修状态。0 表示未进行，1 表示正在进行，−1 表示无可用字段 |
| 44 / 48 | 轮胎组变化回调计数、传送或重置回调计数。−1 表示不可用 |
| 52–64 | 四轮虚拟轮胎里程，float32。未知值为 −1。它与磨损倍率有关，不能当作实际里程 |
| 68 / 72 | 本车车速 float32、圈数 int32 |
| 76 / 80 / 84 | 本场限速 km/h、目标在车头方向距离、目标右偏距离，float32。距离单位为米，缺失距离记为 −9999 |
| 88 / 92 | 当前预设序号 int32（从 0 起），计划加油升数 float32 |
| 96–108 | 换胎、车身、引擎和悬挂的计划标志。全部 int32，可为 −1、0 或 1 |
| 112–124 | 四轮目标胎温 °C，float32 |
| 128–140 / 144 | 四轮悬挂损伤、引擎寿命读数，float32 |
| 148 / 152 / 156 / 160 | CSP 进站窗口起止时间和游戏时刻，int32 毫秒，最后为进站已计入标志 int32 |

附加页必须连续读到至少两帧有效的新数据才可使用。版本不符、序号未提交、暂停、回放、附加数据超时或车速严重不符时，输出中的 `csp` 为 `null`。超过约 250 毫秒未收到新序号时重新验证。重连后更换代号 `generation`。单个未知值单独置为 `null`，与明确的 `false` 区分。仅在 AC 和 CSP 同时确认已在自己的车位且两端车速均低于 1.5 km/h 时，才允许输出直接作业信号的开启状态。状态层还会核对驶入路径、停稳时长和多个连续样本。

附加字段为 `generation`、`seq`、`isInPit`、`isInPitlane`、`isChangingTyres`、`isRefueling`、`isRepairing`、`tyreSetSerial`、`jumpSerial` 和 `tyreVirtualKM`。另有 `limit`、`ahead`、`right`、`preset`、`planFuel`、`planTyres`、`planBody`、`planEngine`、`planSusp`、`optimal[4]`、`suspension[4]`、`engineLife`、`winStart`、`winEnd`、`simTime` 和 `mandatoryDone`。旧版是否能提供某个字段取决于该版 CSP 的功能。轮胎组事件不会单独触发完成提示。实时信号也不提供逐轮锁紧或放行指令。

P5 需要更新游戏中的同版 HUD 才能读取上述增强字段。旧版 HUD 或关闭 Lua Apps 时，桌面和手机仍可显示 AC 基础读数。选项读取不会提交进站策略，也不会改变车辆设置。

- 对位根据本车模型参考点与本车位中心的水平位移计算。目标在前方时 `ahead` 为正，目标在右侧时 `right` 为正。右侧的判定需要两前轮的世界坐标。坐标只在 Lua 本机计算，附加页不带完整世界坐标。入口与弯道不能把直线距离当成剩余通道里程。位置缺失、远离车位、朝向冲突、异常高度差或已驶过车位较远时隐藏。实际停车以游戏判定为准。
- 进站计划在内置菜单设定可读取时按模拟时钟约每 180 毫秒读取一次。切换预设或读数变化后，需要至少两次相同采样。只识别明确含义的菜单项，空值不补齐。计划与实际作业分开。
- 优先读取 CSP 的窗口及同一时基的游戏时钟。仅在缺少时间窗且为正赛时，HUD 也可通过官方只读接口读取 `acpmf_static` 的计时赛标志和窗口。存在有效窗口时，HUD 可读取 `acpmf_graphics` 的强制停站计入标志，同时校验会话及圈数。受限 CSP 禁止访问这两页时自动留空。桌面 C 桥仍独立读取原版 AC 数据。
- [CSP 0.2.7 · 进站预设](https://acstuff.club/patch/?info=0.2.7)
- [CSP 内置 Radar · 本车维修位](https://github.com/ac-custom-shaders-patch/app-csp-defaults/blob/main/Radar/Radar.lua)
- [CSP 内置限速显示](https://github.com/ac-custom-shaders-patch/acc-lua-internal/blob/main/lua-module/src/ui_pits_limiter.lua)
- [CSP Lua SDK · 内存映射接口](https://github.com/ac-custom-shaders-patch/acc-lua-sdk/blob/main/common/ac_extras_connectmmf.lua)
- [CSP 0.2.1 · 轮胎组事件](https://acstuff.club/patch/?info=0.2.1)
- [CSP 0.3.0 · 维修作业状态](https://acstuff.club/patch//?info=0.3.0)

## 油门读数

油门换算沿用 P3.1。读取物理页偏移 4 的 float32，将正常范围内的数值乘以 100，按 8 位有效数字输出百分比。rawGas 保持桥接器输出，gas 为四舍五入后的整数。P5 保留原始值，忽略旧版补偿设置。例如读数 99.2% 的仪表数字为 99，99.6% 的仪表数字为 100。右键菜单可查桥接输出的瞬时值与峰值。

## 重建与测试

在本目录运行，使用 Zig 0.13.0 及 C11。图标使用项目原版 apex.ico。生成的两个程序均为 Windows x64 PE，桌面启动器与 runtime 文件夹同级，无需额外下载编译器即可使用。

```sh
zig cc -target x86_64-windows-gnu -std=c11 -Os -s -Wall -Wextra -Werror ACBridge.c -o ACBridge.exe -lwinmm
zig rc /fo Launcher.res Launcher.rc
zig cc -target x86_64-windows-gnu -std=c11 -Os -s -Wall -Wextra -Werror Launcher.c Launcher.res -Wl,--subsystem,windows -lshell32 -luser32 -o "MERIDIAN APEX.exe" -lwinmm
python3 test.py
```

test.py 使用 Linux 上的系统 C 编译器及合成字节序列，验证 6 组挡位、每组 55 个字段、UTF-16 转义、无效浮点、姓名过滤、暂停、回放、失联、恢复、附加页格式、超时、缺失字段和车位限制。已检查 PE 类型、导入项、图标和版本资源。Windows 启动与真实 AC 遥测仍需实机确认。


可选的跨接口测试 `python3 relay_test.py` 需要在开发环境安装 Lupa（含 LuaJIT 2.1）和 C11 编译器。它从包内 Lua 源码提取实际的 P5 采集器，模拟 CSP 数据页，经 C 解析并核对 JSON。合成输入覆盖丢帧、断连、预设切换、车位方向、旧版字段缺失和权限限制。运行仪表无需任何测试依赖。

若另有 Node.js，可直接运行 `python3 integration_test.py`。它包含上述接口测试，并以 21 组合成赛段检查整套 HUD Lua 脚本、C 读取器和桌面、移动共用的 JavaScript 状态逻辑。每组 275 帧。新旧 CSP 路径在模拟 SDK 中调用 `script.update`，末段才显示 HUD。原版 AC 路径仅使用模拟的 AC 三页。检查换前轴、后轴、整套胎及实际加油、修复，也检查无作业、只有温压变化、取消与附加页丢失时不会凭空报完工。这些测试不启动 Windows 游戏或连接在线服务器。
