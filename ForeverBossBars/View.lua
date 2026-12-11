local _, A = ...

local WIDTH, TRACK, HEADER = 250, 294, 42
local ICON, LIMIT, GAP, INSET = 34, 7, 39, 10
local LOW, HIGH = 30, TRACK - 22
local LINE_X = -INSET - ICON / 2
local palette = {
    raid = { 1, .50, .39 }, move = { .42, .85, .78 }, tank = { .56, .73, 1 },
    cast = { 1, .73, .38 }, normal = { .86, .73, .52 },
}

local function texture(parent, layer, r, g, b, a)
    local t = parent:CreateTexture(nil, layer)
    t:SetColorTexture(r, g, b, a)
    return t
end

local function font(parent, template, r, g, b, outline)
    local t = parent:CreateFontString(nil, "OVERLAY", template)
    if outline then
        local path, size, flags = t:GetFont()
        if path and size and not (flags and flags:find("OUTLINE", 1, true)) then
            pcall(t.SetFont, t, path, size, flags and flags ~= "" and (flags .. ",OUTLINE") or "OUTLINE")
        end
    end
    t:SetTextColor(r, g, b)
    t:SetShadowColor(0, 0, 0, 1)
    t:SetShadowOffset(1, -1)
    return t
end

local root = CreateFrame("Frame", nil, UIParent)
root:SetSize(WIDTH, TRACK + HEADER)
root:SetFrameStrata("HIGH")
root:SetMovable(true)
root:SetClampedToScreen(true)
root:Hide()

local header = CreateFrame("Button", nil, root)
header:SetPoint("TOPLEFT")
header:SetPoint("TOPRIGHT")
header:SetHeight(HEADER)
header:RegisterForDrag("LeftButton")
local headerBack = texture(header, "BACKGROUND", .065, .088, .095, .94)
headerBack:SetAllPoints()
local headerLight = texture(header, "BORDER", .15, .19, .19, .66)
headerLight:SetPoint("TOPLEFT", 1, -1)
headerLight:SetPoint("TOPRIGHT", -1, -1)
headerLight:SetHeight(19)
local headerLine = texture(header, "ARTWORK", .69, .52, .28, .82)
headerLine:SetPoint("BOTTOMLEFT")
headerLine:SetPoint("BOTTOMRIGHT")
headerLine:SetHeight(1)
local crest = texture(header, "ARTWORK", .91, .73, .41, .96)
crest:SetSize(10, 10)
crest:SetRotation(math.pi / 4)
crest:SetPoint("LEFT", 13, 0)
local title = font(header, "GameFontHighlight", 1, .93, .80)
title:SetPoint("TOPLEFT", 35, -7)
title:SetWidth(WIDTH - 87)
title:SetMaxLines(1)
title:SetJustifyH("LEFT")
local subtitle = font(header, "GameFontHighlightSmall", .65, .76, .77)
subtitle:SetPoint("BOTTOMLEFT", 35, 7)
local grip = CreateFrame("Frame", nil, header)
grip:SetSize(48, 24)
grip:SetPoint("RIGHT", -7, 0)
local gripBack = texture(grip, "BACKGROUND", .32, .27, .17, .9)
gripBack:SetAllPoints()
gripBack:SetAlpha(.50)
for i = 0, 5 do
    local dot = texture(grip, "ARTWORK", .90, .74, .49, .96)
    dot:SetSize(2, 2)
    dot:SetPoint("LEFT", 6 + (i % 2) * 4, 4 - math.floor(i / 2) * 4)
end
local gripText = font(grip, "GameFontHighlightSmall", .96, .86, .67)
gripText:SetPoint("RIGHT", -4, 0)
gripText:SetText("拖动")
grip:Hide()

local spine = texture(root, "BORDER", .66, .52, .32, .55)
spine:SetWidth(1)
spine:SetPoint("BOTTOM", root, "BOTTOMRIGHT", LINE_X, 11)
spine:SetPoint("TOP", header, "BOTTOMRIGHT", LINE_X, -4)
for i = 1, 6 do
    local tick = texture(root, "BORDER", .70, .59, .40, .43)
    tick:SetSize(i == 3 and 10 or 6, 1)
    tick:SetPoint("CENTER", root, "BOTTOMRIGHT", LINE_X, LOW + i * 40)
end
local endpoint = texture(root, "ARTWORK", .94, .72, .38, .96)
endpoint:SetSize(7, 7)
endpoint:SetRotation(math.pi / 4)
endpoint:SetPoint("CENTER", spine, "BOTTOM")
local endpointLabel = font(root, "GameFontHighlightSmall", .82, .70, .50, true)
endpointLabel:SetPoint("RIGHT", endpoint, "LEFT", -15, 0)
endpointLabel:SetText("即将施放")
local idleHint = font(root, "GameFontHighlight", .86, .84, .73, true)
idleHint:SetPoint("CENTER", root, "CENTER", -8, -10)
idleHint:SetText("按住顶栏拖动\n松手自动保存位置")
idleHint:Hide()

