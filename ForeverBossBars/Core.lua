local addon, A = ...
local E, view = A.Engine.New(), A.View
local driver = CreateFrame("Frame")
local api = C_EncounterTimeline
local public, number = A.Readable, A.Number
local state, settings, dbmHooked, demo, demoSignal
local DEMO_DURATION, DEMO_SQUALL = 64, 34.5
local encounterSource = Enum and Enum.EncounterTimelineEventSource and Enum.EncounterTimelineEventSource.Encounter or 0

local function call(fn, ...)
    if not fn then return end
    local ok, result = pcall(fn, ...)
    if ok then return result end
end

local function announce(msg)
    print("|cffffd485无限首领技能条|r " .. msg)
end

local function availability()
    if not api or not api.GetEventInfo then return false end
    if not api.IsFeatureAvailable then return true end
    local available = call(api.IsFeatureAvailable)
    return public(available, "boolean") and available
end

local function nativeRows()
    local result = {}
    if not availability() then return result end
    local list = call(api.GetSortedEventList, nil, 120, true, false)
    if not public(list, "table") then list = call(api.GetEventList) end
    if not public(list, "table") then return result end
    for _, id in ipairs(list) do
        if number(id) then
            local info = call(api.GetEventInfo, id)
            local status = call(api.GetEventState, id)
            if public(info, "table") and number(info.source) and info.source == encounterSource
                and (not number(status) or status == 0 or status == 1) then
                local remaining = call(api.GetEventTimeRemaining, id)
                if not number(remaining) or remaining >= 0 then
                    result[#result + 1] = {
                        key = "native:" .. id,
                        text = info.spellName, icon = info.iconFileID, spell = info.spellID,
                        duration = number(info.duration) and math.max(.1, info.duration) or 1,
                        remaining = remaining, durationObject = call(api.GetEventTimer, id),
                        kind = number(info.severity) and info.severity >= 2 and "raid" or "normal",
                    }
                end
            end
        end
    end
    return result
end

local spellKeys = {
    [1302623] = "slam", [1302987] = "spike", [1302766] = "snow", [1302770] = "snow",
    [1302882] = "squall", [1304936] = "smash",
}

