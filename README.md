# MERIDIAN APEX

**Just drive.** A dashboard for the original Assetto Corsa that follows the session from ignition to the last timed sector.

[简体中文](README.zh-CN.md) · [Standalone HUD](docs/HUD.md) · [Build and test](docs/BUILD.md)

![APEX in fifth gear on the final lap, simulated telemetry](docs/drive.png)

## Choose your display

| Windows · 1.0.0 | Desktop | Standalone HUD |
|---|---|---|
| Windows x64 dashboard, borderless overlay and paired phones | Included | — |
| In-game 16:9 HUD | Optional | Included |
| Requirements | Original AC, CSP optional | AC with CSP Lua Apps |
| Start here | Extract everything and run **MERIDIAN APEX.exe** | Close AC and run **HUD/Install.cmd** |

**[Download Desktop](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-Desktop-1.0.0-win-x64.zip)** · **[Download HUD](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-HUD-1.0.0-win-x64.zip)** · [Release notes and checksums](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/tag/v1.0.0)

Both options include the same HUD. Install it once. Keep the runtime folder next to the Desktop launcher.

## From the grid to the garage

**On track** · RPM, gear, speed and raw pedal readings stay in view. Shift lights follow the reported rev limit. Flags and penalties take priority. The dashboard never applies throttle compensation.

**In the pits** · Watch speed, box approach, stop time and detected service. Available signals vary by car and CSP version. A planned change alone cannot confirm service. Animation order does not establish individual wheel timing.

**At the line** · Once stationary with the throttle released, the position trace shifts into lap times along the same lap numbers. Pit, out and incomplete laps leave gaps. Net change counts places gained, including pit cycles. Consistency needs at least three clean laps.

![Race pace after a simulated 12-lap race](docs/pace.png)

**Qualifying** · Compare against the previous best at matching track positions. The line shows cumulative time, the labels show each sector. Here S2 cost 0.142 s but the lap still gained 0.385 s. Theoretical best combines the quickest verified sectors. Missing references fall back to measured splits or a summary.

![Simulated qualifying delta with a slower second sector](docs/qualifying.png)

## Try it locally

Press **R** for the 46-second race and qualifying demo or **D** for the 64-second pit sequence. Press the same key again for live data. Both demos are silent and use synthetic telemetry. The independent Lua HUD always reads the game.

Press **M** to pair a browser on the same trusted LAN. Use the QR code or manual code. Do not share pairing screenshots or expose the local server to the Internet. Use **+ / −** to resize and **F11** for full screen. For exclusive full screen use the native HUD.

## Test status

Unsigned Windows x64 release. Simulated tests cover the reader, service detection, dashboards and transitions. P5 R2 was reported working in a live AC session. Coverage varies by CSP version, car and phone. Start in single player. Please include car, track, session, CSP version and expected behaviour in reports. Omit private telemetry and pairing details.

[Apache-2.0](LICENSE) · [Notices](NOTICE) · [Third-party components](THIRD_PARTY.md) · [Brand](TRADEMARK.md)

Independent project based on [MERIDIAN](https://github.com/NoctiluxM5/MERIDIAN). Unaffiliated with Kunos Simulazioni and the CSP team. Supports the original AC only.
