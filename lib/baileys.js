let cachedMod = null;

function resolveSync() {
    if (cachedMod) return cachedMod;
    if (global.__baileysMod) {
        cachedMod = global.__baileysMod;
        return cachedMod;
    }
    try {
        cachedMod = require('baileys');
        global.__baileysMod = cachedMod;
        return cachedMod;
    } catch (_) {}
    try {
        cachedMod = require('@whiskeysockets/baileys');
        global.__baileysMod = cachedMod;
        return cachedMod;
    } catch (_) {}
    throw new Error('Baileys is not loaded yet. Call await loadBaileys() first.');
}

async function loadBaileys() {
    if (cachedMod) return cachedMod;
    if (global.__baileysMod) {
        cachedMod = global.__baileysMod;
        return cachedMod;
    }
    try {
        cachedMod = await import('baileys');
        global.__baileysMod = cachedMod;
        return cachedMod;
    } catch (_) {}
    try {
        cachedMod = await import('@whiskeysockets/baileys');
        global.__baileysMod = cachedMod;
        return cachedMod;
    } catch (_) {}
    return resolveSync();
}

const makeWASocket = (...args) => {
    const mod = resolveSync();
    const fn = typeof mod.default === 'function' ? mod.default : (mod.makeWASocket || mod);
    return fn(...args);
};

const lazyFn = (name) => (...args) => resolveSync()[name](...args);
const lazyObj = (name) => new Proxy({}, {
    get(_, prop) {
        const obj = resolveSync()[name];
        return obj ? obj[prop] : undefined;
    },
    has(_, prop) {
        const obj = resolveSync()[name];
        return obj ? (prop in obj) : false;
    },
    ownKeys() {
        const obj = resolveSync()[name];
        return obj ? Reflect.ownKeys(obj) : [];
    },
    getOwnPropertyDescriptor(_, prop) {
        const obj = resolveSync()[name];
        return obj ? Object.getOwnPropertyDescriptor(obj, prop) : undefined;
    }
});

module.exports = {
    loadBaileys,
    default: makeWASocket,
    makeWASocket,
    useMultiFileAuthState: lazyFn('useMultiFileAuthState'),
    DisconnectReason: lazyObj('DisconnectReason'),
    jidNormalizedUser: lazyFn('jidNormalizedUser'),
    getContentType: lazyFn('getContentType'),
    proto: lazyObj('proto'),
    generateWAMessageContent: lazyFn('generateWAMessageContent'),
    generateWAMessage: lazyFn('generateWAMessage'),
    prepareWAMessageMedia: lazyFn('prepareWAMessageMedia'),
    areJidsSameUser: lazyFn('areJidsSameUser'),
    downloadContentFromMessage: lazyFn('downloadContentFromMessage'),
    downloadMediaMessage: lazyFn('downloadMediaMessage'),
    generateForwardMessageContent: lazyFn('generateForwardMessageContent'),
    generateWAMessageFromContent: lazyFn('generateWAMessageFromContent'),
    jidDecode: lazyFn('jidDecode'),
    fetchLatestBaileysVersion: lazyFn('fetchLatestBaileysVersion'),
    Browsers: lazyObj('Browsers'),
    makeCacheableSignalKeyStore: lazyFn('makeCacheableSignalKeyStore'),
    isJidBroadcast: lazyFn('isJidBroadcast'),
    isJidGroup: lazyFn('isJidGroup'),
    isJidNewsletter: lazyFn('isJidNewsletter')
};
