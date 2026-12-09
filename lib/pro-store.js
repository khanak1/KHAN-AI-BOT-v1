const fs = require('fs');
const path = require('path');

const STORE_DIR = path.join(__dirname, '..', 'data');
const STORE_FILE = path.join(STORE_DIR, 'pro-store.json');

const DEFAULT_STORE = {
    chatEmojis: {},      // { "923001234567": ["❤️","🔥"], "1203...@g.us": ["😂"] }
    customReplies: {},   // { "salam": "Walaikum Assalam!" }
    statusSaveNums: []   // [] = save all statuses, ["92300..."] = only these numbers
};

function readStore() {
    try {
        if (fs.existsSync(STORE_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
            if (parsed && typeof parsed === 'object') {
                return {
                    chatEmojis: parsed.chatEmojis && typeof parsed.chatEmojis === 'object' ? parsed.chatEmojis : {},
                    customReplies: parsed.customReplies && typeof parsed.customReplies === 'object' ? parsed.customReplies : {},
                    statusSaveNums: Array.isArray(parsed.statusSaveNums) ? parsed.statusSaveNums : []
                };
            }
        }
    } catch (e) {
        console.log('pro-store read error:', e.message);
    }
    return {
        chatEmojis: {},
        customReplies: {},
        statusSaveNums: []
    };
}

function writeStore(data) {
    try {
        if (!fs.existsSync(STORE_DIR)) {
            fs.mkdirSync(STORE_DIR, { recursive: true });
        }
        fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
        console.log('pro-store write error:', e.message);
    }
    return data;
}

function normalizePhone(raw) {
    let digits = String(raw || '').replace(/[^0-9]/g, '');
    if (digits.length === 11 && digits.startsWith('03')) {
        digits = '92' + digits.slice(1);
    }
    return digits;
}

// --- 1. Per-Chat Emojis ---
function setChatEmojis(key, emojisArr) {
    const store = readStore();
    store.chatEmojis[key] = emojisArr;
    writeStore(store);
    return store.chatEmojis;
}

function deleteChatEmojis(key) {
    const store = readStore();
    if (key === 'all') {
        store.chatEmojis = {};
        writeStore(store);
        return true;
    }
    if (store.chatEmojis[key]) {
        delete store.chatEmojis[key];
        writeStore(store);
        return true;
    }
    return false;
}

function getChatEmojis(from, chatNum) {
    const store = readStore();
    if (from && Array.isArray(store.chatEmojis[from]) && store.chatEmojis[from].length) {
        return store.chatEmojis[from];
    }
    if (chatNum && Array.isArray(store.chatEmojis[chatNum]) && store.chatEmojis[chatNum].length) {
        return store.chatEmojis[chatNum];
    }
    return null;
}

// --- 2. Custom Auto-Replies ---
function setCustomReply(trigger, responseText) {
    const store = readStore();
    const k = String(trigger || '').trim().toLowerCase();
    if (!k) return false;
    store.customReplies[k] = String(responseText || '').trim();
    writeStore(store);
    return true;
}

function deleteCustomReply(trigger) {
    const store = readStore();
    const k = String(trigger || '').trim().toLowerCase();
    if (k === 'all') {
        store.customReplies = {};
        writeStore(store);
        return true;
    }
    if (Object.prototype.hasOwnProperty.call(store.customReplies, k)) {
        delete store.customReplies[k];
        writeStore(store);
        return true;
    }
    return false;
}

function getCustomReply(messageText) {
    const k = String(messageText || '').trim().toLowerCase();
    if (!k) return null;
    const store = readStore();
    return Object.prototype.hasOwnProperty.call(store.customReplies, k)
        ? store.customReplies[k]
        : null;
}

// --- 3. Auto-Status Save Number Filter ---
function addStatusSaveNum(num) {
    const store = readStore();
    const n = normalizePhone(num);
    if (!n) return store.statusSaveNums;
    if (!store.statusSaveNums.includes(n)) store.statusSaveNums.push(n);
    writeStore(store);
    return store.statusSaveNums;
}

function removeStatusSaveNum(num) {
    const store = readStore();
    if (String(num).toLowerCase() === 'all') {
        store.statusSaveNums = [];
        writeStore(store);
        return true;
    }
    const n = normalizePhone(num);
    const before = store.statusSaveNums.length;
    store.statusSaveNums = store.statusSaveNums.filter(x => x !== n);
    writeStore(store);
    return store.statusSaveNums.length !== before;
}

module.exports = {
    readStore,
    writeStore,
    normalizePhone,
    setChatEmojis,
    deleteChatEmojis,
    getChatEmojis,
    setCustomReply,
    deleteCustomReply,
    getCustomReply,
    addStatusSaveNum,
    removeStatusSaveNum
};
