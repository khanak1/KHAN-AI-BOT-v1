const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SUITE_FILE = path.join(DATA_DIR, 'suite-store.json');

const EMPTY_STATE = () => ({
    warnings: {},        // { groupJid: { userJid: count } }
    groupSettings: {},   // { groupJid: { antifake, allowedCodes, antispam, antidemote, antisticker, antimedia, antibot, openTime, closeTime } }
    activity: {},        // { groupJid: { userJid: timestamp } }
    notes: {},           // { key: text }
    autoTranslate: {},   // { chatJid: langCode }
    aiChat: {},          // { chatJid: true }
    autoBlue: [],        // [chatJid]
    tempMails: {},       // { senderJid: { address, password, token } }
    stats: {
        commandsRun: 0
    }
});

let cachedState = null;

function readSuite() {
    if (cachedState) return cachedState;
    try {
        if (fs.existsSync(SUITE_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(SUITE_FILE, 'utf8'));
            cachedState = { ...EMPTY_STATE(), ...parsed };
            return cachedState;
        }
    } catch (e) {
        console.log('suite-store read error:', e.message);
    }
    cachedState = EMPTY_STATE();
    return cachedState;
}

function saveSuite(state = cachedState) {
    if (!state) return;
    cachedState = state;
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(SUITE_FILE, JSON.stringify(state, null, 2), 'utf8');
    } catch (e) {
        console.log('suite-store write error:', e.message);
    }
}

function getGroupSetting(groupJid) {
    const s = readSuite();
    if (!s.groupSettings[groupJid]) {
        s.groupSettings[groupJid] = {
            antifake: false,
            allowedCodes: ['92'],
            antispam: false,
            antidemote: false,
            antisticker: false,
            antimedia: false,
            antibot: false,
            openTime: '',
            closeTime: ''
        };
    }
    return s.groupSettings[groupJid];
}

function updateGroupSetting(groupJid, patch) {
    const s = readSuite();
    const cur = getGroupSetting(groupJid);
    s.groupSettings[groupJid] = { ...cur, ...patch };
    saveSuite(s);
    return s.groupSettings[groupJid];
}

function recordActivity(groupJid, userJid) {
    if (!groupJid || !userJid) return;
    const s = readSuite();
    if (!s.activity[groupJid]) s.activity[groupJid] = {};
    s.activity[groupJid][userJid] = Date.now();
    // Save lazily every 10 seconds to avoid disk thrash
    if (!recordActivity._timer) {
        recordActivity._timer = setTimeout(() => {
            recordActivity._timer = null;
            saveSuite(s);
        }, 10000);
    }
}

function incrementCommandsRun() {
    const s = readSuite();
    if (!s.stats) s.stats = { commandsRun: 0 };
    s.stats.commandsRun = (s.stats.commandsRun || 0) + 1;
    if (!incrementCommandsRun._timer) {
        incrementCommandsRun._timer = setTimeout(() => {
            incrementCommandsRun._timer = null;
            saveSuite(s);
        }, 15000);
    }
}

module.exports = {
    readSuite,
    saveSuite,
    getGroupSetting,
    updateGroupSetting,
    recordActivity,
    incrementCommandsRun
};
