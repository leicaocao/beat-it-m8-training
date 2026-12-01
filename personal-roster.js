(() => {
  const storageKey = 'beat-it-m8-personal-tasks-v2';
  const legacyKey = 'beat-it-m8-personal-tasks-v1';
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
    side: { label: 'P2 分路', values: ['', 'west', 'east'] },
    upper: { label: 'P2 通道 1', values: ['', 'none', 'large', '1', '2', '3', '4', '5', '6', '7', '8'] },
    lower: { label: 'P2 通道 2', values: ['', 'none', 'wall', 'water', 'large'] },
    kick: { label: 'P2 打断', values: ['', 'none', 'small-1', 'small-2', 'large-1', 'large-2', 'backup'] },
    relay: { label: 'P2.5 接力', values: ['', 'none', '1', '2', '3'] }
  };
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const normalizeName = name => name.normalize('NFKC').toLowerCase();

  function classFor(member, slots) {
    return Object.hasOwn(classes, member.classKey) ? member.classKey : classByIcon.get(slots.get(member.slotId)?.icon) || '';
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
        const value = entry[field] === undefined ? '' : entry[field];
        if (!values.includes(value)) throw new Error(`${name}的${fieldLabel}无效。`);
        assignments[field] = value;
      }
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
        ...Object.fromEntries(assignments.map(field => [field, values[field] ?? '']))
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
    const assignments = { role: role === 'flex' ? 'ranged' : role, classKey: '', p1Soak: '', side: '', upper: '', lower: '', kick: '', relay: '' };
    if (isObject(values)) {
      for (const [field, { values: choices }] of Object.entries(assignmentOptions)) {
        if (choices.includes(values[field])) assignments[field] = values[field];
      }
    }
    if (assignments.side === 'west' && assignments.upper === '8') assignments.upper = '';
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
    const alreadySeeded = saved.publishedP1Seeded === true;
    const seededNow = !alreadySeeded && seedPublishedP1(members, slots, window.M8_PUBLISHED_P1_ROSTER);

    function save(id) {
      try {
        const data = documentFor(members);
        decodeRoster(data, slots);
        const record = { ...data, selected: members.has(id) ? id : '' };
        if (alreadySeeded || seededNow) record.publishedP1Seeded = true;
        localStorage.setItem(storageKey, JSON.stringify(record));
        return true;
      } catch { return false; }
    }

    if (stored === null || seededNow) save(selected);
    return { members, selected, save };
  }

  window.M8PersonalRoster = { load, parseFile, serialize, classes, classFor };
})();