local View = { root = root, header = header, rows = {}, dragEnabled = false }
A.View = View

local function restorePosition(settings)
    root:ClearAllPoints()
    root:SetScale(settings.scale or 1)
    root:SetPoint("CENTER", UIParent, "CENTER", settings.x or 260, settings.y or 130)
end

local function finishDrag()
    if not View.dragging then return end
    View.dragging = false
    root:StopMovingOrSizing()
    local x, y = root:GetCenter()
    local cx, cy = UIParent:GetCenter()
    local scale = root:GetEffectiveScale() / UIParent:GetEffectiveScale()
    if A.Number(x) and A.Number(y) and A.Number(cx) and A.Number(cy) and scale > 0 then
        View.settings.x, View.settings.y = x - cx / scale, y - cy / scale
    end
    restorePosition(View.settings)
end

function View:Place(settings)
    finishDrag()
    self.settings = settings
    restorePosition(settings)
end

function View:SetDragEnabled(enabled)
    if self.dragEnabled == enabled then return end
    if not enabled then finishDrag() end
    self.dragEnabled = enabled
    header:EnableMouse(enabled)
    grip:SetShown(enabled)
    if not enabled then gripBack:SetAlpha(.50) end
end

header:EnableMouse(false)
header:SetScript("OnEnter", function() if View.dragEnabled then gripBack:SetAlpha(.9) end end)
header:SetScript("OnLeave", function() gripBack:SetAlpha(.50) end)
header:SetScript("OnDragStart", function()
    if not View.settings or not View.dragEnabled or (InCombatLockdown and InCombatLockdown()) then return end
    View.dragging = true
    root:StartMoving()
end)
header:SetScript("OnDragStop", finishDrag)
root:SetScript("OnHide", finishDrag)

for i = 1, LIMIT do
    local row = CreateFrame("Frame", nil, root)
    row:SetSize(WIDTH - INSET * 2, ICON + 2)
    row.rim = texture(row, "BORDER", .76, .62, .37, .9)
    row.rim:SetSize(ICON + 2, ICON + 2)
    row.rim:SetPoint("RIGHT", 1, 0)
    row.halo = texture(row, "BACKGROUND", .90, .74, .49, .35)
    row.halo:SetSize(ICON + 4, ICON + 4)
    row.halo:SetPoint("CENTER", row.rim, "CENTER")
    row.halo:Hide()
    row.icon = row:CreateTexture(nil, "ARTWORK")
    row.icon:SetSize(ICON, ICON)
    row.icon:SetPoint("RIGHT")
    row.icon:SetTexCoord(.07, .93, .07, .93)
    local dim = texture(row, "OVERLAY", .008, .013, .018, .37)
    dim:SetAllPoints(row.icon)
    local overlay = CreateFrame("Frame", nil, row)
    overlay:SetAllPoints()
    row.time = font(overlay, "GameFontHighlightLarge", 1, 1, .95, true)
    row.time:SetPoint("CENTER", row.icon, "CENTER")
    row.name = font(overlay, "GameFontHighlight", 1, .98, .91, true)
    row.name:SetPoint("RIGHT", row.icon, "LEFT", -9, 0)
    row.name:SetWidth(WIDTH - ICON - INSET * 2 - 23)
    row.name:SetJustifyH("RIGHT")
    row.name:SetMaxLines(1)
    row.note = font(overlay, "GameFontHighlightSmall", .91, .78, .56, true)
    row.note:SetPoint("TOPRIGHT", row.name, "BOTTOMRIGHT", 0, -1)
    row:Hide()
    View.rows[i] = row
end

local function safeSet(widget, method, value, fallback)
    if A.Readable(value, "nil") or not pcall(widget[method], widget, value) then
        widget[method](widget, fallback)
    end
end

local function iconFor(v)
    if not A.Readable(v.icon, "nil") then return v.icon end
    if A.Number(v.spell) and C_Spell and C_Spell.GetSpellTexture then
        return C_Spell.GetSpellTexture(v.spell)
    end
end

local function remaining(v, now)
    if v.ends then return math.max(0, v.first - (v.paused or now)) end
    if A.Number(v.remaining) then return math.max(0, v.remaining) end
end

-- Spend more space on the final 15 seconds, without pushing the next cycle off the rail.
local function distance(seconds)
    return math.min(15, seconds) * 8 + math.min(40, math.max(0, seconds - 15)) * 2.3
