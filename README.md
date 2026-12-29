[简体中文](README.zh-CN.md)　·　**[APEX website ↗](https://meridian.moe/apex/)**　·　[HUD guide](docs/HUD.md)　·　[Build and test](docs/BUILD.md)

# MERIDIAN APEX　·　1.0

> **Windows x64　·　1.0.0**　　[Release notes and checksums](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/tag/v1.0.0)
>
> **[↓ Download Desktop](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-Desktop-1.0.0-win-x64.zip)**　Second monitor, phone or tablet. Includes the in-game HUD.<br>
> **[↓ Download standalone HUD](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-HUD-1.0.0-win-x64.zip)**　In-game only. Requires CSP with Lua Apps.

[![Fifth gear on the final lap. Open the APEX website to see the dashboard in motion. Simulated telemetry.](docs/drive.png)](https://meridian.moe/apex/)

## Just drive.

How much time did you claw back through that corner? Are you under the pit speed limit? Did you hold your position on the final lap?

**By the time you glance over, the answer is already there.**

MERIDIAN APEX is a read-only dashboard for the original Assetto Corsa. Keep both hands on the wheel. There are no buttons to press or pages to switch while driving. APEX reads live telemetry to bring the right information into view, then gives you back your instruments as you leave the pits. After the flag, it waits until you lift off and come to a stop before showing your session recap.

[See APEX in motion ↗](https://meridian.moe/apex/)

## From the grid to the chequered flag

**On track**　As you accelerate out of a corner, the shift lights build towards the car’s reported rev limit. Speed, gear, lap delta and pedal inputs are there at a glance. Flags and penalties take priority. APEX displays the throttle value exactly as the game reports it.

**In the pits**　First the speed limit, then the approach to your box. Once you stop, APEX times the stop and shows tyre changes, refuelling and repairs as it detects them. Available signals vary by car and CSP version. A strategy change alone never confirms completed work. When the game reports only a set change, the animation cannot tell you when each wheel came off.

## Once you park

**Race　·　Where did you gain that place?**

Find the lap on the position trace. As the trace gives way to lap times, the lap numbers stay put. Keep your eye on the same spot to see the pace behind that move.

![Simulated race pace with 10 clean laps out of 12](docs/pace.png)

Net position change includes pit cycles. In-laps, out-laps and incomplete laps leave gaps in the pace chart. Consistency appears after at least three clean laps.

**Qualifying　·　Can you lose time in sector two and still set a personal best?**

Here, the driver lost **0.142 s** in the middle sector and still crossed the line **0.385 s** ahead of their previous best.

![Simulated qualifying lap with a slower second sector and a new personal best](docs/qualifying.png)

The trace compares the two laps at matching points on the circuit. It shows the cumulative gap, while the numbers below isolate each sector. The theoretical best adds up the quickest verified sectors of the session. When a reference is missing, APEX shows measured splits or a summary.

## Your first session

**[Desktop](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-Desktop-1.0.0-win-x64.zip)　·　Works with the original AC. CSP is optional.**

Extract the entire archive, keep the `runtime` folder beside the launcher and run `MERIDIAN APEX.exe`. Use a second monitor or a borderless, always-on-top window.

| On Desktop | Shortcut |
| --- | --- |
| Connect a phone or tablet | Press **M** and scan the QR code or enter the pairing code on the same trusted LAN |
| Resize or toggle full screen | **+ / −** to resize, **F11** for full screen |
| Preview the race and qualifying recaps | **R** · 46 seconds |
| Preview a pit stop | **D** · 64 seconds |

Both demos are silent and use simulated telemetry. Press the same key again to return to live data. Keep pairing screenshots private and never expose the local server to the internet.

**[Standalone HUD](https://github.com/NoctiluxM5/MERIDIAN-APEX/releases/download/v1.0.0/MERIDIAN-APEX-HUD-1.0.0-win-x64.zip)　·　For exclusive full screen**

Close AC, extract the archive and run `HUD/Install.cmd`. Select the game folder containing `acs.exe`. Once on track, open **MERIDIAN APEX** from the right-hand app bar. Drag the header to move the HUD or the edges to resize it at 16:9.

The HUD requires Custom Shaders Patch (CSP) with Lua Apps. It reads the game directly and runs without Desktop. Desktop includes the same HUD, so you only need to install it once. [Installation and removal](docs/HUD.md)

## Compatibility and feedback

Unsigned Windows x64 release. Simulated tests cover the reader, service detection, dashboards and transitions. P5 R2 was reported working in a live AC session. Coverage varies by CSP version, car and phone. Start in single player. Please include car, track, session, CSP version and expected behaviour in reports. Omit private telemetry and pairing details.

[Apache-2.0](LICENSE) · [Notices](NOTICE) · [Third-party components](THIRD_PARTY.md) · [Brand](TRADEMARK.md)

Independent project based on [MERIDIAN](https://github.com/NoctiluxM5/MERIDIAN). Unaffiliated with Kunos Simulazioni and the CSP team. Supports the original AC only.
