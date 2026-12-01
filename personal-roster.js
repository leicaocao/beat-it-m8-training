(() => {
  const storageKey = 'beat-it-m8-personal-tasks-v2';
  const legacyKey = 'beat-it-m8-personal-tasks-v1';
  const p2Revision = 3;
  const format = 'beat-it-m8-roster';
  const version = 1;
  const memberId = /^[A-Za-z0-9_-]{1,64}$/;
  const controlCharacters = /[\x00-\x1f\x7f]/;
  const assignmentOptions = {
    role: { label: '岗位', values: ['', 'tank', 'healer', 'melee', 'ranged'] },
    team: { label: '团队小队', values: ['', '1', '2', '3', '4'] },
    side: { label: 'P2 分路', values: ['', 'west', 'east'] },
    upper: { label: 'P2 通道 1', values: ['', 'none', 'large', '1', '2', '3', '4', '5', '6', '7', '8'] },
    pickupBatch: { label: 'P2 搬蛋批次', values: ['', '1', '2', '3'] },
    lower: { label: 'P2 通道 2', values: ['', 'none', 'large'] },
    kick: { label: 'P2 打断', values: ['', 'none', 'small-1', 'small-2', 'small-3', 'large-1', 'large-2', 'large-3', 'backup'] },
    relay: { label: 'P2.5 接力', values: ['', 'none', '1', '2', '3'] }
  };
  // 11 月 26 日战报的团员与职业，蛋号按团内战术表拟定。
  const p2Draft = {
    west: [
      ['喃星丶', 'melee', '1', 'none', 'Rogue'],
      ['仇恨之书', 'tank', '2', 'large', 'DeathKnight', 'NB'],
      ['喵谛斯', 'ranged', '3', 'none', 'Mage', '苏老师'],
      ['苍牙烈', 'melee', '4', 'none', 'DeathKnight'],
      ['詹姆斯悟空', 'melee', '5', 'none', 'Warrior', '悟空'],
      ['凌雪舞', 'melee', '6', 'none', 'Rogue', '++'],
      ['王图图', 'healer', 'none', 'none', 'Evoker'],
      ['青眼白龙', 'healer', 'large', 'none', 'Shaman', '二花'],
      ['玛薇卡', 'ranged', 'none', 'none', 'Evoker'],
      ['山大王', 'ranged', '7', 'none', 'Hunter']
    ],
    east: [
      ['流口水的兔子', 'ranged', '1', 'none', 'Warlock', '兔子'],
      ['焱喵', 'tank', '2', 'large', 'DemonHunter'],
      ['风很温柔', 'ranged', '3', 'none', 'Mage'],
      ['这是好事儿啊', 'melee', '4', 'none', 'Paladin'],
      ['王无敌', 'melee', '5', 'none', 'DeathKnight'],
      ['神人', 'ranged', '6', 'none', 'Warlock'],
      ['抹茶星冰乐', 'healer', 'none', 'none', 'Priest'],
      ['守望梦境', 'ranged', '8', 'none', 'Druid', '守望'],
      ['敖兔', 'healer', 'large', 'none', 'Evoker'],
      ['冰封精灵', 'ranged', '7', 'none', 'Hunter']
    ]
  };
  const p2Names = new Map();
  const p2Classes = new Map();
  for (const [name, , , , playerClass, alias] of Object.values(p2Draft).flat()) {
    p2Classes.set(name, playerClass);
    if (alias) p2Names.set(alias, name);
  }
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const normalizeName = name => name.normalize('NFKC').toLowerCase();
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
    return decodeRoster(document, slots);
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

  function addP2Draft(members) {
    const memberByName = new Map([...members.values()].map(member => [normalizeName(member.name), member]));
    let nextId = 1;
    for (const [side, entries] of Object.entries(p2Draft)) {
      for (const [name, role, upper, lower, , alias] of entries) {
        let member = memberByName.get(normalizeName(name)) || (alias && memberByName.get(normalizeName(alias)));
        if (!member) {
          while (members.has(`p2-member-${nextId}`)) nextId++;
          const id = `p2-member-${nextId++}`;
          member = { id, name, slotId: '', ...legacyAssignments(null, role) };
          members.set(id, member);
        }
        member.role ||= role;
        Object.assign(member, { side, upper, lower });
      }
    }
  }

  function freeDraftDoorwayHealers(members) {
    const byName = new Map([...members.values()].map(member => [member.name, member]));
    for (const [side, healerName, carrierName] of [
      ['west', '王图图', '山大王'], ['east', '抹茶星冰乐', '冰封精灵']
    ]) {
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
    for (const [side, tankName, previousName] of [
      ['west', '仇恨之书', '喃星丶'], ['east', '焱喵', '这是好事儿啊']
    ]) {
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
    const saved = parseStorage(stored);
    let members;
    let selected;
    try {
      members = decodeRoster(saved, slots);
      selected = members.has(saved.selected) ? saved.selected : '';
    } catch {
      ({ members, selected } = migrate(slots, parseStorage(readStorage(legacyKey))));
    }

    const fromDraft = saved.p2Initialized
      ? saved.fromP2Draft === true
      : ![...members.values()].some(member => member.side || member.upper || member.lower);
    if (!saved.p2Initialized && fromDraft) addP2Draft(members);
    if (saved.p2Initialized && fromDraft && !saved.p2Revision) freeDraftDoorwayHealers(members);
    const updateP2 = (saved.p2Revision ?? 0) < p2Revision;
    if (saved.p2Initialized && fromDraft && updateP2) moveDraftNearEggsToTanks(members);

    function save(id, fromP2Draft = fromDraft) {
      try {
        const data = documentFor(members);
        decodeRoster(data, slots);
        localStorage.setItem(storageKey, JSON.stringify({
          ...data, selected: members.has(id) ? id : '', p2Initialized: true, p2Revision, fromP2Draft
        }));
        return true;
      } catch { return false; }
    }

    if (!saved.p2Initialized || updateP2) save(selected);
    return { members, selected, save, fromDraft };
  }

  window.M8PersonalRoster = {
    load, parseFile, serialize, sideForTeam,
    p2Identity(name) {
      const displayName = p2Names.get(name) ?? name;
      return { name: displayName, playerClass: p2Classes.get(displayName) };
    }
  };
})();
