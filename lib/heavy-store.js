const fs = require('fs');
const path = require('path');

const STORE_PATH = path.join(__dirname, '..', 'data', 'heavy-store.json');

const DEFAULT_DATA = {
    sudo: [],
    cmdBan: [],
    disabledCmds: [],
    afk: { active: false, reason: '', since: 0 },
    schedules: [],
    reminders: [],
    todos: {},
    badWords: {},
    antiBadWord: {},
    antiTagAll: {},
    antiForward: {},
    rules: {},
    xp: {},
    presence: { autotype: false, autorecord: false },
    defaultQari: 'alafasy',
    antiDelete: true,
    dailyAyah: {},
    dailyHadith: {},
    namazAlert: {},
    antiSpamDm: false,
    errorAlert: true
};

function ensureDir() {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readHeavy() {
    try {
        if (!fs.existsSync(STORE_PATH)) return JSON.parse(JSON.stringify(DEFAULT_DATA));
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        return Object.assign(JSON.parse(JSON.stringify(DEFAULT_DATA)), parsed || {});
    } catch (_) {
        return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
}

function writeHeavy(data) {
    try {
        ensureDir();
        const tmp = STORE_PATH + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
        fs.renameSync(tmp, STORE_PATH);
        return true;
    } catch (e) {
        console.log('heavy-store write error:', e.message);
        return false;
    }
}

function normalizePhone(input) {
    let digits = String(input || '').split('@')[0].replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('03') && digits.length === 11) digits = '92' + digits.slice(1);
    return digits;
}

// --- SUDO ---
function isSudo(num) {
    const n = normalizePhone(num);
    if (!n) return false;
    return readHeavy().sudo.includes(n);
}

function addSudo(num) {
    const n = normalizePhone(num);
    if (!n) return false;
    const d = readHeavy();
    if (!d.sudo.includes(n)) d.sudo.push(n);
    return writeHeavy(d);
}

function removeSudo(num) {
    const n = normalizePhone(num);
    const d = readHeavy();
    d.sudo = d.sudo.filter(x => x !== n);
    return writeHeavy(d);
}

// --- CMD BAN ---
function isCmdBanned(num) {
    const n = normalizePhone(num);
    if (!n) return false;
    return readHeavy().cmdBan.includes(n);
}

function banUserCmd(num) {
    const n = normalizePhone(num);
    if (!n) return false;
    const d = readHeavy();
    if (!d.cmdBan.includes(n)) d.cmdBan.push(n);
    return writeHeavy(d);
}

function unbanUserCmd(num) {
    const n = normalizePhone(num);
    const d = readHeavy();
    d.cmdBan = d.cmdBan.filter(x => x !== n);
    return writeHeavy(d);
}

// --- LIVE CMD TOGGLE ---
function isCmdDisabled(cmdName) {
    const c = String(cmdName || '').toLowerCase().trim();
    if (!c) return false;
    return readHeavy().disabledCmds.includes(c);
}

function disableCmd(cmdName) {
    const c = String(cmdName || '').toLowerCase().trim();
    if (!c) return false;
    const d = readHeavy();
    if (!d.disabledCmds.includes(c)) d.disabledCmds.push(c);
    return writeHeavy(d);
}

function enableCmd(cmdName) {
    const c = String(cmdName || '').toLowerCase().trim();
    const d = readHeavy();
    d.disabledCmds = d.disabledCmds.filter(x => x !== c);
    return writeHeavy(d);
}

// --- AFK ---
function setAfk(active, reason = '') {
    const d = readHeavy();
    d.afk = active
        ? { active: true, reason: reason || 'Busy hoon, baad mein reply karunga.', since: Date.now() }
        : { active: false, reason: '', since: 0 };
    return writeHeavy(d);
}

function getAfk() {
    return readHeavy().afk || { active: false, reason: '', since: 0 };
}

// --- SCHEDULES & REMINDERS ---
function addSchedule(jid, time, text, createdBy) {
    const d = readHeavy();
    const id = String(Date.now()).slice(-6);
    d.schedules.push({ id, jid, time, text, createdBy });
    writeHeavy(d);
    return id;
}

function removeSchedule(id) {
    const d = readHeavy();
    const before = d.schedules.length;
    d.schedules = d.schedules.filter(s => s.id !== String(id));
    writeHeavy(d);
    return d.schedules.length < before;
}

function addReminder(jid, time, text, createdBy) {
    const d = readHeavy();
    const id = String(Date.now()).slice(-6);
    d.reminders.push({ id, jid, time, text, createdBy });
    writeHeavy(d);
    return id;
}

function removeReminder(id) {
    const d = readHeavy();
    const before = d.reminders.length;
    d.reminders = d.reminders.filter(r => r.id !== String(id));
    writeHeavy(d);
    return d.reminders.length < before;
}

// --- TODOS ---
function addTodo(userKey, text) {
    const d = readHeavy();
    if (!d.todos[userKey]) d.todos[userKey] = [];
    const id = String(d.todos[userKey].length + 1);
    d.todos[userKey].push({ id, text, done: false, createdAt: Date.now() });
    writeHeavy(d);
    return id;
}

function listTodos(userKey) {
    const d = readHeavy();
    return d.todos[userKey] || [];
}

function deleteTodo(userKey, index1Based) {
    const d = readHeavy();
    const arr = d.todos[userKey] || [];
    const idx = Number(index1Based) - 1;
    if (isNaN(idx) || idx < 0 || idx >= arr.length) return false;
    arr.splice(idx, 1);
    d.todos[userKey] = arr;
    return writeHeavy(d);
}

// --- GROUP BADWORDS / ANTITAGALL / ANTIFORWARD / RULES ---
function setGroupToggle(field, groupJid, val) {
    const d = readHeavy();
    if (!d[field]) d[field] = {};
    d[field][groupJid] = !!val;
    return writeHeavy(d);
}

function getGroupToggle(field, groupJid) {
    const d = readHeavy();
    return !!(d[field] && d[field][groupJid]);
}

function addBadWord(groupJid, word) {
    const w = String(word || '').toLowerCase().trim();
    if (!w) return false;
    const d = readHeavy();
    if (!d.badWords[groupJid]) d.badWords[groupJid] = [];
    if (!d.badWords[groupJid].includes(w)) d.badWords[groupJid].push(w);
    d.antiBadWord[groupJid] = true;
    return writeHeavy(d);
}

function removeBadWord(groupJid, word) {
    const w = String(word || '').toLowerCase().trim();
    const d = readHeavy();
    if (!d.badWords[groupJid]) return false;
    const before = d.badWords[groupJid].length;
    d.badWords[groupJid] = d.badWords[groupJid].filter(x => x !== w);
    writeHeavy(d);
    return d.badWords[groupJid].length < before;
}

function getBadWords(groupJid) {
    const d = readHeavy();
    return d.badWords[groupJid] || [];
}

function setGroupRules(groupJid, text) {
    const d = readHeavy();
    d.rules[groupJid] = text;
    return writeHeavy(d);
}

function getGroupRules(groupJid) {
    return readHeavy().rules[groupJid] || '';
}

// --- GROUP XP / RANK ---
function addXp(groupJid, senderJid, pushName, amount = 5) {
    const d = readHeavy();
    if (!d.xp[groupJid]) d.xp[groupJid] = {};
    if (!d.xp[groupJid][senderJid]) {
        d.xp[groupJid][senderJid] = { xp: 0, msgs: 0, name: pushName || senderJid.split('@')[0] };
    }
    d.xp[groupJid][senderJid].xp += amount;
    d.xp[groupJid][senderJid].msgs += 1;
    if (pushName) d.xp[groupJid][senderJid].name = pushName;
    writeHeavy(d);
    return d.xp[groupJid][senderJid];
}

function getXpBoard(groupJid) {
    const d = readHeavy();
    const grp = d.xp[groupJid] || {};
    return Object.entries(grp)
        .map(([jid, info]) => ({ jid, ...info, level: Math.floor(Math.sqrt(info.xp / 25)) + 1 }))
        .sort((a, b) => b.xp - a.xp);
}

// --- PRESENCE / QARI / ANTIDELETE ---
function setPresence(key, val) {
    const d = readHeavy();
    if (!d.presence) d.presence = { autotype: false, autorecord: false };
    d.presence[key] = !!val;
    return writeHeavy(d);
}

function setDefaultQari(qariCode) {
    const d = readHeavy();
    d.defaultQari = qariCode;
    return writeHeavy(d);
}

function setAntiDelete(val) {
    const d = readHeavy();
    d.antiDelete = !!val;
    return writeHeavy(d);
}


function setDailyAyah(jid, timeOrNull) {
    const d = readHeavy();
    if (!d.dailyAyah) d.dailyAyah = {};
    if (timeOrNull) d.dailyAyah[jid] = timeOrNull;
    else delete d.dailyAyah[jid];
    return writeHeavy(d);
}

function setDailyHadith(jid, timeOrNull) {
    const d = readHeavy();
    if (!d.dailyHadith) d.dailyHadith = {};
    if (timeOrNull) d.dailyHadith[jid] = timeOrNull;
    else delete d.dailyHadith[jid];
    return writeHeavy(d);
}

function setNamazAlert(jid, cityOrNull) {
    const d = readHeavy();
    if (!d.namazAlert) d.namazAlert = {};
    if (cityOrNull) d.namazAlert[jid] = cityOrNull;
    else delete d.namazAlert[jid];
    return writeHeavy(d);
}

function setAntiSpamDm(val) {
    const d = readHeavy();
    d.antiSpamDm = !!val;
    return writeHeavy(d);
}

function setErrorAlert(val) {
    const d = readHeavy();
    d.errorAlert = !!val;
    return writeHeavy(d);
}

module.exports = {
    STORE_PATH,
    readHeavy,
    writeHeavy,
    normalizePhone,
    isSudo,
    addSudo,
    removeSudo,
    isCmdBanned,
    banUserCmd,
    unbanUserCmd,
    isCmdDisabled,
    disableCmd,
    enableCmd,
    setAfk,
    getAfk,
    addSchedule,
    removeSchedule,
    addReminder,
    removeReminder,
    addTodo,
    listTodos,
    deleteTodo,
    setGroupToggle,
    getGroupToggle,
    addBadWord,
    removeBadWord,
    getBadWords,
    setGroupRules,
    getGroupRules,
    addXp,
    getXpBoard,
    setPresence,
    setDefaultQari,
    setAntiDelete,
    setDailyAyah,
    setDailyHadith,
    setNamazAlert,
    setAntiSpamDm,
    setErrorAlert
};