local function refresh()
    if not settings then return end
    local now = GetTime()
    local canDrag = not state and not settings.locked and not (InCombatLockdown and InCombatLockdown())
    if demo and now > demo then demo, demoSignal = nil, nil; E:Reset() end
    if demo and demoSignal and now >= demoSignal.at then
        E:ProfileSignal(demoSignal.spell, demoSignal.phase, demoSignal.at)
        demoSignal = nil
    end
    if demo and E.id == 3491 and not E.lastSquall then
        local at = demo - DEMO_DURATION + DEMO_SQUALL
        if now >= at then
            E:ChillhowlCast("squall", at)
            E.casts[1] = { key = "demo:squall", text = "拉人 / 暴风雪", spell = 1302882,
                kind = "cast", duration = 10, untilAt = at + 10 }
        end
    end
    if not state and not demo then
        view:Render("无限首领技能条", "拖动定位", {}, {}, now, canDrag and settings.unlocked, canDrag)
        return
    end
    local feed = state and not E.profile and not state.chill and nativeRows() or {}
    if state and #feed > 0 then state.native = true end
    local rows, source
    if E.profile then rows, source = E:ProfileTimers(now), "战报预警"
    elseif state and state.native and not state.chill then rows, source = feed, "游戏事件"
    elseif state and state.dbm and not state.chill then rows, source = A.Engine.Rows(E.dbm, now), "DBM"
    else rows, source = A.Engine.Rows(E.forecasts, now), E.lastSquallSource and "本地计时" or "战报预警" end
    local casts = E.profile and E:ProfileCasts(now) or {}
    local squall = E.squallCast
    if squall and now < squall.untilAt then
        squall.remaining = squall.untilAt - now
        casts[1] = squall
    else
        E.squallCast = nil
    end
    for slot = 1, 8 do
        local row = E.casts[slot]
        if row then
            if (row.untilAt and now > row.untilAt) or (row.expireSafety and now > row.expireSafety) then
                E.casts[slot] = nil
            else
                if row.untilAt then row.remaining = math.max(0, row.untilAt - now)
                elseif row.durationObject then row.remaining = call(row.durationObject.GetRemainingDuration, row.durationObject) end
                casts[#casts + 1] = row
            end
        end
    end
    if demo then source = "演示"
    elseif #rows == 0 then source = #casts > 0 and "首领读条" or "等待技能事件" end
    local name = E.profile and E.profile.name or (state and state.name or "寒嚎")
    view:Render(name, source, rows, casts, now, true, canDrag)
end

local function dbmBegin(_, id, label, secs, icon, timerType, spell, color, modID,
        keep, fade, spellName, mobGUID, count, priority, fullType, hasVariance, latest)
    if not state or state.chill or E.profile or not public(timerType, "string") or timerType == "pull" or timerType == "break"
        or timerType == "warmup" or timerType == "extratimer" or timerType == "target" then return end
    if not public(modID, "string") and not number(modID) then return end
    if not public(id, "string") or not number(secs) or secs <= 0 then return end
    local kind = number(color) and (color == 2 and "raid" or color == 3 and "move" or color == 5 and "tank") or nil
    local upper = public(hasVariance, "boolean") and hasVariance and number(latest) and latest or nil
    E:DBMBegin(id, label, GetTime(), secs, icon, spell, kind or "normal", upper)
    state.dbm = true
end

local function registerDBM()
    if dbmHooked or not DBM or not DBM.RegisterCallback then return end
    DBM:RegisterCallback("DBM_TimerBegin", dbmBegin)
    DBM:RegisterCallback("DBM_TimerStop", function(_, id)
        if public(id, "string") then E.dbm[id] = nil end
    end)
    DBM:RegisterCallback("DBM_TimerUpdate", function(_, id, elapsed, total)
        E:DBMUpdate(id, GetTime(), elapsed, total)
    end)
    DBM:RegisterCallback("DBM_TimerPause", function(_, id) E:DBMPause(id, GetTime(), true) end)
    DBM:RegisterCallback("DBM_TimerResume", function(_, id) E:DBMPause(id, GetTime(), false) end)
    dbmHooked = true
end

local function bossSlot(unit)
    if not public(unit, "string") then return end
    local slot = unit:match("^boss([1-8])$")
    if slot then return tonumber(slot) end
    if (unit == "target" or unit == "focus") and UnitIsUnit then
        for i = 1, 8 do
            local same = call(UnitIsUnit, unit, "boss" .. i)
            if public(same, "boolean") and same then return i end
        end
        if state.chill and UnitName then
            local name = call(UnitName, unit)
            if public(name, "string") and (name == "Chillhowl" or name == "寒嚎") then return 1 end
        end
    end
end

local startCast = { UNIT_SPELLCAST_START = true, UNIT_SPELLCAST_DELAYED = true,
    UNIT_SPELLCAST_CHANNEL_START = true, UNIT_SPELLCAST_CHANNEL_UPDATE = true }
local stopCast = { UNIT_SPELLCAST_STOP = true, UNIT_SPELLCAST_CHANNEL_STOP = true,
    UNIT_SPELLCAST_FAILED = true, UNIT_SPELLCAST_INTERRUPTED = true }

local function chillhowlIdentity(unit)
    local guid = call(UnitGUID, unit)
    if public(guid, "string") then
        local cid = guid:match("^Creature%-%d+%-%d+%-%d+%-%d+%-(%d+)%-")
        if cid then return cid == "259867" end
    end
    local name = call(UnitName, unit)
    if public(name, "string") and name ~= "" and name ~= UNKNOWNOBJECT then
        return name == state.name or name == "Chillhowl" or name == "寒嚎"
    end
    if unit == "boss1" then return true end
    local comparable = call(UnitIsUnit, unit, "boss1")
    if public(comparable, "boolean") then
        if comparable then return true end
        local exists = call(UnitExists, "boss1")
        if public(exists, "boolean") and exists then return false end
    end
end

local function squallSignal(unit, spell, now)
    if not state.chill or not public(unit, "string") then return end
    local known = number(spell) and spell > 0
    if known and spell ~= 1302882 then return end
    local identity = chillhowlIdentity(unit)
    if identity == false then return end
    -- The fallback is local to this encounter. Do not inspect protected spell IDs or unit names.
    if not identity then
        local visible = unit == "target" or unit == "focus" or unit == "targettarget" or unit:match("^nameplate%d+$")
        if not visible then return end
        local level, enemy = call(UnitLevel, unit), call(UnitCanAttack, "player", unit)
        if not number(level) or level ~= -1 or not public(enemy, "boolean") or not enemy then return end
        if not known and now - state.started < 25 then return end
    end
    return known and "法术事件" or "首领引导"
end

local function profileUnit(unit, slot)
    if slot then return true end
    if not public(unit, "string") then return false end
    if unit ~= "target" and unit ~= "focus" and unit ~= "targettarget" and not unit:match("^nameplate%d+$") then return false end
    local hostile = call(UnitCanAttack, "player", unit)
    local player = call(UnitIsPlayer, unit)
    return public(hostile, "boolean") and hostile and not (public(player, "boolean") and player)
end

local function castRemaining(unit, event, now)
    local getter = event == "UNIT_SPELLCAST_CHANNEL_START" and UnitChannelInfo or UnitCastingInfo
    if not getter then return end
    local ok, _, _, _, startAt, endAt = pcall(getter, unit)
    if ok and number(startAt) and number(endAt) and endAt > startAt and endAt / 1000 > now then
        return endAt / 1000 - now
    end
end

local function onSpellcast(event, unit, castGUID, spell)
    if not state then return end
    local now = GetTime()
    if event == "UNIT_SPELLCAST_CHANNEL_START" then
        local signal = squallSignal(unit, spell, now)
        if signal then
            if E:ChillhowlCast("squall", now, signal) then
                E.squallCast = { key = "live:squall", text = "拉人 / 暴风雪", spell = 1302882,
                    kind = "cast", untilAt = now + 10 }
                E.casts = {}
                refresh()
            end
            return
        end
    end
    local slot = bossSlot(unit)
    if E.profile then
        local known = number(spell) and spell > 0 and spell or nil
        local castID = public(castGUID, "string") and castGUID ~= "" and castGUID or nil
        if stopCast[event] and public(unit, "string") then E:ProfileStop(unit, castID, known) end
        if known and E.profile.skills[known] and profileUnit(unit, slot) then
            local starting = event == "UNIT_SPELLCAST_START" or event == "UNIT_SPELLCAST_CHANNEL_START"
            if starting or event == "UNIT_SPELLCAST_SUCCEEDED" then
                E:ProfileSignal(known, starting and "start" or "success", now, unit, castID,
                    starting and castRemaining(unit, event, now) or nil)
            end
            if slot then E.casts[slot] = nil end
            return
        end
    end
    if not slot then return end
    local key = state.chill and number(spell) and spellKeys[spell]
    if key == "smash" then
        if event == "UNIT_SPELLCAST_SUCCEEDED" then E:ChillhowlCast(key, now) end
    elseif key and key ~= "squall" and (event == "UNIT_SPELLCAST_START" or event == "UNIT_SPELLCAST_SUCCEEDED") then
        E:ChillhowlCast(key, now)
    end
    if stopCast[event] then E.casts[slot] = nil; return end
    if not startCast[event] then return end
    local channel = event:find("CHANNEL", 1, true) ~= nil
    if channel and E.squallCast then return end
    local getter = channel and UnitChannelInfo or UnitCastingInfo
    if not getter then return end
    local ok, name, _, icon, startAt, endAt = pcall(getter, unit)
    if not ok or public(name, "nil") then return end
    local row = { key = "cast:" .. slot, text = name, icon = icon, kind = "cast" }
    if number(startAt) and number(endAt) and endAt > startAt then
        row.duration, row.untilAt = (endAt - startAt) / 1000, endAt / 1000
    else
        row.durationObject = call(channel and UnitChannelDuration or UnitCastingDuration, unit)
        row.expireSafety = now + 120
    end
    E.casts[slot] = row
end

local function begin(id, name)
    demo, demoSignal = nil, nil
    id = number(id) and id or 0
    name = public(name, "string") and name or "首领战"
    E:Reset(id)
    local started = GetTime()
    state = { name = name, started = started, chill = id == 3491 or name == "Chillhowl" or name == "寒嚎" }
    local profile = A.BarrowProfiles[id]
    if state.chill then E:StartChillhowl(started)
    elseif profile then E:StartProfile(profile, started) end
    refresh()
end

local function clear()
    state, demo, demoSignal = nil, nil, nil
    E:Reset()
    refresh()
end

local timelineEvents = { ENCOUNTER_TIMELINE_EVENT_ADDED = true, ENCOUNTER_TIMELINE_EVENT_REMOVED = true,
    ENCOUNTER_TIMELINE_EVENT_STATE_CHANGED = true }

driver:SetScript("OnEvent", function(_, event, ...)
    if event == "ADDON_LOADED" then
        if ... == addon then
            local db = ForeverBossBarsDB
            if not public(db, "table") then db = {} end
            ForeverBossBarsDB, settings = db, db
            settings.unlocked = false
            view:Place(settings)
        end
        registerDBM()
    elseif event == "ENCOUNTER_START" then begin(...)
    elseif event == "ENCOUNTER_END" or event == "PLAYER_ENTERING_WORLD" then clear()
    elseif event == "PLAYER_REGEN_DISABLED" or event == "PLAYER_REGEN_ENABLED" then refresh()
    elseif timelineEvents[event] then
        if state then refresh() end
    else onSpellcast(event, ...)
    end
end)

for _, ev in ipairs({ "ADDON_LOADED", "ENCOUNTER_START", "ENCOUNTER_END", "PLAYER_ENTERING_WORLD",
    "PLAYER_REGEN_DISABLED", "PLAYER_REGEN_ENABLED", "UNIT_SPELLCAST_SUCCEEDED" }) do
    driver:RegisterEvent(ev)
end
for ev in pairs(startCast) do driver:RegisterEvent(ev) end
for ev in pairs(stopCast) do driver:RegisterEvent(ev) end
for ev in pairs(timelineEvents) do pcall(driver.RegisterEvent, driver, ev) end

local tick = 0
driver:SetScript("OnUpdate", function(_, dt)
    if not state and not demo then return end
    tick = tick + dt
    if tick < .10 then return end
    tick = 0
    refresh()
end)

SLASH_FOREVERBOSSBARS1 = "/fbb"
SlashCmdList.FOREVERBOSSBARS = function(msg)
    if not settings then return end
    local cmd, arg = msg:lower():match("^%s*(%S*)%s*(.-)%s*$")
    local scale = tonumber(arg)
    if cmd == "test" and not state then
        local id, profile = 3491, nil
        local resurgence = arg == "resurgence"
        if resurgence then
            id, profile = 3486, A.BarrowProfiles[3486]
        elseif arg ~= "" and arg ~= "3491" and arg ~= "chillhowl" then
            for key, value in pairs(A.BarrowProfiles) do
                if value.command == arg or key == scale then id, profile = key, value; break end
            end
            if not profile then
                announce("演示选项：chillhowl、tangleclaw、resurgence、khalith、sorrow、amethrax。")
                return
            end
        end
        E:Reset(id)
        local now = GetTime()
        demo = now + (resurgence and 70 or DEMO_DURATION)
        demoSignal = nil
        if resurgence then
            E:StartProfile(profile, now - 110)
            E:ProfileSignal(1302496, "success", now)
        elseif profile then
            E:StartProfile(profile, now)
            local first = E:ProfileTimers(now)[1]
            local skill = profile.skills[first.spell]
            demoSignal = { spell = first.spell, phase = skill.duration and "start" or "success",
                at = (first.first + first.ends) / 2 }
        else
            E:StartChillhowl(now)
        end
    elseif cmd == "stop" and not state then clear()
    elseif cmd == "move" then
        if state or (InCombatLockdown and InCombatLockdown()) then announce("脱战后再调整位置。")
        else settings.locked, settings.unlocked = false, true end
    elseif cmd == "lock" then
        settings.locked, settings.unlocked = true, false
    elseif cmd == "scale" and scale and scale >= .7 and scale <= 1.6 then
        settings.scale = scale
        view:Place(settings)
    elseif cmd == "sync" and state and state.chill then
        if E:ChillhowlCast("squall", GetTime(), "手动对齐") then announce("已手动对齐寒嚎本轮拉人。") end
    elseif cmd == "status" then
        announce("时间轴接口：" .. (availability() and "可查询" or "未启用/不可用") ..
            "；DBM：" .. (dbmHooked and "已连接" or "未加载") .. "。接口存在不代表本场提供事件。")
        if state and state.chill then announce("寒嚎本轮来源：" .. (E.lastSquallSource or "尚未识别拉人")) end
        if state and E.profile then announce(E.profile.name .. "：独立战报预警 + 可见读条，不读取其他插件。") end
    else
        announce("/fbb test [首领] 演示；/fbb move 移动；/fbb lock 锁定；/fbb scale 1.2 缩放；/fbb status 来源；/fbb sync 对齐寒嚎拉人。")
    end
    refresh()
end
