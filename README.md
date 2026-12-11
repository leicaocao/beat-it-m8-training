# 无限首领技能条：家用电脑安装

这个分支只包含自制竖轴和安装脚本，跟 M8 战术网页是独立分支。插件不依赖 DBM 或 BigWigs。

## 第一次

在 Windows 上已有 Git 的情况下，用 PowerShell 克隆到一个新目录：

```powershell
git clone --single-branch --branch codex/forever-boss-bars https://github.com/leicaocao/beat-it-m8-training.git forever-boss-bars
```

打开 `forever-boss-bars` 目录，双击 `Update-ForeverBossBars.cmd`。它会先拉取（只允许快进），再安装到 `_forever_\Interface\AddOns\ForeverBossBars`。以后更新也只需要双击这一个文件。如果已经手动 `git pull`，也可以让我在家里电脑上直接运行安装脚本，不必再拉一次。

## 找不到游戏目录？

如果无限服已经打开，脚本优先使用正在运行的无限服位置。否则检查本机登记的目录和几个常见安装位置。若有多个候选，或都找不到，可从这个仓库目录在 PowerShell 里指定游戏路径：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-ForeverBossBars.ps1 -WowPath 'D:\Games\World of Warcraft'
```

`-ExecutionPolicy Bypass` 仅用于这一次 PowerShell 进程；不改系统设置、不挂 Git 自动执行脚本。普通 `git pull` 只更新仓库，不会自己写进游戏目录。

## 装好后

- 首次安装请完全重启魔兽；只是更新则脱战 `/reload`。
- 脱战输入 `/fbb test resurgence`，确认出现「下轮图腾」和「60–68 秒」。
- 安装器只替换本插件发布的文件，不改 `WTF`、角色设置或其他插件；被覆盖的旧文件会先备份到 `%LOCALAPPDATA%\ForeverBossBars\backups`，且不会自动降级。