end

local function layout(entries)
    local n, hidden = #entries, false
    for _, item in ipairs(entries) do
        if not item.live and item.left == nil then hidden = true end
    end
    local y = LOW - GAP
    for i, item in ipairs(entries) do
        local wanted
        if item.live then wanted = LOW
        elseif hidden then wanted = LOW + (i - 1) * GAP
        else wanted = LOW + distance(item.left) end
        local ceiling = HIGH - (n - i) * GAP
        item.y = math.min(ceiling, math.max(y + GAP, wanted))
        y = item.y
    end
    return hidden
end

local function carryPositions(view, entries)
    local previous = {}
    for i = 1, view.count or 0 do
        local row = view.rows[i]
        previous[row.key] = row.current
    end
    local y = LOW - GAP
    for i, item in ipairs(entries) do
        item.key = item.v.key or item.v
        -- Keep a surviving skill's position across slot changes, clamping to preserve the gap.
        local ceiling = HIGH - (#entries - i) * GAP
        item.current = math.min(ceiling, math.max(y + GAP, previous[item.key] or item.y))
        y = item.current
    end
end

local function numberText(seconds)
    if seconds >= 100 then return "99+" end
    if seconds > 0 and seconds < 1 then return ("%.1f"):format(seconds) end
    return ("%d"):format(math.ceil(seconds))
end

local function render(row, item, now)
    local v, left = item.v, item.left
    local color = palette[v.kind] or palette.normal
    local highlight = item.live or (not v.paused and left ~= nil and left <= 3)
    row.rim:SetColorTexture(color[1], color[2], color[3], highlight and 1 or .72)
    row.halo:SetColorTexture(color[1], color[2], color[3], .34)
    row.halo:SetShown(highlight)
    row.time:SetTextColor(1, highlight and .89 or 1, highlight and .66 or .95)
    local note
    if item.live then note = v.note or "施放中"
    elseif v.approximate and v.ends then
        local upper = math.ceil(math.max(0, v.ends - (v.paused or now)))
        note = left > 0 and ("%d–%d 秒"):format(math.ceil(left), upper) or ("窗口剩 %d 秒"):format(upper)
    elseif v.paused then note = "暂停" end
    row.note:SetText(note or "")
    if item.live then row.note:SetTextColor(color[1], color[2], color[3])
    else row.note:SetTextColor(.91, .78, .56) end
    row.name:ClearAllPoints()
    row.name:SetPoint("RIGHT", row.icon, "LEFT", -9, note and 5 or 0)
    if v.notice then row.time:SetText("!")
    elseif left then row.time:SetText(numberText(left))
    elseif not A.Readable(v.remaining, "nil") then
        if not pcall(row.time.SetFormattedText, row.time, "%.0f", v.remaining) then row.time:SetText("…") end
    else row.time:SetText("…") end
    safeSet(row.name, "SetText", v.text, "首领技能")
    safeSet(row.icon, "SetTexture", iconFor(v), 134400)

    row.key, row.y, row.current = item.key, item.y, item.current
    row:ClearAllPoints()
    row:SetPoint("RIGHT", root, "BOTTOMRIGHT", -INSET, row.current)
    row:Show()
end

root:SetScript("OnUpdate", function(_, dt)
    if not View.count then return end
    local blend = 1 - math.exp(-18 * dt)
    for i = 1, View.count do
        local row = View.rows[i]
        row.current = row.current + (row.y - row.current) * blend
        row:ClearAllPoints()
        row:SetPoint("RIGHT", root, "BOTTOMRIGHT", -INSET, row.current)
    end
end)

function View:Render(name, source, timers, casts, now, show, canDrag)
    self:SetDragEnabled(show and canDrag == true and not (InCombatLockdown and InCombatLockdown()) or false)
    if not show then root:Hide(); self.count = nil; return end
    local entries = {}
    local function append(rows, live)
        for _, v in ipairs(rows) do
            if #entries >= LIMIT then break end
            entries[#entries + 1] = { v = v, live = live, left = remaining(v, now) }
        end
    end
    append(casts, true)
    append(timers, false)
    local hidden = layout(entries)
    carryPositions(self, entries)
    title:SetText(name)
    subtitle:SetText(hidden and "按技能顺序" or source)
    local status = source == "演示" and palette.move or source == "首领读条" and palette.cast or palette.normal
    subtitle:SetTextColor(status[1], status[2], status[3])
    idleHint:SetShown(source == "拖动定位")
    endpointLabel:SetShown(#entries > 0)
    self.count = #entries
    for i, row in ipairs(self.rows) do
        if entries[i] then render(row, entries[i], now) else row.key = nil; row:Hide() end
    end
    root:Show()
end
