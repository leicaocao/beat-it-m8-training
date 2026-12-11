# 无限首领技能条 0.4.4

适用于《魔兽世界：无限》1.60.1（Interface 16001）。安装目录为 `_forever_/Interface/AddOns/ForeverBossBars`。装入新插件后完整重启客户端，确认角色选择页的「插件」已勾选。不替换暴雪界面，不修改 DBM 设置。

## 使用

- 开怪自动显示竖轴，结束后自动收起。技能名称和时间范围使用透明底，秒数在图标上，越接近施放越靠下；时间不可用于排序计算时，按客户端提供的顺序显示。
- 文字用细黑描边，读条中和倒计时最后三秒的图标会亮边，不闪烁。其他技能在前一个图标消失后会平滑移动，保持间距。
- `/fbb test`：脱战演示寒嚎开场及首轮拉人后的竖轴。`/fbb stop` 结束演示。
- `/fbb test tangleclaw`、`/fbb test khalith`、`/fbb test sorrow`、`/fbb test amethrax`：分别演示另外四个首领的开场。
- `/fbb test resurgence`：直接演示长者纠爪四图腾复苏后的 60–68 秒窗口。
- 脱战看演示时，直接按住竖轴顶栏拖动，松手保存位置。`/fbb move` 可在不开演示时打开定位面板，也能解除手动锁定；`/fbb lock` 锁住位置。进战斗顶栏不拦鼠标。位置和缩放会保存。
- `/fbb scale 1.2`：调整缩放。`/fbb status` 查看时间轴接口和 DBM 连接情况；寒嚎战斗中也会报告本轮是由法术事件、首领引导还是手动识别。
- `/fbb sync`：仅寒嚎战斗；如果客户端不给插件可识别的拉人事件，可以在看到拉人起手时手动对齐。不是自动识别的替代证明。

## 覆盖范围

| 来源 | 显示 |
| --- | --- |
| 游戏事件 | 若首领提供可用的原生时间轴事件，按游戏数据画倒计时。无限服默认没有正式服的原生首领技能条界面；保留 API 不表示深穴会提供事件。 |
| DBM（可选） | 如未读到游戏时间轴，显示插件收到的 DBM 首领计时，按 DBM 模块实际覆盖；不包含 DBM 本体或无限服团本包。两者仍需自己启用，不能保证每个 Boss 都有数据。 |
| 实际读条 | 在战斗中显示客户端可用的 `boss1` 等首领读条。未提供或不允许显示的值不用于推算技能身份；很多瞬发、点名和召唤不能靠读条掌握。 |
| 寒嚎专属 | 不依赖 DBM 或 BigWigs，使用自己的竖轴。首轮用 WCL 窗口；实际引导起手优先匹配公开的法术 ID，ID 不可读时在寒嚎战内按首领身份或公开的骷髅等级、敌对状态判断。不识别已知的小怪。不同单位入口和同一轮重复引导 20 秒内去重。识别后启动砸地、雪球及下一轮约 51 秒的计时。 |

## 深穴新增首领

下表时间为**从开怪到技能起手**的范围。只列出样本支持的轮次，过期窗口自动消失；同一技能只显示下一次。不安装 DBM 或 BigWigs 也会在开怪时自动启动。`! / 已施放` 是短暂机制提示，不是剩余时间。实时识别要有游戏提供的可见敌对单位与公开法术 ID；只有隐藏 ID 或客户端没有发送事件时，不猜技能，保留战报预警和客户端可显示的首领原始读条。技能名含简明行动提示，不保证与国服技能译名逐字相同。

| 首领 | 可提前倒计时 | 识别后才提醒 |
| --- | --- | --- |
| 长者纠爪 | 闪电链（首轮 4–7 秒；识别起手后按约 11–17 秒跟下一次）、前两轮召唤图腾（13–16、55–62 秒）。识别到图腾复苏后，立即显示下一轮普通图腾的 60–68 秒窗口。 | 图腾复苏（四图腾）、火焰新星、水泡、风图腾攻速、大地图腾小怪。 |
| 恐网者卡利斯 | 首次换人锁定（20–22 秒）、大蜘蛛可怖穿刺（首轮 9–12 秒）、团毒（首轮 19–22 秒，后续约每 26 秒）。 | 开场和后续不稳定的追人、蛛网陷阱。 |
| 悲伤之井 | 压倒之力点名（首轮 10–12 秒）、召唤腐化之泪（29–32 秒）、无情洪流团伤（21–27 秒，后续窗口较宽）、前三次水压重击。 | 后续水压重击、近战位断人触发的猛烈涌浪。 |
| 阿梅斯拉克斯 | 晶洞脉冲（首轮 5–7 秒）、紫晶调和、水晶破碎正面、紫晶释放。 | 额外的脉冲或水晶破碎，只按事件报，不补固定秒数。 |

德利纳尔·歌木、拉弗斯与达莉莎、索尼娅·暗影之谷暂无经过核对的秒轴。不把未验证首领的通用读条当作完整预警。本版通过 Lua 模拟，未验证无限服实战中具体哪些瞬发事件会传给插件。

### 样本

2026-12-11 核对 WCL 公布的击杀，每个新增首领取四把。采集敌方施法视图，带读条的用完成时间减去读条时长，瞬发取事件时间；召唤腐化之泪的同秒三条视为同一轮。下列为每个首领的其中一把，可跳转复查：

- [长者纠爪 WCL](https://forever.warcraftlogs.com/reports/Rr1j4k8GHMLNTbzZ?fight=11&type=casts&hostility=1&view=events) · [图腾机制](https://www.method.gg/wow-forever/raids/the-barrow-deeps/elder-tangleclaw)
- [恐网者卡利斯 WCL](https://forever.warcraftlogs.com/reports/HCPfLDJWgxXpvd9T?fight=39&type=casts&hostility=1&view=events) · [双蜘蛛机制](https://talentsforever.com/raids/barrow-deeps/khalith-the-dreadspinner)
- [悲伤之井 WCL](https://forever.warcraftlogs.com/reports/bK27aDF8g3dm1M6z?fight=35&type=casts&hostility=1&view=events) · [近战位与涌浪](https://conquestcapped.com/guides/wow-forever/well-of-sorrow/)
- [阿梅斯拉克斯 WCL](https://forever.warcraftlogs.com/reports/cG4hnqdaz2jDt9AM?fight=25&type=casts&hostility=1&view=events) · [紫晶机制](https://talentsforever.com/raids/barrow-deeps/amethrax)

四图腾复苏后另查 30 把长者纠爪击杀：22 把有下一次普通召唤，间隔 60.641–67.829 秒，中位数 64.3115 秒；另外 8 把击杀前未再记录。计时从复苏施法成功起算，不等打掉图腾；收到下一次普通召唤后清除，同一次复苏不重复起表。[较早样本](https://forever.warcraftlogs.com/reports/qwKV3k9zfpnyZtCY?fight=61&type=casts&hostility=1&view=events) · [较晚样本](https://forever.warcraftlogs.com/reports/kM9AKjhFgmyntQXf?fight=3&type=casts&hostility=1&view=events)

参考：[DBM 寒嚎模块](https://github.com/DeadlyBossMods/DBM-Vanilla/blob/r840/DBM-Raids-Forever/BarrowDeeps/Chillhowl.lua) · [BigWigs 无限服首领模块](https://github.com/BigWigsMods/BigWigs_Forever/blob/master/OnyxiasLair/Onyxia.lua) · [寒嚎 WCL 时间轴](https://forever.warcraftlogs.com/zone/rankings/3003?boss=3491&metric=speed)。
