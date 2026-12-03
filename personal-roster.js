(() => {
  const storageKey = 'beat-it-m8-personal-tasks-v2';
  const migrationBackupKey = storageKey + '-before-p2-lineup';
  const legacyKey = 'beat-it-m8-personal-tasks-v1';
  const p2Revision = 3;
  const format = 'beat-it-m8-roster';
  const version = 1;
  const memberId = /^[A-Za-z0-9_-]{1,64}$/;
  const controlCharacters = /[\x00-\x1f\x7f]/;
  const classes = Object.freeze({
    DeathKnight: '死亡骑士', DemonHunter: '恶魔猎手', Druid: '德鲁伊', Evoker: '唤魔师',
    Hunter: '猎人', Mage: '法师', Monk: '武僧', Paladin: '圣骑士', Priest: '牧师',
    Rogue: '潜行者', Shaman: '萨满祭司', Warlock: '术士', Warrior: '战士'
  });
  const classByIcon = new Map([
    ...Object.keys(classes).map(key => ['class-' + key.toLowerCase(), key]),
    ['spec-blood-dk', 'DeathKnight'], ['spec-vengeance-dh', 'DemonHunter'],
    ['spec-restoration-shaman', 'Shaman'], ['spec-arcane-mage', 'Mage'],
    ['spec-arms-warrior', 'Warrior'], ['spec-augmentation-evoker', 'Evoker']
  ]);
  const assignmentOptions = {
    role: { label: '岗位', values: ['', 'tank', 'healer', 'melee', 'ranged'] },
    classKey: { label: '职业', values: ['', ...Object.keys(classes)] },
    p1Soak: { label: 'P1 分摊组', values: ['', 'soak-1', 'soak-2'] },
    team: { label: '团队小队', values: ['', '1', '2', '3', '4'] },
    side: { label: 'P2 分路', values: ['', 'west', 'east'] },
    p2Status: { label: 'P2 出战状态', values: ['', 'bench'] },
    upper: { label: 'P2 通道 1', values: ['', 'none', 'large', '1', '2', '3', '4', '5', '6', '7', '8'] },
    pickupBatch: { label: 'P2 搬蛋批次', values: ['', '1', '2', '3'] },
    lower: { label: 'P2 通道 2', values: ['', 'none', 'large'] },
    kick: { label: 'P2 打断', values: ['', 'none', 'small-1', 'small-2', 'small-3', 'large-1', 'large-2', 'large-3', 'backup'] },
    relay: { label: 'P2.5 接力', values: ['', 'none', '1', '2', '3'] }
  };
  const p2Draft = window.M8_P2_ROSTER_DRAFT ?? {};
  const normalizeName = name => name.normalize('NFKC').toLowerCase();
  const flexName = '小兰';
  const flexLegacyName = '神人';
  const flexSpecs = [
    { id: 266, label: '恶魔学识', role: 'ranged', playerClass: 'Warlock' },
    { id: 65, label: '神圣', role: 'healer', playerClass: 'Paladin' }
  ];
  const p2Names = new Map();
  const p2Classes = new Map();
  const p2Specs = new Map();
  for (const [name, role, , , playerClass, alias, spec] of Object.values(p2Draft).flat()) {
    p2Classes.set(name, playerClass);
    if (alias) p2Names.set(alias, name);
    if (spec) {
      const [id, label] = spec;
      const record = { id, label, role, playerClass };
      for (const key of [name, alias].filter(Boolean)) p2Specs.set(normalizeName(key), record);
    }
  }
  for (const [name, spec] of Object.entries(window.M8_PUBLISHED_ROSTER_SPECS ?? {})) {
    p2Specs.set(normalizeName(name), spec);
  }
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const normalizeAssignment = (field, value) =>
    field === 'lower' && (value === 'wall' || value === 'water') ? 'none' : value;
  const teamSides = new Map([['1', 'west'], ['2', 'west'], ['3', 'east'], ['4', 'east']]);
  const sideForTeam = team => teamSides.get(team) ?? '';

  function resolveTeamSide(team, side, name) {
    const teamSide = sideForTeam(team);
    if (teamSide && side && teamSide !== side) {
      throw new Error(`${name}的 P2 分路与第 ${team} 队不一致。1/2 队走西侧，3/4 队走东侧。`);
    }
    return teamSide || side;
  }

  function classFor(member, slots) {
    return Object.hasOwn(classes, member.classKey) ? member.classKey : classByIcon.get(slots.get(member.slotId)?.icon) || '';
  }

  function renameLegacyMember(members, slots) {
    const roster = [...members.values()];
    if (roster.some(unit => normalizeName(unit.name) === flexName)) return false;
    const unit = roster.find(unit => normalizeName(unit.name) === flexLegacyName);
    if (!unit || !['', 'Warlock'].includes(classFor(unit, slots)) || !['', 'ranged'].includes(unit.role)) return false;
    unit.name = flexName;
    unit.classKey ||= 'Warlock';
    unit.role ||= 'ranged';
    return true;
  }

  function flexSpecFor(member, slots) {
    if (normalizeName(member.name) !== flexName) return null;
    return flexSpecs.find(spec => spec.playerClass === classFor(member, slots) && spec.role === member.role) ?? null;
  }

  function nextFlexSpec(member, slots) {
    const current = flexSpecFor(member, slots);
    return current ? flexSpecs.find(spec => spec !== current) : null;
  }

  function p2SpecFor(member, slots) {
    const spec = flexSpecFor(member, slots) ?? p2Specs.get(normalizeName(member.name));
    if (spec?.playerClass === classFor(member, slots) && (!member.role || spec.role === member.role)) return spec;
    return null;
  }

  function decodeRoster(data, slots) {
    if (!isObject(data) || data.format !== format || data.version !== version || !Array.isArray(data.members)) {
      throw new Error('请导入 M8 战术工作台导出的名单。');
    }
    const members = new Map();
    const names = new Set();
    const occupiedSlots = new Set();
    for (const [index, entry] of data.members.entries()) {
      const label = `第 ${index + 1} 个角色`;
      if (!isObject(entry) || typeof entry.id !== 'string' || !memberId.test(entry.id)) {
        throw new Error(`${label}的编号无效。`);
      }
      const name = typeof entry.name === 'string' ? entry.name.trim() : '';
      if (!name || name.length > 24 || controlCharacters.test(name)) throw new Error(`${label}的名字无效。`);
      const nameKey = normalizeName(name);
      if (members.has(entry.id) || names.has(nameKey)) throw new Error(`名单中有重复角色（${name}）。`);
      const slotId = entry.slotId === undefined ? '' : entry.slotId;
      if (slotId !== '' && !slots.has(slotId)) throw new Error(`${name}的 P1 站位无效。`);
      if (slotId && occupiedSlots.has(slotId)) throw new Error(`${name}的 P1 站位已由另一角色占用。`);
      const assignments = {};
      for (const [field, { label: fieldLabel, values }] of Object.entries(assignmentOptions)) {
        const value = normalizeAssignment(field, entry[field] === undefined ? '' : entry[field]);
        if (!values.includes(value)) throw new Error(`${name}的${fieldLabel}无效。`);
        assignments[field] = value;
      }
      assignments.side = resolveTeamSide(assignments.team, assignments.side, name);
      if (assignments.side === 'west' && assignments.upper === '8') {
        throw new Error(`${name}的西侧通道 1 蛋号应为 1–7。`);
      }
      members.set(entry.id, { id: entry.id, name, slotId, ...assignments });
      names.add(nameKey);
      if (slotId) occupiedSlots.add(slotId);
    }
    return members;
  }

  function documentFor(members) {
    const assignments = Object.keys(assignmentOptions);
    return {
      format, version,
      members: [...members.values()].map(({ id, name, slotId = '', ...values }) => ({
        id, name, slotId,
        ...Object.fromEntries(assignments.map(field => [field, values[field] ?? ''])),
        side: resolveTeamSide(values.team, values.side ?? '', name)
      }))
    };
  }

  function serialize(members) {
    return JSON.stringify(documentFor(members), null, 2);
  }

  function parseFile(text, slots) {
    let document;
    try { document = JSON.parse(text); }
    catch { throw new Error('无法读取名单文件。请检查文件格式。'); }
    const members = decodeRoster(document, slots);
    renameLegacyMember(members, slots);
    return members;
  }

  function readStorage(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  function parseStorage(text) {
    try {
      const data = JSON.parse(text);
      return isObject(data) ? data : {};
    } catch { return {}; }
  }

  function legacyAssignments(values, role = '') {
    const assignments = Object.fromEntries(Object.keys(assignmentOptions).map(field => [field, '']));
    assignments.role = role === 'flex' ? 'ranged' : role;
    if (isObject(values)) {
      for (const [field, { values: choices }] of Object.entries(assignmentOptions)) {
        const value = normalizeAssignment(field, values[field]);
        if (choices.includes(value)) assignments[field] = value;
      }
    }
    const teamSide = sideForTeam(assignments.team);
    if (teamSide && assignments.side && assignments.side !== teamSide) assignments.team = '';
    else assignments.side ||= teamSide;
    if (assignments.side === 'west' && assignments.upper === '8') {
      assignments.upper = '';
      assignments.pickupBatch = '';
    }
    return assignments;
  }

  function migrate(slots, legacy) {
    const selections = isObject(legacy.selections) ? legacy.selections : {};
    const members = new Map([...slots].map(([id, unit]) => [id, {
      id, name: unit.name, slotId: id, ...legacyAssignments(selections[id], unit.role)
    }]));
    const idsByName = new Map([...members.values()].map(member => [normalizeName(member.name), member.id]));
    const profiles = Object.entries(selections).filter(([key]) => key.startsWith('other:'));
    const current = typeof legacy.customName === 'string' ? `other:${legacy.customName}` : 'other:';
    if (current.length > 6 && !Object.hasOwn(selections, current)) profiles.push([current, {}]);
    let selected = members.has(legacy.member) ? legacy.member : '';
    let nextMember = 1;
    for (const [key, values] of profiles) {
      const recorded = legacyAssignments(values);
      const name = key.slice(6).trim() || (Object.values(recorded).some(Boolean) ? '其他团员' : '');
      if (!name || name.length > 24 || controlCharacters.test(name)) continue;
      const nameKey = normalizeName(name);
      let id = idsByName.get(nameKey);
      if (!id) {
        while (members.has(`member-${nextMember}`)) nextMember++;
        id = `member-${nextMember++}`;
        members.set(id, { id, name, slotId: '', ...recorded });
        idsByName.set(nameKey, id);
      } else if (slots.has(id) && !Object.hasOwn(selections, id) && isObject(values)) {
        Object.assign(members.get(id), legacyAssignments(values, members.get(id).role));
      } else if (!slots.has(id) && key === current && Object.hasOwn(selections, key)) {
        Object.assign(members.get(id), { name, ...recorded });
      }
      if (legacy.member === 'other' && key === current) selected = id;
    }
    return { members, selected };
  }

  function seedPublishedP1(members, slots, published) {
    if (!published) return false;
    let defaults;
    try { defaults = decodeRoster(published, slots); }
    catch { return false; }
    renameLegacyMember(defaults, slots);
    if ([...members.values()].some(member => member.p1Soak)) return true;

    const byName = new Map([...members.values()].map(member => [normalizeName(member.name), member]));
    for (const preset of defaults.values()) {
      if (!preset.p1Soak) continue;
      const current = byName.get(normalizeName(preset.name));
      if (current) {
        if (current.slotId === preset.slotId) {
          current.p1Soak = preset.p1Soak;
          current.classKey ||= preset.classKey;
        }
      } else if (!preset.slotId) {
        let id = preset.id;
        for (let suffix = 2; members.has(id); suffix++) id = `${preset.id.slice(0, 52)}-${suffix}`;
        members.set(id, { ...preset, id });
      }
    }
    return true;
  }

  function addP2Draft(members) {
    const memberByName = new Map([...members.values()].map(member => [normalizeName(member.name), member]));
    let nextId = 1;
    for (const [side, entries] of Object.entries(p2Draft)) {
      for (const [name, role, upper, lower, classKey, alias] of entries) {
        let member = memberByName.get(normalizeName(name)) || (alias && memberByName.get(normalizeName(alias)));
        if (!member) {
          while (members.has(`p2-member-${nextId}`)) nextId++;
          const id = `p2-member-${nextId++}`;
          member = { id, name, slotId: '', ...legacyAssignments(null, role) };
          members.set(id, member);
        }
        member.role ||= role;
        member.classKey ||= classKey;
        Object.assign(member, { side, upper, lower });
      }
    }
  }

  function freeDraftDoorwayHealers(members) {
    const byName = new Map([...members.values()].map(member => [member.name, member]));
    for (const [side, healerName, carrierName] of window.M8_P2_ROSTER_MIGRATIONS?.doorway ?? []) {
      const healer = byName.get(healerName);
      const carrier = byName.get(carrierName);
      if (healer?.side === side && healer.role === 'healer' && healer.upper === '7' &&
          carrier?.side === side && carrier.role === 'ranged' && carrier.upper === 'none') {
        healer.upper = 'none';
        carrier.upper = '7';
      }
    }
  }

  function moveDraftNearEggsToTanks(members) {
    const roster = [...members.values()];
    for (const [side, tankName, previousName] of window.M8_P2_ROSTER_MIGRATIONS?.nearEggs ?? []) {
      const carriers = roster.filter(member => member.side === side && member.lower === 'large');
      const [previous] = carriers;
      if (carriers.length !== 1 || previous.name !== previousName) continue;
      const tank = roster.find(member => member.side === side && member.role === 'tank' &&
        (p2Names.get(member.name) ?? member.name) === tankName);
      if (!tank || tank.upper === 'large') continue;
      previous.lower = 'none';
      tank.lower = 'large';
    }
  }

  function load(slots) {
    const stored = readStorage(storageKey);
    const legacy = readStorage(legacyKey);
    const saved = parseStorage(stored);
    let members;
    let selected;
    try {
      members = decodeRoster(saved, slots);
      selected = members.has(saved.selected) ? saved.selected : '';
    } catch {
      const published = stored === null && legacy === null ? publishedRoster(slots) : null;
      if (published) {
        members = published;
        selected = '';
      } else ({ members, selected } = migrate(slots, parseStorage(legacy)));
    }
    const renamed = renameLegacyMember(members, slots);
    const alreadySeeded = saved.publishedP1Seeded === true;
    const seededNow = !alreadySeeded && seedPublishedP1(members, slots, window.M8_PUBLISHED_P1_ROSTER);

    const fromDraft = Object.keys(p2Draft).length > 0 && (saved.p2Initialized
      ? saved.fromP2Draft === true
      : members.size <= slots.size && ![...members.values()].some(member => member.side || member.upper || member.lower));
    if (!saved.p2Initialized && fromDraft) addP2Draft(members);
    if (saved.p2Initialized && fromDraft && !saved.p2Revision) freeDraftDoorwayHealers(members);
    const updateP2 = (saved.p2Revision ?? 0) < p2Revision;
    if (saved.p2Initialized && fromDraft && updateP2) moveDraftNearEggsToTanks(members);
    const changesOldEggs = Array.isArray(saved.members) && saved.members.some(entry =>
      entry?.lower === 'wall' || entry?.lower === 'water');

    function save(id, fromP2Draft = fromDraft) {
      try {
        const data = documentFor(members);
        decodeRoster(data, slots);
        const record = { ...data, selected: members.has(id) ? id : '', p2Initialized: true, p2Revision, fromP2Draft };
        if (alreadySeeded || seededNow) record.publishedP1Seeded = true;
        if (changesOldEggs && !readStorage(migrationBackupKey)) localStorage.setItem(migrationBackupKey, stored);
        localStorage.setItem(storageKey, JSON.stringify(record));
        return true;
      } catch { return false; }
    }

    if (stored === null || renamed || seededNow || !saved.p2Initialized || updateP2) save(selected);
    return { members, selected, save, fromDraft };
  }

  function publishedRoster(slots) {
    try { return decodeRoster(window.M8_PUBLISHED_ROSTER, slots); }
    catch { return null; }
  }

  window.M8PersonalRoster = {
    load, parseFile, serialize, classes, classFor, p2SpecFor, nextFlexSpec, sideForTeam, publishedRoster,
    p2Identity(name) {
      const displayName = p2Names.get(name) ?? name;
      return { name: displayName, playerClass: p2Classes.get(displayName) };
    }
  };
})();
