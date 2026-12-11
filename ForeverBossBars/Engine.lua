local _, A = ...

local E = {}
A.Engine = E

function A.Readable(v, kind)
    if issecretvalue and issecretvalue(v) then return false end
    if kind == "table" and issecrettable and type(v) == "table" and issecrettable(v) then return false end
    return type(v) == kind
end

function A.Number(v)
    return A.Readable(v, "number") and v == v and math.abs(v) < math.huge
end

local scripts = {
    slam = { "首轮拍坦", 1302623, "tank" },
    spike = { "首轮地刺", 1302987, "raid" },
    snow = { "雪球读条", 1302766, "move" },
    squall = { "拉人 / 暴风雪", 1302882, "raid" },
    smash = { "砸地落下", 1304936, "raid" },
}

function E.New()
    local engine = setmetatable({}, { __index = E })
    engine:Reset()
    return engine
end

function E:Reset(id)
    self.id = id
    self.lastSquall = nil
    self.lastSquallSource = nil
    self.squallCast = nil
    self.forecasts, self.dbm, self.casts = {}, {}, {}
    self.profile, self.profileRows, self.profileLive, self.profileSeen = nil, {}, {}, {}
    self.profileAnchors = {}
end

function E:Window(key, t, first, last, text)
    local v = scripts[key]
    self.forecasts[key] = {
        key = "wcl:" .. key, text = text or v[1], spell = v[2], kind = v[3], source = "WCL", started = t,
        first = t + first, ends = t + last, approximate = true,
    }
end

function E:StartChillhowl(now)
    self:Window("slam", now, 8, 9.5)
    self:Window("spike", now, 10, 13)
    self:Window("snow", now, 15, 17, "首颗雪球读条")
    self:Window("squall", now, 30, 46, "首轮拉人 / 暴风雪")
end

function E:ChillhowlCast(key, now, source)
    if key == "squall" then
        -- Duplicate unit tokens can report the same channel start.
        if self.lastSquall and now - self.lastSquall < 20 then return false end
        self.lastSquall = now
        self.lastSquallSource = source
        self:Window("smash", now, 10.8, 11.5)
        self:Window("snow", now, 18, 24)
        self:Window("squall", now, 50, 52)
    elseif key and self.forecasts[key] then
        self.forecasts[key] = nil
    end
    return true
end

local function profileWindow(spell, skill, base, window, index)
    return { key = "barrow:" .. spell .. ":" .. index, spell = spell, text = skill.text, kind = skill.kind,
        started = base, first = base + window[1], ends = base + window[2], approximate = true }
end

function E:StartProfile(profile, now)
    self.profile = profile
    for spell, skill in pairs(profile.skills) do
        local rows = {}
        for index, window in ipairs(skill.windows or {}) do
            rows[index] = profileWindow(spell, skill, now, window, index)
        end
        self.profileRows[spell] = rows
    end
end

function E:ProfileTimers(now)
    local result = {}
    -- Only show the next occurrence of each spell; multiple rounds would crowd the rail.
    for _, rows in pairs(self.profileRows) do
        while rows[1] and rows[1].ends <= now do table.remove(rows, 1) end
        local row = rows[1]
        if row and (row.anchored or row.first <= now + 55) then result[#result + 1] = row end
    end
    table.sort(result, function(a, b)
        if a.first == b.first then return a.spell < b.spell end
        return a.first < b.first
    end)
    return result
end

function E:ProfileSignal(spell, phase, now, unit, castID, remaining)
    local skill = self.profile.skills[spell]
    local followup = self.profile.followups and self.profile.followups[spell]
    if followup and (phase ~= "success" or self.profileAnchors[spell]) then return end
    local last = self.profileSeen[spell]
    if last then
        local elapsed = now - last.at
        if (castID and last.castID == castID) or elapsed < .5 then return end
        if phase == "success" and last.phase == "start" and elapsed <= last.duration + 1 then return end
    end

    local casting = phase == "start"
    local castDuration = casting and (remaining or skill.duration) or nil
    local duration = castDuration or 3
    self.profileSeen[spell] = { at = now, phase = phase, castID = castID, duration = duration or 0 }
    local rows = self.profileRows[spell]
    local estimatedStart = now - (not casting and skill.duration or 0)
    for i, row in ipairs(rows) do
        if (row.anchored and estimatedStart > row.started) or
            (estimatedStart >= row.first - 1.5 and estimatedStart <= row.ends + 1.5) then
            table.remove(rows, i)
            break
        end
    end
    if casting and skill.repeatWindow then
        self.profileRows[spell] = { profileWindow(spell, skill, now, skill.repeatWindow, "next") }
    end
    if followup then
        local nextSpell = followup.spell
        local row = profileWindow(nextSpell, self.profile.skills[nextSpell], now, followup.window, "after:" .. spell)
        row.text, row.anchored = followup.text, true
        self.profileAnchors[spell] = true
        self.profileRows[nextSpell] = { row }
    end
    local note = casting and (remaining and "施放中" or castDuration and "读条 · 约" or "开始施放") or "已施放"
    self.profileLive[spell] = { key = "barrow-live:" .. spell, spell = spell, text = skill.text,
        kind = skill.kind, untilAt = now + duration, note = note, notice = not castDuration, unit = unit, castID = castID }
end

function E:ProfileStop(unit, castID, spell)
    for id, row in pairs(self.profileLive) do
        if not row.notice and (not spell or spell == id) and
            ((castID and row.castID == castID) or (row.unit == unit and (not castID or not row.castID))) then
            self.profileLive[id] = nil
        end
    end
end

function E:ProfileCasts(now)
    local result = {}
    for spell, row in pairs(self.profileLive) do
        if row.untilAt <= now then self.profileLive[spell] = nil
        else
            row.remaining = row.untilAt - now
            result[#result + 1] = row
        end
    end
    table.sort(result, function(a, b)
        if a.untilAt == b.untilAt then return a.spell < b.spell end
        return a.untilAt < b.untilAt
    end)
    return result
end

function E:DBMBegin(id, label, now, secs, icon, spell, kind, latest)
    if not A.Readable(id, "string") or not A.Number(secs) or secs <= 0 then return end
    local finish = A.Number(latest) and math.max(latest, secs) or secs
    self.dbm[id] = { key = "dbm:" .. id, text = label, icon = icon, spell = spell, kind = kind, source = "DBM",
        started = now, first = now + secs, ends = now + finish, approximate = finish > secs }
end

function E:DBMUpdate(id, now, elapsed, total)
    local row = A.Readable(id, "string") and self.dbm[id]
    if not row or not A.Number(elapsed) or not A.Number(total) or total <= 0 then return end
    local at = row.paused or now
    local width = row.ends - row.first
    row.started = at - math.max(0, elapsed)
    row.first = row.started + total
    row.ends = row.first + width
end

function E:DBMPause(id, now, paused)
    local row = A.Readable(id, "string") and self.dbm[id]
    if not row then return end
    if paused then
        row.paused = row.paused or now
    elseif row.paused then
        local shift = now - row.paused
        row.started, row.first, row.ends = row.started + shift, row.first + shift, row.ends + shift
        row.paused = nil
    end
end

function E.Rows(rows, now)
    local result = {}
    for id, row in pairs(rows) do
        if row.ends and row.ends <= (row.paused or now) then
            rows[id] = nil
        else
            result[#result + 1] = row
        end
    end
    table.sort(result, function(a, b)
        return (a.first - (a.paused or now)) < (b.first - (b.paused or now))
    end)
    return result
end

