const {
  loadBaileys,
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  jidNormalizedUser,
  getContentType,
  proto,
  generateWAMessageContent,
  generateWAMessage,
  prepareWAMessageMedia,
  areJidsSameUser,
  downloadContentFromMessage,
  generateForwardMessageContent,
  generateWAMessageFromContent,
  jidDecode,
  fetchLatestBaileysVersion,
  Browsers,
  makeCacheableSignalKeyStore
} = require('./lib/baileys')

const l = console.log
const { getBuffer, getGroupAdmins, getRandom, h2k, isUrl, Json, runtime, sleep, fetchJson } = require('./lib/functions')
const fs = require('fs')
const ff = require('fluent-ffmpeg')
const P = require('pino')
const config = require('./config')
const { saveSettings } = require('./lib/custom-settings')
const proStore = require('./lib/pro-store')
const suiteStore = require('./lib/suite-store')
const heavyStore = require('./lib/heavy-store')
const antiDeleteCache = new Map();
const afkReplyThrottle = new Map();
const dmSpamMap = new Map();
const dailyIslamicSent = new Map();
const namazCache = new Map();
let lastErrorAlertAt = 0;
let botConnectedState = false;
function cacheForAntiDelete(id, entry) {
    if (!id) return;
    if (antiDeleteCache.size >= 500) {
        const oldest = antiDeleteCache.keys().next().value;
        if (oldest) antiDeleteCache.delete(oldest);
    }
    antiDeleteCache.set(id, entry);
}
const qrcode = require('qrcode-terminal')
const StickersTypes = require('wa-sticker-formatter')
const util = require('util')
const { sms, downloadMediaMessage } = require('./lib/msg')
const FileType = require('file-type');
const axios = require('axios')
const { fromBuffer } = require('file-type')
const bodyparser = require('body-parser')
const os = require('os')
const Crypto = require('crypto')
const path = require('path')
const zlib = require('zlib')
const prefix = String(config.PREFIX || '.')

// Prevent Baileys internal async errors (e.g. sendRetryRequest bad-request 400) from crashing Node.js
process.on('unhandledRejection', (reason) => {
    const msg = reason?.message || String(reason || 'Unknown rejection');
    if (msg.includes('bad-request') || msg.includes('Connection Closed') || msg.includes('Timed Out')) {
        console.log('⚠️ Handled async rejection:', msg);
        return;
    }
    console.error('⚠️ Unhandled Rejection:', reason?.stack || msg);
});
process.on('uncaughtException', (err) => {
    console.error('⚠️ Uncaught Exception (kept alive):', err?.message || err);
});

const ownerNumber = String(config.OWNER_NUMBER || '')
    .split(',')
    .map(n => n.replace(/[^0-9]/g, '').trim())
    .filter(Boolean)

// ✅ Global Context Info
const globalContextInfo = {
    forwardingScore: 999,
    isForwarded: true,
    forwardedNewsletterMessageInfo: {
        newsletterJid: config.CHANNEL_JID || '',
        newsletterName: config.CHANNEL_NAME || "The'w Khan 🪽💜",
        serverMessageId: 144
    }
};

const tempDir = path.join(os.tmpdir(), 'cache-temp')
if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir)
}

const cmdCooldownMap = new Map();
const reactThrottleMap = new Map();
const callNoticeMap = new Map();
const customReplyThrottle = new Map();
const groupSpamMap = new Map();
const autoChatThrottle = new Map();
const groupTimerLastRun = new Map();
global.__recentChatLogs = new Map();
const pushChatLog = (jid, name, text) => {
    if (!jid || !text) return;
    const arr = global.__recentChatLogs.get(jid) || [];
    arr.push(`${name || 'User'}: ${String(text).slice(0, 220)}`);
    if (arr.length > 60) arr.shift();
    global.__recentChatLogs.set(jid, arr);
};
const msgTextCache = new Map();
const cacheMessageText = (id, entry) => {
    if (!id || !entry?.text) return;
    if (msgTextCache.size >= 1000) {
        const oldestKey = msgTextCache.keys().next().value;
        if (oldestKey) msgTextCache.delete(oldestKey);
    }
    msgTextCache.set(id, entry);
};

const clearTempDir = () => {
    fs.readdir(tempDir, (err, files) => {
        if (err) {
            console.log('Temporary directory cleanup error:', err.message);
            return;
        }
        for (const file of files) {
            fs.unlink(path.join(tempDir, file), err => {
                if (err) console.log('Temporary file cleanup error:', err.message);
            });
        }
    });
}

// Clear the temp directory every 5 minutes
setInterval(clearTempDir, 5 * 60 * 1000);

// ==============================
// 🔐 SESSION MANAGEMENT
// ==============================
const botLogger = {
    log: (type, message) => {
        const timestamp = new Date().toLocaleString();
        console.log(`[${timestamp}] [${type}] ${message}`);
    }
};

// ------------------------------------------------------------------
// Reconnect / failure-guard state
// ------------------------------------------------------------------
let reconnectAttempts = 0
const MAX_BACKOFF_MS = 60_000
const MAX_CONSECUTIVE_405 = 3
let consecutive405 = 0
let totalWipes = 0
let isReconnecting = false
let connectionTimeout = null

function wipeSession(reason) {
    try {
        const sessionDir = path.join(__dirname, 'sessions')
        if (fs.existsSync(sessionDir)) {
            fs.rmSync(sessionDir, { recursive: true, force: true })
            fs.mkdirSync(sessionDir, { recursive: true })
        }
        const credsPath = path.join(__dirname, 'sessions', 'creds.json')
        if (fs.existsSync(credsPath)) {
            fs.unlinkSync(credsPath)
        }
        totalWipes++
        botLogger.log('WARNING', `♻️ Session wiped (${reason}). A fresh QR code will be generated.`)
        if (totalWipes >= 2) {
            botLogger.log('ERROR',
                '⚠️ Session has been wiped multiple times. This usually means:\n' +
                '1. Your @whiskeysockets/baileys version is outdated\n' +
                '2. Run: npm install baileys@latest\n' +
                '3. Or your SESSION_ID is invalid/corrupted\n' +
                '4. Try generating a new SESSION_ID'
            )
        }
    } catch (e) {
        botLogger.log('ERROR', 'Failed to wipe session: ' + e.message)
    }
}

async function loadSession() {
    try {
        const sessionDir = path.join(__dirname, 'sessions')
        const credsPath = path.join(sessionDir, 'creds.json');
        let hasUsableLocalSession = false;

        if (!fs.existsSync(sessionDir)) {
            fs.mkdirSync(sessionDir, { recursive: true });
        }

        if (fs.existsSync(credsPath)) {
            try {
                const credsData = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
                if (!credsData || !credsData.me || !credsData.me.id) {
                    fs.unlinkSync(credsPath);
                    botLogger.log('INFO', "♻️ Invalid session removed");
                } else if (credsData.registration && credsData.registration.timestamp) {
                    const sessionAge = Date.now() - credsData.registration.timestamp;
                    if (sessionAge > 30 * 24 * 60 * 60 * 1000) {
                        fs.unlinkSync(credsPath);
                        botLogger.log('INFO', "♻️ Session expired (older than 30 days)");
                    } else {
                        hasUsableLocalSession = true;
                    }
                } else {
                    hasUsableLocalSession = true;
                }
            } catch (e) {
                try {
                    fs.unlinkSync(credsPath);
                    botLogger.log('INFO', "♻️ Corrupted session removed");
                } catch (err) {}
            }
        }

        /*
         * Do not overwrite an active multi-file session with the original
         * SESSION_ID on every restart. SESSION_ID is only a bootstrap
         * credential for a fresh filesystem. Replacing current creds with an
         * older copy causes "No sessions" and repeated "Bad MAC" errors.
         */
        if (hasUsableLocalSession) {
            botLogger.log('INFO', "Existing local session kept; SESSION_ID was not reloaded");
            return true;
        }

        if (!config.SESSION_ID || typeof config.SESSION_ID !== 'string' || config.SESSION_ID === '') {
            botLogger.log('WARNING', "SESSION_ID missing or empty, using QR");
            return false;
        }

        const [header, b64data] = config.SESSION_ID.split('~');
        if ((header !== "KHAN" && header !== "Silva") || !b64data || b64data.length < 10) {
            botLogger.log('ERROR', "Invalid session format");
            return false;
        }

        const cleanB64 = b64data.replace(/\.\.\./g, '');
        const compressedData = Buffer.from(cleanB64, 'base64');
        const decompressedData = zlib.gunzipSync(compressedData);
        fs.writeFileSync(credsPath, decompressedData, "utf8");
        botLogger.log('SUCCESS', "✅ Session loaded successfully");
        return true;
    } catch (e) {
        botLogger.log('ERROR', "Session Error: " + e.message);
        return false;
    }
}

const express = require("express");
const app = express();
const port = process.env.PORT || 9090;

// ==============================
// 📦 MESSAGE STORE FOR ANTI-DELETE
// ==============================
const messageStore = new Map();
let pluginsLoaded = false;

// ==============================
// 🔧 Helper Functions with Error Handling
// ==============================

// Safe buffer size function - prevents NaN errors
const safeBufferSize = (size) => {
    if (typeof size !== 'number' || isNaN(size) || size < 0 || size > 9007199254740991) {
        return 0; // Return 0 as safe default
    }
    return size;
};

// Safe getSizeMedia function - handles NaN properly
const getSizeMedia = async (data) => {
    try {
        if (!data) return 0;
        if (Buffer.isBuffer(data)) {
            return data.length;
        }
        if (typeof data === 'string') {
            // If it's a file path, check file size
            if (fs.existsSync(data)) {
                const stats = fs.statSync(data);
                return stats.size || 0;
            }
            // If it's a URL or base64 string, estimate size
            return data.length || 0;
        }
        if (data && typeof data === 'object') {
            // If it has a length property
            if (data.length !== undefined) {
                return safeBufferSize(data.length);
            }
            // If it's a stream or response
            if (data.headers && data.headers['content-length']) {
                const size = parseInt(data.headers['content-length']);
                return safeBufferSize(size);
            }
        }
        return 0;
    } catch (e) {
        console.log('getSizeMedia error:', e.message);
        return 0;
    }
};

// Safe Buffer.from wrapper
const safeBufferFrom = (data, encoding) => {
    try {
        if (!data) return Buffer.alloc(0);
        if (Buffer.isBuffer(data)) return data;
        if (typeof data === 'string') {
            return Buffer.from(data, encoding || 'utf8');
        }
        // If data is an object with a length property
        if (data && typeof data === 'object' && data.length !== undefined) {
            const size = safeBufferSize(data.length);
            if (size === 0) return Buffer.alloc(0);
            return Buffer.from(data);
        }
        return Buffer.alloc(0);
    } catch (e) {
        console.log('safeBufferFrom error:', e.message);
        return Buffer.alloc(0);
    }
};

// Normalize WhatsApp device JIDs before comparing them.
const decodeJid = (jid) => {
    if (!jid) return jid;
    if (/:\d+@/gi.test(jid)) {
        const decode = jidDecode(jid) || {};
        return (decode.user && decode.server)
            ? `${decode.user}@${decode.server}`
            : jid;
    }
    return jid;
};

const normalizeJid = (jid) => {
    if (!jid) return '';
    try {
        return jidNormalizedUser(decodeJid(jid));
    } catch (e) {
        return decodeJid(jid);
    }
};

const sameJid = (left, right) => {
    const normalizedLeft = normalizeJid(left);
    const normalizedRight = normalizeJid(right);
    return Boolean(normalizedLeft && normalizedRight && normalizedLeft === normalizedRight);
};

const getStatusReactionKey = (message) => {
    const participant = normalizeJid(message?.key?.participant);
    if (!participant || !message?.key?.id) return null;
    return {
        remoteJid: 'status@broadcast',
        fromMe: false,
        id: message.key.id,
        participant
    };
};

const STATUS_REACTION_TIMEOUT_MS = 8000;
const STATUS_REACTION_COOLDOWN_MS = 5 * 60 * 1000;
const statusReactionsInFlight = new Set();
let statusReactionTimeouts = 0;
let statusReactionsDisabledUntil = 0;

const withTimeout = (promise, timeoutMs, message) => {
    let timeout;
    const timeoutPromise = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
    });

    return Promise.race([promise, timeoutPromise]).finally(() => {
        clearTimeout(timeout);
    });
};

const sendStatusReaction = async (conn, message) => {
    const statusKey = getStatusReactionKey(message);
    const statusOwner = statusKey?.participant;
    const botJid = normalizeJid(conn.user?.id);

    if (
        !statusKey ||
        !statusOwner ||
        statusOwner === botJid ||
        statusReactionsDisabledUntil > Date.now() ||
        statusReactionsInFlight.has(statusKey.id)
    ) {
        return;
    }

    statusReactionsInFlight.add(statusKey.id);

    try {
        const emojis = ['❤️', '💸', '😇', '🍂', '💥', '💯', '🔥', '💫', '💎', '💗', '🤍', '🖤', '👀', '🙌', '🙆', '🚩', '🥰', '💐', '😎', '🤎', '✅', '🫀', '🧡', '😁', '😄', '🌸', '🕊️', '🌷', '⛅', '🌟', '🗿', '💜', '💙', '🌝', '🖤', '💚'];
        const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];

        /*
         * A status reaction is optional. Never let a slow/rejected status
         * request block the normal messages.upsert command pipeline.
         */
        await withTimeout(
            conn.sendMessage('status@broadcast', {
                react: {
                    text: randomEmoji,
                    key: statusKey,
                }
            }, { statusJidList: [statusOwner] }),
            STATUS_REACTION_TIMEOUT_MS,
            'Status reaction timed out',
        );

        statusReactionTimeouts = 0;
    } catch (error) {
        const errorText = String(error?.message || error);
        if (/timed out/i.test(errorText)) {
            statusReactionTimeouts += 1;
            if (statusReactionTimeouts >= 3) {
                statusReactionsDisabledUntil = Date.now() + STATUS_REACTION_COOLDOWN_MS;
                statusReactionTimeouts = 0;
                console.log('Status reactions paused for 5 minutes after repeated timeouts');
            }
        } else if (!/not-acceptable|forbidden|unauthorized/i.test(errorText)) {
            console.log('Status react error:', errorText);
        }
    } finally {
        statusReactionsInFlight.delete(statusKey.id);
    }
};

//=============================================

async function connectToWA() {
    if (isReconnecting) {
        botLogger.log('WARNING', 'Connection attempt already in progress, skipping...');
        return;
    }
    isReconnecting = true;

    try {
        await loadBaileys();
        console.log("Connecting ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 to WhatsApp ⏳️...");

        await loadSession();

        const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, 'sessions'))
        
        let version, isLatest;
        try {
            const result = await fetchLatestBaileysVersion();
            const fetchedVersion = result.version;
            if (
                !Array.isArray(fetchedVersion) ||
                fetchedVersion.length !== 3 ||
                fetchedVersion.some((part) => !Number.isInteger(part) || part < 0)
            ) {
                throw new Error(`Invalid WhatsApp version returned: ${JSON.stringify(fetchedVersion)}`);
            }
            version = fetchedVersion;
            isLatest = result.isLatest;
            botLogger.log('INFO', `Using WA v${version.join('.')}, isLatest: ${isLatest}`)
        } catch (e) {
            botLogger.log('WARNING', 'Failed to fetch latest version, using fallback: ' + e.message);
            version = [2, 3000, 1015901307];
            isLatest = false;
        }

        const conn = makeWASocket({
            logger: P({ level: 'silent' }),
            browser: ['ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭', 'Chrome', '120.0.0.0'],
            syncFullHistory: false,
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, P({ level: 'silent' }))
            },
            version,
            getMessage: async (key) => {
                const stored = messageStore.get(key.id);
                if (stored) {
                    return stored.message || stored;
                }
                return { conversation: '' }
            },
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 10000,
            emitOwnEvents: true,
            fireInitQueries: true,
            generateHighQualityLinkPreview: false,
            patchMessageBeforeSending: (message) => {
                const requiresPatch = !!(message.buttonsMessage || message.templateMessage || message.listMessage);
                if (requiresPatch) {
                    message = {
                        viewOnceMessage: {
                            message: {
                                messageContextInfo: {
                                    deviceListMetadataVersion: 2,
                                    deviceListMetadata: {}
                                },
                                ...message
                            }
                        }
                    };
                }
                return message;
            },
            markOnlineOnConnect: true,
            retryRequestDelayMs: 1000,
            maxRetries: 3
        })

        // These helpers are attached before any message can be processed.
        conn.decodeJid = decodeJid;

        conn.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update

            if (qr) {
                console.log('QR Code received, scan with WhatsApp:')
                qrcode.generate(qr, { small: true })
                isReconnecting = false;
            }

            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode
                const shouldReconnect = statusCode !== DisconnectReason.loggedOut
                console.log('Connection closed due to:', lastDisconnect?.error, ', reconnecting:', shouldReconnect)

                if (!shouldReconnect) {
                    console.log('Logged out. Please delete sessions folder and restart.')
                    wipeSession('logged out')
                    isReconnecting = false;
                    return
                }

                if (statusCode === 405) {
                    consecutive405++
                    botLogger.log('WARNING', `405 Connection Failure (${consecutive405}/${MAX_CONSECUTIVE_405})`)
                    
                    if (consecutive405 >= MAX_CONSECUTIVE_405) {
                        wipeSession('repeated 405 Connection Failure')
                        consecutive405 = 0
                        reconnectAttempts = 0
                        isReconnecting = false;
                        setTimeout(connectToWA, 5000);
                        return
                    }
                } else {
                    consecutive405 = 0
                }

                reconnectAttempts++
                const delay = Math.min(1000 * Math.pow(1.5, reconnectAttempts), MAX_BACKOFF_MS)
                botLogger.log('INFO', `Reconnecting in ${Math.round(delay / 1000)}s... (Attempt ${reconnectAttempts})`)
                
                if (connectionTimeout) {
                    clearTimeout(connectionTimeout);
                }
                
                connectionTimeout = setTimeout(() => {
                    isReconnecting = false;
                    connectToWA();
                }, delay);
            } else if (connection === 'open') {
                reconnectAttempts = 0
                consecutive405 = 0
                isReconnecting = false
                
                if (connectionTimeout) {
                    clearTimeout(connectionTimeout);
                    connectionTimeout = null;
                }

                if (!pluginsLoaded) {
                    console.log('🧬 Installing ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 Plugins')
                    try {
                        const pluginDir = path.join(__dirname, 'plugins');
                        const pluginFiles = fs.existsSync(pluginDir) ? fs.readdirSync(pluginDir) : [];
                        for (const plugin of pluginFiles) {
                            if (path.extname(plugin).toLowerCase() == ".js") {
                                require(path.join(pluginDir, plugin));
                            }
                        }
                        console.log('Plugins installed successful ✅')
                        pluginsLoaded = true
                    } catch (e) {
                        console.log('Plugin loading error:', e.message);
                    }
                }
                botConnectedState = true;
                console.log('Bot connected to whatsapp ✅')

                // Group Auto-Open / Auto-Close Timer (PKT Asia/Karachi)
                if (!global.__groupTimerInterval) {
                    global.__groupTimerInterval = setInterval(async () => {
                        try {
                            const pktTime = new Intl.DateTimeFormat('en-GB', {
                                timeZone: 'Asia/Karachi',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false
                            }).format(new Date());
                            const gsMap = suiteStore.readSuite().groupSettings || {};
                            for (const [gJid, cfg] of Object.entries(gsMap)) {
                                const runKey = `${gJid}:${pktTime}`;
                                if (groupTimerLastRun.get(gJid) === runKey) continue;
                                if (cfg.openTime && cfg.openTime === pktTime) {
                                    groupTimerLastRun.set(gJid, runKey);
                                    await conn.groupSettingUpdate(gJid, 'not_announcement').catch(() => {});
                                    await conn.sendMessage(gJid, { text: `⏰ *Group Auto-Opened (${pktTime} PKT)*` }).catch(() => {});
                                } else if (cfg.closeTime && cfg.closeTime === pktTime) {
                                    groupTimerLastRun.set(gJid, runKey);
                                    await conn.groupSettingUpdate(gJid, 'announcement').catch(() => {});
                                    await conn.sendMessage(gJid, { text: `🔒 *Group Auto-Locked (${pktTime} PKT — Admins Only)*` }).catch(() => {});
                                }
                            }
                            // Heavy Pro Schedules & Reminders (PKT)
                            const hState = heavyStore.readHeavy();
                            for (const sc of [...(hState.schedules || [])]) {
                                if (sc.time === pktTime) {
                                    heavyStore.removeSchedule(sc.id);
                                    await conn.sendMessage(sc.jid, { text: `⏰ *Scheduled Message (${pktTime} PKT):*\n\n${sc.text}` }).catch(() => {});
                                }
                            }
                            for (const rm of [...(hState.reminders || [])]) {
                                if (rm.time === pktTime) {
                                    heavyStore.removeReminder(rm.id);
                                    await conn.sendMessage(rm.jid, { text: `🔔 *REMINDER (${pktTime} PKT):*\n\n${rm.text}` }).catch(() => {});
                                }
                            }
                            const pktDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
                            // Daily Quran Ayat Auto-Post
                            for (const [dJid, dTime] of Object.entries(hState.dailyAyah || {})) {
                                const dk = `ayah:${dJid}:${pktDate}:${dTime}`;
                                if (dTime === pktTime && !dailyIslamicSent.has(dk)) {
                                    dailyIslamicSent.set(dk, true);
                                    try {
                                        const { sendRandomDailyAyah } = require('./plugins/heavy-flagship');
                                        await sendRandomDailyAyah(conn, dJid);
                                    } catch (_) {}
                                }
                            }
                            // Daily Hadith Auto-Post
                            for (const [dJid, dTime] of Object.entries(hState.dailyHadith || {})) {
                                const dk = `hadith:${dJid}:${pktDate}:${dTime}`;
                                if (dTime === pktTime && !dailyIslamicSent.has(dk)) {
                                    dailyIslamicSent.set(dk, true);
                                    try {
                                        const { sendRandomDailyHadith } = require('./plugins/heavy-flagship');
                                        await sendRandomDailyHadith(conn, dJid);
                                    } catch (_) {}
                                }
                            }
                            // Auto Namaz Time Alerts (Pakistan Method 1)
                            for (const [nJid, city] of Object.entries(hState.namazAlert || {})) {
                                if (!city) continue;
                                const cKey = `${city.toLowerCase()}:${pktDate}`;
                                let timings = namazCache.get(cKey);
                                if (!timings) {
                                    try {
                                        const nr = await axios.get(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=Pakistan&method=1`, { timeout: 10000 });
                                        timings = nr.data?.data?.timings || null;
                                        if (timings) namazCache.set(cKey, timings);
                                    } catch (_) {}
                                }
                                if (timings) {
                                    for (const pName of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
                                        const pTime = String(timings[pName] || '').slice(0, 5);
                                        const nk = `namaz:${nJid}:${pktDate}:${pName}`;
                                        if (pTime === pktTime && !dailyIslamicSent.has(nk)) {
                                            dailyIslamicSent.set(nk, true);
                                            await conn.sendMessage(nJid, {
                                                text: `🕌 *NAMAZ TIME ALERT — ${pName.toUpperCase()}*\n📍 *City:* ${city}, Pakistan\n🕒 *Time:* ${pTime} PKT\n\n_Hayya 'alas-Salah! Namaz ka waqt ho gaya hai — ${config.BOT_NAME}_`
                                            }).catch(() => {});
                                        }
                                    }
                                }
                            }
                        } catch (_) {}
                    }, 30000);
                }

                // Auto-resolve WhatsApp Channel JID from invite code on startup
                if (config.CHANNEL_INVITE_CODE && typeof conn.newsletterMetadata === 'function') {
                    try {
                        const chMeta = await conn.newsletterMetadata('invite', config.CHANNEL_INVITE_CODE);
                        if (chMeta?.id) {
                            config.CHANNEL_JID = chMeta.id;
                            globalContextInfo.forwardedNewsletterMessageInfo.newsletterJid = chMeta.id;
                            if (chMeta.name) {
                                config.CHANNEL_NAME = chMeta.name;
                                globalContextInfo.forwardedNewsletterMessageInfo.newsletterName = chMeta.name;
                            }
                            saveSettings({
                                CHANNEL_JID: config.CHANNEL_JID,
                                CHANNEL_NAME: config.CHANNEL_NAME
                            });
                            console.log(`✅ Channel JID resolved: ${config.CHANNEL_JID} (${config.CHANNEL_NAME})`);
                        }
                    } catch (e) {
                        console.log('Channel JID resolve warning:', e.message);
                    }
                }

                try {
                    let up = `*Hello there ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 User! 👋🏻* \n\n> Welcome to *ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭* WhatsApp Bot by *Afzaal Khan* ⚡\n\n> Follow WhatsApp Channel :- 💜\n${config.CHANNEL_URL}\n\n- *YOUR PREFIX:* = ${prefix}\n- *OWNER:* Afzaal Khan (+923556159234)\n\n> © Powered BY ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 🪽`;
                    const selfTarget = normalizeJid(conn.user?.id);
                    if (selfTarget) {
                        await conn.sendMessage(selfTarget, { text: up });
                    }
                } catch (e) {
                    console.log('Welcome message error:', e.message);
                }
            }
        })

        conn.ev.on('creds.update', saveCreds)

        // ==============================
        // 📥 STORE MESSAGES FOR ANTI-DELETE
        // ==============================
        conn.ev.on('messages.upsert', async (m) => {
            const msg = m.messages[0];
            if (!msg?.message) return;

            if (msg.key.remoteJid === 'status@broadcast') {
                return;
            }

            const messageKey = `${msg.key.remoteJid}_${msg.key.id}`;
            messageStore.set(messageKey, {
                message: msg,
                sender: msg.key.participant || msg.key.remoteJid,
                chat: msg.key.remoteJid,
                timestamp: Date.now()
            });

            messageStore.set(msg.key.id, msg);

            const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
            for (const [key, value] of messageStore.entries()) {
                if (value.timestamp && value.timestamp < oneDayAgo) {
                    messageStore.delete(key);
                }
            }
        });

        // ==============================
        // 🗑️ ANTI-DELETE HANDLER
        // ==============================
        conn.ev.on('messages.update', async (updates) => {
            for (const update of updates) {
                try {
                    if (update.update.message === null) {
                        const messageKey = `${update.key.remoteJid}_${update.key.id}`;
                        const storedMessage = messageStore.get(messageKey);

                        if (update.key.remoteJid === 'status@broadcast') {
                            continue;
                        }

                        if (storedMessage && config.ANTI_DELETE === "true") {
                            const ownerJid = ownerNumber[0] + '@s.whatsapp.net';
                            const isGroup = storedMessage.chat.endsWith('@g.us');

                            if (!update.key.remoteJid || !storedMessage.sender) {
                                console.log('Invalid JID in anti-delete, skipping...');
                                continue;
                            }

                            let deletedBy = update.key.participant || storedMessage.sender;
                            let chatName = storedMessage.chat;

                            if (isGroup) {
                                try {
                                    const groupMetadata = await conn.groupMetadata(storedMessage.chat);
                                    chatName = groupMetadata.subject;
                                } catch (e) {
                                    chatName = storedMessage.chat;
                                }
                            }

                            const senderName = storedMessage.message.pushName || deletedBy.split('@')[0];
                            const deletedByName = deletedBy.split('@')[0];

                            let notificationText = `🗑️ *ANTI-DELETE ALERT*\n\n`;
                            notificationText += `📍 *Location:* ${isGroup ? 'Group' : 'Private Chat'}\n`;
                            notificationText += `💬 *Chat:* ${chatName}\n`;
                            notificationText += `👤 *Sent By:* @${senderName.replace('@', '')}\n`;
                            notificationText += `🗑️ *Deleted By:* @${deletedByName}\n`;
                            notificationText += `⏰ *Time:* ${new Date().toLocaleString()}\n`;
                            notificationText += `\n📨 *Forwarding deleted message...*`;

                            await conn.sendMessage(ownerJid, {
                                text: notificationText,
                                mentions: [deletedBy, storedMessage.sender],
                                contextInfo: globalContextInfo
                            });

                            try {
                                await conn.copyNForward(ownerJid, storedMessage.message, false, {
                                    contextInfo: globalContextInfo
                                });
                            } catch (e) {
                                await conn.sendMessage(ownerJid, {
                                    text: `❌ Could not forward message content: ${e.message}`,
                                    contextInfo: globalContextInfo
                                });
                            }

                            messageStore.delete(messageKey);
                        }
                    }
                } catch (e) {
                    console.log('Anti-delete error:', e.message);
                }
            }
        });

        //=============readstatus=======

        //========== ANTI-CALL PROTECTION ==========
        conn.ev.on('call', async (calls) => {
            try {
                if (config.ANTI_CALL !== 'true') return;
                const callList = Array.isArray(calls) ? calls : [calls];
                for (const call of callList) {
                    if (!call || call.status !== 'offer' || !call.from) continue;
                    const callerNum = String(call.from).split('@')[0].replace(/[^0-9]/g, '');
                    if (ownerNumber.includes(callerNum)) continue;

                    try {
                        if (typeof conn.rejectCall === 'function') {
                            await conn.rejectCall(call.id, call.from);
                        }
                    } catch (e) {
                        console.log('Reject call error:', e.message);
                    }

                    const now = Date.now();
                    const lastNotice = callNoticeMap.get(call.from) || 0;
                    if (now - lastNotice > 60000) {
                        callNoticeMap.set(call.from, now);
                        await conn.sendMessage(call.from, {
                            text:
                                `📵 *Calls Allowed Nahi Hain!*\n\n` +
                                `Assalam-o-Alaikum! *${config.BOT_NAME}* par voice/video calls band hain. Baraye meherbani sirf message karein.\n\n` +
                                `👑 Owner: ${config.OWNER_NAME} (+${config.OWNER_NUMBER})`
                        }).catch(() => {});
                    }
                }
            } catch (e) {
                console.log('Anti-call handler error:', e.message);
            }
        });

        //========== GROUP WELCOME & GOODBYE ==========
        conn.ev.on('group-participants.update', async (update) => {
            try {
                // Anti-Fake Country Filter & Anti-Demote Guard
                try {
                    const { id: gId, participants: gParts, action: gAct, author: gAuthor } = update || {};
                    if (gId && Array.isArray(gParts) && gParts.length) {
                        const gs = suiteStore.getGroupSetting(gId);
                        if (gs.antifake && gAct === 'add') {
                            const allowed = Array.isArray(gs.allowedCodes) && gs.allowedCodes.length ? gs.allowedCodes : ['92'];
                            for (const p of gParts) {
                                const uJid = typeof p === 'string' ? p : p?.id;
                                if (!uJid) continue;
                                const uNum = uJid.split('@')[0].replace(/[^0-9]/g, '');
                                if (ownerNumber.includes(uNum)) continue;
                                const ok = allowed.some(code => uNum.startsWith(code));
                                if (!ok) {
                                    await conn.sendMessage(gId, {
                                        text: `🛡️ *Anti-Fake:* @${uNum} ka country code allowed nahi hai. Removing...`,
                                        mentions: [uJid]
                                    }).catch(() => {});
                                    await conn.groupParticipantsUpdate(gId, [uJid], 'remove').catch(() => {});
                                }
                            }
                        }
                        if (gs.antidemote && gAct === 'demote' && gAuthor) {
                            const botClean = normalizeJid(conn.user?.id);
                            const authorNum = String(gAuthor).split('@')[0].replace(/[^0-9]/g, '');
                            if (!sameJid(gAuthor, botClean) && !ownerNumber.includes(authorNum)) {
                                const victims = gParts.map(p => (typeof p === 'string' ? p : p?.id)).filter(Boolean);
                                if (victims.length) {
                                    await conn.groupParticipantsUpdate(gId, victims, 'promote').catch(() => {});
                                    await conn.groupParticipantsUpdate(gId, [gAuthor], 'demote').catch(() => {});
                                    await conn.sendMessage(gId, {
                                        text: `🛡️ *Anti-Demote Triggered!* Unauthorized demotion revert kar di gayi hai.`
                                    }).catch(() => {});
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.log('Group guard error:', e.message);
                }

                if (config.GROUP_WELCOME !== 'true') return;
                const { id: groupJid, participants, action } = update || {};
                if (!groupJid || !Array.isArray(participants) || !participants.length) return;
                if (action !== 'add' && action !== 'remove') return;

                let meta = null;
                try {
                    meta = await conn.groupMetadata(groupJid);
                } catch (_) {}
                const groupTitle = meta?.subject || 'Group';
                const memberCount = meta?.participants?.length || '';
                const bannerPath = path.join(__dirname, 'assets', 'banner.png');
                const bannerBuf = fs.existsSync(bannerPath) ? fs.readFileSync(bannerPath) : null;

                for (const participant of participants) {
                    const userJid = typeof participant === 'string' ? participant : participant?.id;
                    if (!userJid) continue;
                    const userNum = userJid.split('@')[0];

                    if (action === 'add') {
                        const caption =
                            `👋 *WELCOME TO ${groupTitle.toUpperCase()}!*\n\n` +
                            `Assalam-o-Alaikum @${userNum} ✨\n` +
                            (memberCount ? `👥 Total Members: *${memberCount}*\n` : '') +
                            `🤖 Powered by *${config.BOT_NAME}*`;
                        if (bannerBuf) {
                            await conn.sendMessage(groupJid, {
                                image: bannerBuf,
                                caption,
                                mentions: [userJid]
                            }).catch(() => {});
                        } else {
                            await conn.sendMessage(groupJid, {
                                text: caption,
                                mentions: [userJid]
                            }).catch(() => {});
                        }
                    } else if (action === 'remove') {
                        await conn.sendMessage(groupJid, {
                            text: `👋 *@${userNum}* ne *${groupTitle}* leave kar diya. Allah Hafiz!`,
                            mentions: [userJid]
                        }).catch(() => {});
                    }
                }
            } catch (e) {
                console.log('Welcome handler error:', e.message);
            }
        });

        conn.ev.on('messages.upsert', async (upsert) => {
            const upsertType = upsert?.type || 'unknown';
            for (const rawMek of (upsert?.messages || [])) {
            try {
                let mek = rawMek;
                if (!mek?.message) continue;
                let _deviceDestJid = '';
                for (let _uw = 0; _uw < 6 && mek.message; _uw++) {
                    const _t = getContentType(mek.message);
                    if (_t === 'ephemeralMessage' && mek.message.ephemeralMessage?.message) {
                        mek.message = mek.message.ephemeralMessage.message;
                    } else if (_t === 'deviceSentMessage' && mek.message.deviceSentMessage?.message) {
                        if (!_deviceDestJid && mek.message.deviceSentMessage.destinationJid) {
                            _deviceDestJid = mek.message.deviceSentMessage.destinationJid;
                        }
                        mek.message = mek.message.deviceSentMessage.message;
                    } else if (_t === 'documentWithCaptionMessage' && mek.message.documentWithCaptionMessage?.message) {
                        mek.message = mek.message.documentWithCaptionMessage.message;
                    } else if (_t === 'botInvokeMessage' && mek.message.botInvokeMessage?.message) {
                        mek.message = mek.message.botInvokeMessage.message;
                    } else if (_t === 'associatedChildMessage' && mek.message.associatedChildMessage?.message) {
                        mek.message = mek.message.associatedChildMessage.message;
                    } else {
                        break;
                    }
                }

                /*
                 * Status messages must exit this handler after their optional
                 * status actions. Falling through to normal command handling
                 * is what made status updates behave like ordinary messages.
                 */
                const isStatus = mek.key?.remoteJid === 'status@broadcast';

                if (isStatus && config.AUTO_STATUS_SEEN === "true") {
                    try {
                        await conn.readMessages([mek.key])
                    } catch (e) {
                        console.log('Status seen error:', e.message);
                    }
                }

                if (isStatus && config.AUTO_STATUS_REACT === "true") {
                    // Status reactions are deliberately fire-and-forget so a
                    // WhatsApp timeout cannot delay group command handling.
                    void sendStatusReaction(conn, mek);
                }

                if (isStatus && config.AUTO_STATUS_REPLY === "true") {
                    try {
                        const user = normalizeJid(mek.key.participant)
                        if (user) {
                            const text = `${config.AUTO_STATUS__MSG || 'Nice status!'}`
                            // Reply to the status owner separately. Do not
                            // attach a status reaction to a normal chat send.
                            await conn.sendMessage(user, { text: text }, { quoted: mek })
                        }
                    } catch (e) {
                        console.log('Status reply error:', e.message);
                    }
                }

                if (isStatus && config.AUTO_STATUS_SAVE === "true" && !mek.key.fromMe) {
                    try {
                        const statusSenderJid = mek.key.participant || '';
                        const statusSenderNum = statusSenderJid.split('@')[0].replace(/[^0-9]/g, '');
                        const saveFilters = proStore.readStore().statusSaveNums || [];
                        const allowedSave = saveFilters.length === 0 || saveFilters.includes(statusSenderNum);
                        const ownerTarget = ownerNumber[0] ? `${ownerNumber[0]}@s.whatsapp.net` : normalizeJid(conn.user?.id);

                        if (allowedSave && ownerTarget) {
                            let stMsg = mek.message;
                            if (stMsg?.ephemeralMessage?.message) stMsg = stMsg.ephemeralMessage.message;
                            const stLabel = mek.pushName ? `${mek.pushName} (+${statusSenderNum})` : `+${statusSenderNum}`;

                            const dlStatusBuf = async (mediaObj, mediaType) => {
                                const stream = await downloadContentFromMessage(mediaObj, mediaType);
                                let buffer = Buffer.from([]);
                                for await (const chunk of stream) {
                                    buffer = Buffer.concat([buffer, chunk]);
                                }
                                return buffer;
                            };

                            if (stMsg?.imageMessage) {
                                const buf = await dlStatusBuf(stMsg.imageMessage, 'image');
                                const cap = stMsg.imageMessage.caption ? `\n📝 ${stMsg.imageMessage.caption}` : '';
                                await conn.sendMessage(ownerTarget, {
                                    image: buf,
                                    caption: `💾 *AUTO STATUS SAVED*\n👤 From: ${stLabel}${cap}`
                                }).catch(() => {});
                            } else if (stMsg?.videoMessage) {
                                const buf = await dlStatusBuf(stMsg.videoMessage, 'video');
                                const cap = stMsg.videoMessage.caption ? `\n📝 ${stMsg.videoMessage.caption}` : '';
                                await conn.sendMessage(ownerTarget, {
                                    video: buf,
                                    caption: `💾 *AUTO STATUS SAVED*\n👤 From: ${stLabel}${cap}`
                                }).catch(() => {});
                            } else if (stMsg?.audioMessage) {
                                const buf = await dlStatusBuf(stMsg.audioMessage, 'audio');
                                await conn.sendMessage(ownerTarget, {
                                    audio: buf,
                                    mimetype: stMsg.audioMessage.mimetype || 'audio/mp4',
                                    ptt: Boolean(stMsg.audioMessage.ptt)
                                }).catch(() => {});
                            } else {
                                const stText = stMsg?.extendedTextMessage?.text || stMsg?.conversation || '';
                                if (stText) {
                                    await conn.sendMessage(ownerTarget, {
                                        text: `💾 *AUTO TEXT STATUS SAVED*\n👤 From: ${stLabel}\n\n${stText}`
                                    }).catch(() => {});
                                }
                            }
                        }
                    } catch (e) {
                        console.log('Auto status save error:', e.message);
                    }
                }

                if (isStatus) continue;

                if (config.GHOST_MODE !== 'true' && (config.READ_MESSAGE === 'true' || (suiteStore.readSuite().autoBlue || []).includes(mek.key.remoteJid))) {
                    try {
                        await conn.readMessages([mek.key]);
                        console.log(`Marked message from ${mek.key.remoteJid} as read.`);
                    } catch (e) {
                        console.log('Read message error:', e.message);
                    }
                }

                //========== ANTI-DELETE MESSAGE RECOVERY ==========
                try {
                    const delProto = mek.message?.protocolMessage;
                    if (delProto && delProto.type === 0 && delProto.key?.id && !mek.key.fromMe && heavyStore.readHeavy().antiDelete) {
                        const saved = antiDeleteCache.get(delProto.key.id);
                        if (saved) {
                            const ownerTarget = ownerNumber[0] ? `${ownerNumber[0]}@s.whatsapp.net` : normalizeJid(conn.user?.id);
                            if (ownerTarget) {
                                const whoNum = (saved.sender || '').split('@')[0];
                                const whoLabel = saved.pushName ? `${saved.pushName} (+${whoNum})` : `+${whoNum}`;
                                const chatLabel = saved.from?.endsWith('@g.us') ? 'Group' : 'Private DM';
                                const header = `🛡️ *ANTI-DELETE RECOVERED*\n👤 *From:* ${whoLabel}\n💬 *Chat:* ${chatLabel}\n\n`;
                                const origMsg = saved.mek?.message || {};
                                if (origMsg.conversation || origMsg.extendedTextMessage?.text) {
                                    const txt = origMsg.conversation || origMsg.extendedTextMessage?.text;
                                    await conn.sendMessage(ownerTarget, { text: header + `📜 *Deleted Text:*\n${txt}` }).catch(() => {});
                                } else if (origMsg.imageMessage || origMsg.videoMessage || origMsg.audioMessage || origMsg.stickerMessage) {
                                    const mKind = origMsg.imageMessage ? 'image' : origMsg.videoMessage ? 'video' : origMsg.audioMessage ? 'audio' : 'sticker';
                                    const mObj = origMsg[mKind + 'Message'];
                                    const stream = await downloadContentFromMessage(mObj, mKind);
                                    let buf = Buffer.from([]);
                                    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
                                    if (mKind === 'image') await conn.sendMessage(ownerTarget, { image: buf, caption: header + (mObj.caption || '') }).catch(() => {});
                                    else if (mKind === 'video') await conn.sendMessage(ownerTarget, { video: buf, caption: header + (mObj.caption || '') }).catch(() => {});
                                    else if (mKind === 'audio') {
                                        await conn.sendMessage(ownerTarget, { text: header + '🎙️ *Deleted Audio / Voice Note:*' }).catch(() => {});
                                        await conn.sendMessage(ownerTarget, { audio: buf, mimetype: mObj.mimetype || 'audio/mp4', ptt: !!mObj.ptt }).catch(() => {});
                                    } else if (mKind === 'sticker') {
                                        await conn.sendMessage(ownerTarget, { text: header + '🏷️ *Deleted Sticker:*' }).catch(() => {});
                                        await conn.sendMessage(ownerTarget, { sticker: buf }).catch(() => {});
                                    }
                                }
                            }
                        }
                    } else if (mek.key?.id && !mek.key.fromMe && mek.message && !mek.message.protocolMessage && mek.key.remoteJid !== 'status@broadcast') {
                        cacheForAntiDelete(mek.key.id, {
                            mek,
                            from: mek.key.remoteJid,
                            sender: mek.key.participant || mek.key.remoteJid,
                            pushName: mek.pushName || ''
                        });
                    }
                } catch (e) {
                    console.log('Anti-Delete runtime error:', e.message);
                }

                //========== ANTI-EDIT MESSAGE LOGGER ==========
                if (config.ANTI_EDIT === "true" && !mek.key.fromMe) {
                    try {
                        const editedProto =
                            mek.message?.protocolMessage?.editedMessage ||
                            mek.message?.editedMessage?.message?.protocolMessage?.editedMessage ||
                            null;
                        const origKey =
                            mek.message?.protocolMessage?.key ||
                            mek.message?.editedMessage?.message?.protocolMessage?.key ||
                            null;

                        if (editedProto && origKey?.id) {
                            const newText =
                                editedProto.conversation ||
                                editedProto.extendedTextMessage?.text ||
                                editedProto.imageMessage?.caption ||
                                editedProto.videoMessage?.caption ||
                                '';
                            if (newText) {
                                const prev = msgTextCache.get(origKey.id);
                                const oldText = prev?.text || '(Purana text cache mein nahi mila)';
                                const editorJid = mek.key.participant || mek.key.remoteJid || '';
                                const editorNum = editorJid.split('@')[0];
                                const editorLabel = mek.pushName ? `${mek.pushName} (+${editorNum})` : `+${editorNum}`;
                                const ownerTarget = ownerNumber[0] ? `${ownerNumber[0]}@s.whatsapp.net` : normalizeJid(conn.user?.id);

                                cacheMessageText(origKey.id, {
                                    text: newText,
                                    from: mek.key.remoteJid,
                                    sender: editorJid,
                                    pushName: mek.pushName || ''
                                });

                                if (ownerTarget && oldText !== newText) {
                                    await conn.sendMessage(ownerTarget, {
                                        text:
                                            `✏️ *MESSAGE EDITED DETECTED*\n\n` +
                                            `👤 *From:* ${editorLabel}\n` +
                                            `💬 *Chat:* ${mek.key.remoteJid?.endsWith('@g.us') ? 'Group' : 'Private DM'}\n\n` +
                                            `📜 *Before (Old):*\n${oldText}\n\n` +
                                            `🆕 *After (Edited):*\n${newText}`
                                    }).catch(() => {});
                                }
                            }
                        }
                    } catch (e) {
                        console.log('Anti-edit error:', e.message);
                    }
                }

                //========== CACHE VIEW-ONCE MEDIA BY ID (for .vv / .vv2 replies) ==========
                global.__viewOnceCache = global.__viewOnceCache || new Map();
                try {
                    let _vvRaw = mek.message;
                    if (_vvRaw?.ephemeralMessage?.message) _vvRaw = _vvRaw.ephemeralMessage.message;
                    let _vvCached =
                        _vvRaw?.viewOnceMessage?.message ||
                        _vvRaw?.viewOnceMessageV2?.message ||
                        _vvRaw?.viewOnceMessageV2Extension?.message ||
                        null;
                    if (!_vvCached) {
                        if (_vvRaw?.imageMessage?.viewOnce) _vvCached = { imageMessage: _vvRaw.imageMessage };
                        else if (_vvRaw?.videoMessage?.viewOnce) _vvCached = { videoMessage: _vvRaw.videoMessage };
                        else if (_vvRaw?.audioMessage?.viewOnce) _vvCached = { audioMessage: _vvRaw.audioMessage };
                    }
                    if (_vvCached && mek.key?.id) {
                        global.__viewOnceCache.set(mek.key.id, { vvInner: _vvCached, ts: Date.now() });
                        if (global.__viewOnceCache.size > 200) {
                            const oldestKey = global.__viewOnceCache.keys().next().value;
                            global.__viewOnceCache.delete(oldestKey);
                        }
                    }
                } catch (_) {}

                //========== AUTO ANTI VIEW-ONCE ==========
                if (config.ANTI_VV === "true" && !mek.key.fromMe) {
                    try {
                        let rawMsg = mek.message;
                        if (rawMsg?.ephemeralMessage?.message) {
                            rawMsg = rawMsg.ephemeralMessage.message;
                        }
                        let vvInner =
                            rawMsg?.viewOnceMessage?.message ||
                            rawMsg?.viewOnceMessageV2?.message ||
                            rawMsg?.viewOnceMessageV2Extension?.message ||
                            null;

                        if (!vvInner) {
                            if (rawMsg?.imageMessage?.viewOnce) vvInner = { imageMessage: rawMsg.imageMessage };
                            else if (rawMsg?.videoMessage?.viewOnce) vvInner = { videoMessage: rawMsg.videoMessage };
                            else if (rawMsg?.audioMessage?.viewOnce) vvInner = { audioMessage: rawMsg.audioMessage };
                        }

                        if (vvInner) {
                            const targetJid =
                                config.ANTI_VV_MODE === 'same'
                                    ? mek.key.remoteJid
                                    : (ownerNumber[0] ? `${ownerNumber[0]}@s.whatsapp.net` : normalizeJid(conn.user?.id));

                            const senderTag = (mek.key.participant || mek.key.remoteJid || '').split('@')[0];
                            const senderLabel = mek.pushName ? `${mek.pushName} (+${senderTag})` : `+${senderTag}`;

                            const downloadVVBuffer = async (mediaObj, mediaType) => {
                                const stream = await downloadContentFromMessage(mediaObj, mediaType);
                                let buffer = Buffer.from([]);
                                for await (const chunk of stream) {
                                    buffer = Buffer.concat([buffer, chunk]);
                                }
                                return buffer;
                            };

                            if (vvInner.imageMessage && targetJid) {
                                const buffer = await downloadVVBuffer(vvInner.imageMessage, 'image');
                                const origCap = vvInner.imageMessage.caption ? `
📝 ${vvInner.imageMessage.caption}` : '';
                                await conn.sendMessage(targetJid, {
                                    image: buffer,
                                    caption: `👁️ *ANTI VIEW-ONCE UNLOCKED*
👤 From: ${senderLabel}${origCap}`
                                }, { quoted: mek });
                            } else if (vvInner.videoMessage && targetJid) {
                                const buffer = await downloadVVBuffer(vvInner.videoMessage, 'video');
                                const origCap = vvInner.videoMessage.caption ? `
📝 ${vvInner.videoMessage.caption}` : '';
                                await conn.sendMessage(targetJid, {
                                    video: buffer,
                                    caption: `👁️ *ANTI VIEW-ONCE UNLOCKED*
👤 From: ${senderLabel}${origCap}`
                                }, { quoted: mek });
                            } else if (vvInner.audioMessage && targetJid) {
                                const buffer = await downloadVVBuffer(vvInner.audioMessage, 'audio');
                                await conn.sendMessage(targetJid, {
                                    audio: buffer,
                                    mimetype: vvInner.audioMessage.mimetype || 'audio/mp4',
                                    ptt: Boolean(vvInner.audioMessage.ptt)
                                }, { quoted: mek });
                            }
                        }
                    } catch (e) {
                        console.log('Anti-VV error:', e.message);
                    }
                }

                const m = sms(conn, mek)
                const type = getContentType(mek.message)
                const rawFrom = mek.key.remoteJid
                if (!rawFrom) continue;
                const quoted = type == 'extendedTextMessage' && mek.message.extendedTextMessage.contextInfo != null ? mek.message.extendedTextMessage.contextInfo.quotedMessage || [] : []
                const extractInteractiveReply = (msgObj) => {
                    try {
                        const nativeJson = msgObj?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
                        if (nativeJson) {
                            const parsed = JSON.parse(nativeJson);
                            if (parsed?.id) return String(parsed.id);
                        }
                    } catch (_) {}
                    return (
                        msgObj?.buttonsResponseMessage?.selectedButtonId ||
                        msgObj?.templateButtonReplyMessage?.selectedId ||
                        msgObj?.listResponseMessage?.singleSelectReply?.selectedRowId ||
                        ''
                    );
                };
                const body = (
                    (type === 'conversation') ? mek.message.conversation :
                    (type === 'extendedTextMessage') ? mek.message.extendedTextMessage.text :
                    (type === 'imageMessage') && mek.message.imageMessage.caption ? mek.message.imageMessage.caption :
                    (type === 'videoMessage') && mek.message.videoMessage.caption ? mek.message.videoMessage.caption :
                    extractInteractiveReply(mek.message)
                ) || ''
                const isCmd = body.trim().startsWith(prefix)
                const command = isCmd ? body.slice(prefix.length).trim().split(/\s+/).shift().toLowerCase() : ''
                const args = body.trim().split(/ +/).slice(1)
                const q = args.join(' ')
                const isGroup = rawFrom.endsWith('@g.us')
                const botNumber2 = normalizeJid(conn.user?.id)
                const botNumber = botNumber2.split('@')[0]
                const isOwnLid = Boolean(conn.user?.lid && sameJid(rawFrom, conn.user.lid));
                const from = (mek.key.fromMe && !isGroup && isOwnLid && botNumber2) ? botNumber2 : rawFrom
                if (m && m.chat !== from) m.chat = from
                const sender = mek.key.fromMe ? botNumber2 : normalizeJid(mek.key.participant || rawFrom)
                const senderNumber = sender.split('@')[0]
                const pushname = mek.pushName || 'Sin Nombre'
                if (body && mek.key?.id && !mek.key.fromMe) {
                    cacheMessageText(mek.key.id, { text: body, from, sender, pushName: pushname });
                }
                const isMe = mek.key.fromMe || sameJid(sender, botNumber2) || (conn.user?.lid && sameJid(from, conn.user.lid))
                const isOwner = ownerNumber.includes(senderNumber) || isMe || heavyStore.isSudo(senderNumber)
                if (mek.key.fromMe && type && type !== 'protocolMessage' && type !== 'senderKeyDistributionMessage') {
                    console.log(`[SELF-MSG] upsert=${upsertType} chat=${from} type=${type} isCmd=${isCmd} body=${JSON.stringify((body || '').slice(0, 40))}`);
                }

                // AFK Auto-Off & Auto-Responder + Smart Presence
                try {
                    const afkState = heavyStore.getAfk();
                    if (afkState.active) {
                        if (mek.key.fromMe && !/^(\.|!)?(afk|unafk)/i.test((body || '').trim())) {
                            heavyStore.setAfk(false);
                        } else if (!mek.key.fromMe) {
                            const ownerJidMain = ownerNumber[0] ? `${ownerNumber[0]}@s.whatsapp.net` : '';
                            const mentionedJids = mek.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
                            const quotedSender = mek.message?.extendedTextMessage?.contextInfo?.participant || '';
                            const taggedOwner = !isGroup || (ownerJidMain && (mentionedJids.includes(ownerJidMain) || quotedSender === ownerJidMain));
                            if (taggedOwner) {
                                const lastAfk = afkReplyThrottle.get(from) || 0;
                                if (Date.now() - lastAfk > 60000) {
                                    afkReplyThrottle.set(from, Date.now());
                                    const mins = Math.max(1, Math.floor((Date.now() - (afkState.since || Date.now())) / 60000));
                                    await conn.sendMessage(from, {
                                        text: `💤 *Owner is AFK (${mins} min se offline)*\n📝 *Reason:* ${afkState.reason}`
                                    }, { quoted: mek }).catch(() => {});
                                }
                            }
                        }
                    }
                    if (!mek.key.fromMe && config.GHOST_MODE !== 'true') {
                        const pres = heavyStore.readHeavy().presence || {};
                        if (pres.autotype) {
                            conn.sendPresenceUpdate('composing', from).catch(() => {});
                            setTimeout(() => conn.sendPresenceUpdate('paused', from).catch(() => {}), 2500);
                        } else if (pres.autorecord) {
                            conn.sendPresenceUpdate('recording', from).catch(() => {});
                            setTimeout(() => conn.sendPresenceUpdate('paused', from).catch(() => {}), 2500);
                        }
                    }
                } catch (_) {}

                //========== SILENT ALREADY-POSTED STATUS SAVE TO OWNER DM ==========
                if (config.SILENT_STATUS_SAVE === 'true' && isOwner && body) {
                    try {
                        const ctxInfo = mek.message?.extendedTextMessage?.contextInfo;
                        const quotedSt = ctxInfo?.quotedMessage;
                        const isStatusReply = ctxInfo?.remoteJid === 'status@broadcast' && Boolean(quotedSt);
                        if (isStatusReply) {
                            const triggers = String(config.SILENT_STATUS_WORDS || 'nice,wow,wah,🔥,❤️')
                                .split(',')
                                .map(w => w.trim().toLowerCase())
                                .filter(Boolean);
                            const cleanBody = body.trim().toLowerCase();
                            if (triggers.includes(cleanBody)) {
                                const ownerTarget = ownerNumber[0]
                                    ? `${ownerNumber[0]}@s.whatsapp.net`
                                    : botNumber2;
                                const stOwnerNum = (ctxInfo.participant || from || '').split('@')[0];
                                const stInner =
                                    quotedSt.ephemeralMessage?.message ||
                                    quotedSt.viewOnceMessage?.message ||
                                    quotedSt.viewOnceMessageV2?.message ||
                                    quotedSt;

                                const dlQuietBuf = async (mediaObj, mediaType) => {
                                    const stream = await downloadContentFromMessage(mediaObj, mediaType);
                                    let buffer = Buffer.from([]);
                                    for await (const chunk of stream) {
                                        buffer = Buffer.concat([buffer, chunk]);
                                    }
                                    return buffer;
                                };

                                if (stInner?.imageMessage && ownerTarget) {
                                    const buf = await dlQuietBuf(stInner.imageMessage, 'image');
                                    const cap = stInner.imageMessage.caption ? `\n📝 ${stInner.imageMessage.caption}` : '';
                                    await conn.sendMessage(ownerTarget, {
                                        image: buf,
                                        caption: `🤫 *SILENT STATUS SAVED*\n👤 From: +${stOwnerNum}${cap}`
                                    }).catch(() => {});
                                } else if (stInner?.videoMessage && ownerTarget) {
                                    const buf = await dlQuietBuf(stInner.videoMessage, 'video');
                                    const cap = stInner.videoMessage.caption ? `\n📝 ${stInner.videoMessage.caption}` : '';
                                    await conn.sendMessage(ownerTarget, {
                                        video: buf,
                                        caption: `🤫 *SILENT STATUS SAVED*\n👤 From: +${stOwnerNum}${cap}`
                                    }).catch(() => {});
                                } else if (stInner?.audioMessage && ownerTarget) {
                                    const buf = await dlQuietBuf(stInner.audioMessage, 'audio');
                                    await conn.sendMessage(ownerTarget, {
                                        audio: buf,
                                        mimetype: stInner.audioMessage.mimetype || 'audio/mp4',
                                        ptt: Boolean(stInner.audioMessage.ptt)
                                    }).catch(() => {});
                                } else if (ownerTarget) {
                                    const stText = stInner?.extendedTextMessage?.text || stInner?.conversation || '';
                                    if (stText) {
                                        await conn.sendMessage(ownerTarget, {
                                            text: `🤫 *SILENT TEXT STATUS SAVED*\n👤 From: +${stOwnerNum}\n\n${stText}`
                                        }).catch(() => {});
                                    }
                                }
                            }
                        }
                    } catch (e) {
                        console.log('Silent status save error:', e.message);
                    }
                }

                /*
                 * A failed groupMetadata request used to return {}, then the
                 * following participant/admin access threw and aborted the
                 * entire handler before command dispatch. Keep safe defaults
                 * and allow ordinary group commands to continue.
                 */
                let groupMetadata = null
                let groupName = ''
                let participants = []
                let groupAdmins = []

                if (isGroup) {
                    try {
                        groupMetadata = await withTimeout(
                            conn.groupMetadata(from),
                            10000,
                            'Group metadata timed out',
                        )
                        groupName = groupMetadata?.subject || ''
                        participants = Array.isArray(groupMetadata?.participants)
                            ? groupMetadata.participants
                            : []
                        groupAdmins = await getGroupAdmins(participants)
                        if (!Array.isArray(groupAdmins)) groupAdmins = []
                    } catch (e) {
                        console.log('Group metadata error:', e.message)
                    }
                }

                const isBotAdmins = isGroup ? groupAdmins.some(admin => sameJid(admin, botNumber2)) : false
                const isAdmins = isGroup ? groupAdmins.some(admin => sameJid(admin, sender)) : false
                const isReact = Boolean(m?.message?.reactionMessage)
                const reply = async (teks) => {
                    try {
                        return await conn.sendMessage(from, { text: teks, contextInfo: globalContextInfo }, { quoted: mek });
                    } catch (e) {
                        console.log('reply fallback:', e.message);
                        const fallbackTarget = (mek.key.fromMe && !isGroup && conn.user?.lid && sameJid(from, conn.user.lid) && botNumber2) ? botNumber2 : from;
                        return await conn.sendMessage(fallbackTarget, { text: teks }, { quoted: mek }).catch(() => null);
                    }
                }

                //===================================================
                conn.decodeJid = jid => {
                    if (!jid) return jid;
                    if (/:\d+@/gi.test(jid)) {
                        let decode = jidDecode(jid) || {};
                        return (
                            (decode.user &&
                                decode.server &&
                                decode.user + '@' + decode.server) ||
                            jid
                        );
                    } else return jid;
                };

                //===================================================
                conn.copyNForward = async (jid, message, forceForward = false, options = {}) => {
                    let vtype
                    if (options.readViewOnce) {
                        message.message = message.message && message.message.ephemeralMessage && message.message.ephemeralMessage.message ? message.message.ephemeralMessage.message : (message.message || undefined)
                        vtype = Object.keys(message.message.viewOnceMessage.message)[0]
                        delete (message.message && message.message.ignore ? message.message.ignore : (message.message || undefined))
                        delete message.message.viewOnceMessage.message[vtype].viewOnce
                        message.message = {
                            ...message.message.viewOnceMessage.message
                        }
                    }

                    let mtype = Object.keys(message.message)[0]
                    let content = await generateForwardMessageContent(message, forceForward)
                    let ctype = Object.keys(content)[0]
                    let context = {}
                    if (mtype != "conversation") context = message.message[mtype].contextInfo
                    content[ctype].contextInfo = {
                        ...context,
                        ...content[ctype].contextInfo
                    }
                    const waMessage = await generateWAMessageFromContent(jid, content, options ? {
                        ...content[ctype],
                        ...options,
                        ...(options.contextInfo ? {
                            contextInfo: {
                                ...content[ctype].contextInfo,
                                ...options.contextInfo
                            }
                        } : {})
                    } : {})
                    await conn.relayMessage(jid, waMessage.message, { messageId: waMessage.key.id })
                    return waMessage
                }

                //=================================================
                conn.downloadAndSaveMediaMessage = async (message, filename, attachExtension = true) => {
                    let quoted = message.msg ? message.msg : message
                    let mime = (message.msg || message).mimetype || ''
                    let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0]
                    const stream = await downloadContentFromMessage(quoted, messageType)
                    let buffer = Buffer.from([])
                    for await (const chunk of stream) {
                        buffer = Buffer.concat([buffer, chunk])
                    }
                    let type = await FileType.fromBuffer(buffer)
                    const trueFileName = attachExtension && type?.ext ? (filename + '.' + type.ext) : filename
                    await fs.writeFileSync(trueFileName, buffer)
                    return trueFileName
                }

                //=================================================
                conn.downloadMediaMessage = async (message) => {
                    let mime = (message.msg || message).mimetype || ''
                    let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0]
                    const stream = await downloadContentFromMessage(message, messageType)
                    let buffer = Buffer.from([])
                    for await (const chunk of stream) {
                        buffer = Buffer.concat([buffer, chunk])
                    }
                    return buffer
                }

                //================================================
                conn.sendFileUrl = async (jid, url, caption, quoted, options = {}) => {
                    try {
                        let mime = '';
                        let res = await axios.head(url)
                        mime = res.headers['content-type']
                        if (mime.split("/")[1] === "gif") {
                            return conn.sendMessage(jid, { video: await getBuffer(url), caption: caption, gifPlayback: true, contextInfo: globalContextInfo, ...options }, { quoted: quoted, ...options })
                        }
                        let type = mime.split("/")[0] + "Message"
                        if (mime === "application/pdf") {
                            return conn.sendMessage(jid, { document: await getBuffer(url), mimetype: 'application/pdf', caption: caption, contextInfo: globalContextInfo, ...options }, { quoted: quoted, ...options })
                        }
                        if (mime.split("/")[0] === "image") {
                            return conn.sendMessage(jid, { image: await getBuffer(url), caption: caption, contextInfo: globalContextInfo, ...options }, { quoted: quoted, ...options })
                        }
                        if (mime.split("/")[0] === "video") {
                            return conn.sendMessage(jid, { video: await getBuffer(url), caption: caption, mimetype: 'video/mp4', contextInfo: globalContextInfo, ...options }, { quoted: quoted, ...options })
                        }
                        if (mime.split("/")[0] === "audio") {
                            return conn.sendMessage(jid, { audio: await getBuffer(url), caption: caption, mimetype: 'audio/mpeg', contextInfo: globalContextInfo, ...options }, { quoted: quoted, ...options })
                        }
                    } catch (e) {
                        console.log('sendFileUrl error:', e.message);
                        return null;
                    }
                }

                //==========================================================
                conn.cMod = (jid, copy, text = '', sender = conn.user.id, options = {}) => {
                    let mtype = Object.keys(copy.message)[0]
                    let isEphemeral = mtype === 'ephemeralMessage'
                    if (isEphemeral) {
                        mtype = Object.keys(copy.message.ephemeralMessage.message)[0]
                    }
                    let msg = isEphemeral ? copy.message.ephemeralMessage.message : copy.message
                    let content = msg[mtype]
                    if (typeof content === 'string') msg[mtype] = text || content
                    else if (content.caption) content.caption = text || content.caption
                    else if (content.text) content.text = text || content.text
                    if (typeof content !== 'string') msg[mtype] = {
                        ...content,
                        ...options
                    }
                    if (copy.key.participant) sender = copy.key.participant = sender || copy.key.participant
                    if (copy.key.remoteJid.includes('@s.whatsapp.net')) sender = sender || copy.key.remoteJid
                    else if (copy.key.remoteJid.includes('@broadcast')) sender = sender || copy.key.remoteJid
                    copy.key.remoteJid = jid
                    copy.key.fromMe = sameJid(sender, conn.user.id)

                    return (proto.WebMessageInfo.create || proto.WebMessageInfo.fromObject)(copy)
                }

                //=====================================================
                conn.getFile = async (PATH, save) => {
                    try {
                        let res
                        let data = Buffer.isBuffer(PATH)
                            ? PATH
                            : /^data:.*?\/.*?;base64,/i.test(PATH)
                                ? safeBufferFrom(PATH.split`,`[1], 'base64')
                                : /^https?:\/\//.test(PATH)
                                    ? await (res = await getBuffer(PATH))
                                    : fs.existsSync(PATH)
                                        ? fs.readFileSync(PATH)
                                        : typeof PATH === 'string'
                                            ? PATH
                                            : Buffer.alloc(0)
                        let type = await FileType.fromBuffer(data) || {
                            mime: 'application/octet-stream',
                            ext: '.bin'
                        }
                        let filename = path.join(tempDir, new Date * 1 + '.' + String(type.ext).replace(/^\./, ''))
                        if (data && save) await fs.promises.writeFile(filename, data)
                        return {
                            res,
                            filename,
                            size: await getSizeMedia(data),
                            ...type,
                            data
                        }
                    } catch (e) {
                        console.log('getFile error:', e.message);
                        return {
                            res: null,
                            filename: null,
                            size: 0,
                            mime: 'application/octet-stream',
                            ext: '.bin',
                            data: Buffer.alloc(0)
                        }
                    }
                }

                //=====================================================
                conn.sendFile = async (jid, PATH, fileName, quoted = {}, options = {}) => {
                    try {
                        let types = await conn.getFile(PATH, true)
                        let { filename, size, ext, mime, data } = types
                        let type = '',
                            mimetype = mime,
                            pathFile = filename
                        if (options.asDocument) type = 'document'
                        if (options.asSticker || /webp/.test(mime)) {
                            let { writeExif } = require('./exif.js')
                            let media = { mimetype: mime, data }
                            pathFile = await writeExif(media, { packname: config.packname, author: config.packname, categories: options.categories ? options.categories : [] })
                            await fs.promises.unlink(filename)
                            type = 'sticker'
                            mimetype = 'image/webp'
                        } else if (/image/.test(mime)) type = 'image'
                        else if (/video/.test(mime)) type = 'video'
                        else if (/audio/.test(mime)) type = 'audio'
                        else type = 'document'
                        await conn.sendMessage(jid, {
                            [type]: { url: pathFile },
                            mimetype,
                            fileName,
                            contextInfo: globalContextInfo,
                            ...options
                        }, { quoted, ...options })
                        return fs.promises.unlink(pathFile)
                    } catch (e) {
                        console.log('sendFile error:', e.message);
                        return null;
                    }
                }

                //=====================================================
                conn.parseMention = async (text) => {
                    return [...text.matchAll(/@([0-9]{5,16}|0)/g)].map(v => v[1] + '@s.whatsapp.net')
                }

                //=====================================================
                conn.sendMedia = async (jid, mediaPath, fileName = '', caption = '', quoted = '', options = {}) => {
                    try {
                        let types = await conn.getFile(mediaPath, true)
                        let { mime, ext, res, data, filename } = types
                        if ((res && res.status !== 200) || (Buffer.isBuffer(data) && data.length <= 65536)) {
                            try { throw { json: JSON.parse(data.toString()) } } catch (e) { if (e.json) throw e.json }
                        }
                        let type = '',
                            mimetype = mime,
                            pathFile = filename
                        if (options.asDocument) type = 'document'
                        if (options.asSticker || /webp/.test(mime)) {
                            let { writeExif } = require('./exif')
                            let media = { mimetype: mime, data }
                            pathFile = await writeExif(media, { packname: options.packname ? options.packname : config.packname, author: options.author ? options.author : config.author, categories: options.categories ? options.categories : [] })
                            await fs.promises.unlink(filename)
                            type = 'sticker'
                            mimetype = 'image/webp'
                        } else if (/image/.test(mime)) type = 'image'
                        else if (/video/.test(mime)) type = 'video'
                        else if (/audio/.test(mime)) type = 'audio'
                        else type = 'document'
                        await conn.sendMessage(jid, {
                            [type]: { url: pathFile },
                            caption,
                            mimetype,
                            fileName,
                            contextInfo: globalContextInfo,
                            ...options
                        }, { quoted, ...options })
                        return fs.promises.unlink(pathFile)
                    } catch (e) {
                        console.log('sendMedia error:', e.message);
                        return null;
                    }
                }

                //=====================================================
                conn.sendVideoAsSticker = async (jid, buff, options = {}) => {
                    try {
                        let buffer;
                        if (options && (options.packname || options.author)) {
                            buffer = await writeExifVid(buff, options);
                        } else {
                            buffer = await videoToWebp(buff);
                        }
                        await conn.sendMessage(
                            jid,
                            { sticker: { url: buffer }, contextInfo: globalContextInfo, ...options },
                            options
                        );
                    } catch (e) {
                        console.log('sendVideoAsSticker error:', e.message);
                    }
                };

                //=====================================================
                conn.sendImageAsSticker = async (jid, buff, options = {}) => {
                    try {
                        let buffer;
                        if (options && (options.packname || options.author)) {
                            buffer = await writeExifImg(buff, options);
                        } else {
                            buffer = await imageToWebp(buff);
                        }
                        await conn.sendMessage(
                            jid,
                            { sticker: { url: buffer }, contextInfo: globalContextInfo, ...options },
                            options
                        );
                    } catch (e) {
                        console.log('sendImageAsSticker error:', e.message);
                    }
                };

                //=====================================================
                conn.sendTextWithMentions = async (jid, text, quoted, options = {}) => conn.sendMessage(jid, { text: text, contextInfo: { mentionedJid: [...text.matchAll(/@(\d{0,16})/g)].map(v => v[1] + '@s.whatsapp.net'), ...globalContextInfo }, ...options }, { quoted })

                //=====================================================
                conn.sendImage = async (jid, mediaPath, caption = '', quoted = '', options) => {
                    try {
                        let buffer = Buffer.isBuffer(mediaPath) ? mediaPath : /^data:.*?\/.*?;base64,/i.test(mediaPath) ? safeBufferFrom(mediaPath.split`,`[1], 'base64') : /^https?:\/\//.test(mediaPath) ? await (await getBuffer(mediaPath)) : fs.existsSync(mediaPath) ? fs.readFileSync(mediaPath) : Buffer.alloc(0)
                        return await conn.sendMessage(jid, { image: buffer, caption: caption, contextInfo: globalContextInfo, ...options }, { quoted })
                    } catch (e) {
                        console.log('sendImage error:', e.message);
                        return null;
                    }
                }

                //=====================================================
                conn.sendText = (jid, text, quoted = '', options) => conn.sendMessage(jid, { text: text, contextInfo: globalContextInfo, ...options }, { quoted })

                //=====================================================
                conn.sendButtonText = (jid, buttons = [], text, footer, quoted = '', options = {}) => {
                    let buttonMessage = {
                        text,
                        footer,
                        buttons,
                        headerType: 2,
                        contextInfo: globalContextInfo,
                        ...options
                    }
                    conn.sendMessage(jid, buttonMessage, { quoted, ...options })
                }

                //=====================================================
                conn.send5ButImg = async (jid, text = '', footer = '', img, but = [], thumb, options = {}) => {
                    let message = await prepareWAMessageMedia({ image: img, jpegThumbnail: thumb }, { upload: conn.waUploadToServer })
                    var template = generateWAMessageFromContent(jid, (proto.Message.create || proto.Message.fromObject)({
                        templateMessage: {
                            hydratedTemplate: {
                                imageMessage: message.imageMessage,
                                "hydratedContentText": text,
                                "hydratedFooterText": footer,
                                "hydratedButtons": but
                            }
                        }
                    }), options)
                    conn.relayMessage(jid, template.message, { messageId: template.key.id })
                }

                //========== AUTO MESSAGE REACT (Whitelist/Blacklist + Smart Delay) ==========//
                if (!isReact && !isCmd && senderNumber !== botNumber) {
                    const blList = String(config.AUTO_REACT_BLACKLIST || '').split(',').map(v => v.trim()).filter(Boolean);
                    const savedNums = String(config.AUTO_REACT_WHITELIST || '').split(',').map(v => v.trim()).filter(Boolean);
                    const savedGroups = String(config.AUTO_REACT_GROUPS || '').split(',').map(v => v.trim()).filter(Boolean);
                    const chatNum = from.endsWith('@s.whatsapp.net') ? from.split('@')[0] : '';
                    const isBlocked = blList.includes(from) || (chatNum && blList.includes(chatNum)) || blList.includes(senderNumber);

                    const allowAll = String(config.REACT_ALL_CHATS) === 'true';
                    const allowSavedNums = String(config.REACT_SAVED_NUMS) === 'true';
                    const allowAllGroups = String(config.REACT_ALL_GROUPS) === 'true';
                    const allowSavedGroups = String(config.REACT_SAVED_GROUPS) === 'true';

                    const reactScope = String(config.AUTO_REACT_SCOPE || 'all').toLowerCase();
                    const scopeAllowed =
                        reactScope === 'all' ||
                        (reactScope === 'inbox' && !isGroup) ||
                        (reactScope === 'groups' && isGroup);

                    const targetMatched =
                        (allowAll && scopeAllowed) ||
                        (!isGroup && allowSavedNums && (savedNums.includes(from) || (chatNum && savedNums.includes(chatNum)))) ||
                        (isGroup && allowAllGroups) ||
                        (isGroup && allowSavedGroups && savedGroups.includes(from));

                    const reactDelayMs = Math.max(0, Number(config.REACT_DELAY_MS || 800));
                    const nowReact = Date.now();
                    const lastReact = reactThrottleMap.get(from) || 0;

                    if (!isBlocked && targetMatched && (nowReact - lastReact >= reactDelayMs)) {
                        let chosenEmoji = null;
                        const perChatEmojis = proStore.getChatEmojis(from, chatNum);
                        if (perChatEmojis && perChatEmojis.length) {
                            chosenEmoji = perChatEmojis[Math.floor(Math.random() * perChatEmojis.length)];
                        } else if (config.HEART_REACT === 'true') {
                            chosenEmoji = '❤️';
                        } else if (config.CUSTOM_REACT === 'true') {
                            const reactions = String(config.CUSTOM_REACT_EMOJIS || '🔥,💯,✨,❤️,😂,👍')
                                .split(',')
                                .map(e => e.trim())
                                .filter(Boolean);
                            if (reactions.length) {
                                chosenEmoji = reactions[Math.floor(Math.random() * reactions.length)];
                            }
                        } else if (config.AUTO_REACT === 'true') {
                            const reactions = ['😊', '👍', '😂', '💯', '🔥', '🙏', '🎉', '👏', '😎', '❤️'];
                            chosenEmoji = reactions[Math.floor(Math.random() * reactions.length)];
                        }

                        if (chosenEmoji) {
                            reactThrottleMap.set(from, nowReact);
                            void Promise.resolve(m.react(chosenEmoji)).catch(e => console.log('Auto react error:', e.message));
                        }
                    }
                }

                //========== LIVE CUSTOM AUTO-REPLY ==========//
                if (config.CUSTOM_AUTO_REPLY === 'true' && !isCmd && !mek.key.fromMe && body) {
                    try {
                        const matchedReply = proStore.getCustomReply(body);
                        if (matchedReply) {
                            const nowCr = Date.now();
                            const lastCr = customReplyThrottle.get(from) || 0;
                            if (nowCr - lastCr >= 2000) {
                                customReplyThrottle.set(from, nowCr);
                                void conn.sendMessage(from, { text: matchedReply }, { quoted: mek }).catch(() => {});
                            }
                        }
                    } catch (e) {
                        console.log('Custom auto-reply error:', e.message);
                    }
                }

                //========== SUITE GROUP GUARDS & LIVE AUTOMATIONS ==========//
                if (body && !mek.key.fromMe) {
                    pushChatLog(from, pushname, body);
                }
                if (isGroup && !mek.key.fromMe) {
                    suiteStore.recordActivity(from, sender);
                    try { heavyStore.addXp(from, sender, pushname, 5); } catch (_) {}
                    try {
                        if (!isAdmins && !isOwner && isBotAdmins) {
                            // Custom Anti-BadWord
                            if (body && heavyStore.getGroupToggle('antiBadWord', from)) {
                                const bWords = heavyStore.getBadWords(from);
                                const lowBody = body.toLowerCase();
                                if (bWords.some(w => lowBody.includes(w))) {
                                    await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
                                    await conn.sendMessage(from, {
                                        text: `🤬 *Anti-BadWord:* @${senderNumber}, group mein ghalat alfaaz mana hain!`,
                                        mentions: [sender]
                                    }).catch(() => {});
                                }
                            }
                            // Anti-TagAll (5+ mentions by non-admin)
                            const mJids = mek.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
                            if (heavyStore.getGroupToggle('antiTagAll', from) && mJids.length >= 5) {
                                await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
                                await conn.sendMessage(from, {
                                    text: `🛡️ *Anti-TagAll:* @${senderNumber}, mass-mention spam mana hai!`,
                                    mentions: [sender]
                                }).catch(() => {});
                            }
                            // Anti-Forward
                            const ctxInfo = mek.message?.extendedTextMessage?.contextInfo ||
                                mek.message?.imageMessage?.contextInfo ||
                                mek.message?.videoMessage?.contextInfo || {};
                            if (heavyStore.getGroupToggle('antiForward', from) && ctxInfo.isForwarded) {
                                await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
                            }
                        }
                    } catch (_) {}
                    try {
                        const gs = suiteStore.getGroupSetting(from);
                        if (!isAdmins && !isOwner && isBotAdmins) {
                            // Anti-Sticker
                            if (gs.antisticker && type === 'stickerMessage') {
                                await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
                            }
                            // Anti-Media
                            if (gs.antimedia && (type === 'imageMessage' || type === 'videoMessage')) {
                                await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
                            }
                            // Anti-Bot (detect typical bot message IDs from non-admins)
                            const msgId = String(mek.key?.id || '');
                            if (gs.antibot && (msgId.startsWith('BAE5') || msgId.startsWith('3EB0')) && senderNumber !== botNumber) {
                                await conn.sendMessage(from, {
                                    text: `🤖 *Anti-Bot:* Unofficial bot detected (@${senderNumber}). Removing...`,
                                    mentions: [sender]
                                }).catch(() => {});
                                await conn.groupParticipantsUpdate(from, [sender], 'remove').catch(() => {});
                            }
                            // Anti-Spam (5+ messages in 5s)
                            if (gs.antispam) {
                                const spKey = `${from}:${sender}`;
                                const nowSp = Date.now();
                                const times = (groupSpamMap.get(spKey) || []).filter(t => nowSp - t < 5000);
                                times.push(nowSp);
                                groupSpamMap.set(spKey, times);
                                if (times.length >= 5) {
                                    groupSpamMap.set(spKey, []);
                                    await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
                                    await conn.sendMessage(from, {
                                        text: `🚫 *Anti-Spam Warning:* @${senderNumber}, spam mat karein!`,
                                        mentions: [sender]
                                    }).catch(() => {});
                                }
                            }
                        }
                    } catch (e) {
                        console.log('Group guard runtime error:', e.message);
                    }
                }

                // Auto-Translate, Per-Chat AI Assistant, Auto-Link Downloader (non-command messages)
                if (!isCmd && !mek.key.fromMe && body) {
                    const suiteState = suiteStore.readSuite();
                    const nowAt = Date.now();
                    const lastAt = autoChatThrottle.get(from) || 0;

                    // Auto-Translate
                    const trLang = suiteState.autoTranslate?.[from];
                    if (trLang && body.length >= 2 && (nowAt - lastAt >= 1500)) {
                        autoChatThrottle.set(from, nowAt);
                        axios.get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(trLang)}&dt=t&q=${encodeURIComponent(body.slice(0, 600))}`, { timeout: 10000 })
                            .then(res => {
                                const translated = (res.data?.[0] || []).map(p => p?.[0] || '').join('').trim();
                                if (translated && translated.toLowerCase() !== body.trim().toLowerCase()) {
                                    void conn.sendMessage(from, { text: `🌐 *(${trLang.toUpperCase()}):* ${translated}` }, { quoted: mek }).catch(() => {});
                                }
                            }).catch(() => {});
                    }

                    // Per-Chat AI Auto-Responder
                    if (suiteState.aiChat?.[from] && body.length >= 2 && (nowAt - lastAt >= 2500)) {
                        autoChatThrottle.set(from, nowAt);
                        axios.get(`https://lance-frank-asta.onrender.com/api/gpt?q=${encodeURIComponent(body.slice(0, 500))}`, { timeout: 15000 })
                            .then(res => {
                                const ans = res.data?.message || res.data?.result || res.data?.response;
                                if (ans) void conn.sendMessage(from, { text: String(ans) }, { quoted: mek }).catch(() => {});
                            }).catch(() => {});
                    }

                    // Auto-Link Video Downloader (TikTok / Instagram / Facebook)
                    if (config.AUTO_DL === 'true' && (nowAt - lastAt >= 4000)) {
                        const urlMatch = body.match(/https?:\/\/(?:www\.|vm\.|vt\.|m\.)?(?:tiktok\.com|instagram\.com\/(?:reel|p|tv)|facebook\.com\/(?:watch|reel|share)|fb\.watch)[^\s]+/i);
                        if (urlMatch) {
                            autoChatThrottle.set(from, nowAt);
                            const linkUrl = urlMatch[0];
                            axios.get(`https://silva-api.vercel.app/download/tiktokdl?url=${encodeURIComponent(linkUrl)}`, { timeout: 15000 })
                                .then(res => {
                                    const vid = res.data?.result?.video || res.data?.video || res.data?.url;
                                    if (vid && /^https?:\/\//i.test(vid)) {
                                        void conn.sendMessage(from, { video: { url: vid }, caption: `📥 *Auto-Downloaded by ${config.BOT_NAME}*` }, { quoted: mek }).catch(() => {});
                                    }
                                }).catch(() => {});
                        }
                    }
                }

                //========== ANTI-SPAM DM FLOOD SHIELD ==========
                if (!isGroup && !isOwner && !mek.key.fromMe && heavyStore.readHeavy().antiSpamDm) {
                    try {
                        const nowDm = Date.now();
                        const rec = (dmSpamMap.get(sender) || []).filter(t => nowDm - t < 6000);
                        rec.push(nowDm);
                        dmSpamMap.set(sender, rec);
                        if (rec.length === 8) {
                            await conn.sendMessage(from, { text: '⚠️ *Anti-Spam Warning:* Inbox mein spam mat karein warna auto-block ho jayenge!' }).catch(() => {});
                        } else if (rec.length >= 12) {
                            dmSpamMap.delete(sender);
                            await conn.sendMessage(from, { text: '🚫 *Auto-Blocked:* Lagatar DM spam karne par aap ko block kar diya gaya hai.' }).catch(() => {});
                            await conn.updateBlockStatus(sender, 'block').catch(() => {});
                            const ownerTarget = ownerNumber[0] ? `${ownerNumber[0]}@s.whatsapp.net` : '';
                            if (ownerTarget) {
                                await conn.sendMessage(ownerTarget, { text: `🛡️ *Anti-Spam DM:* +${senderNumber} ko inbox flood karne par auto-block kar diya gaya.` }).catch(() => {});
                            }
                            continue;
                        }
                    } catch (_) {}
                }

                //==========WORKTYPE============
                if (!isOwner && config.MODE === "private") continue
                if (!isOwner && isGroup && config.MODE === "inbox") continue
                if (!isOwner && !isGroup && config.MODE === "groups") continue

                const events = require('./command')
                const cmdName = isCmd ? body.trim().slice(prefix.length).trim().split(/\s+/)[0].toLowerCase() : false;
                if (isCmd) {
                    const cmd = events.commands.find((cmd) => cmd.pattern === (cmdName)) || events.commands.find((cmd) => cmd.alias && cmd.alias.includes(cmdName))
                    if (cmd) {
                        if (!isOwner && heavyStore.isCmdBanned(senderNumber)) {
                            continue;
                        }
                        if (!isOwner && heavyStore.isCmdDisabled(cmdName)) {
                            await reply(`🔴 Command *\`.${cmdName}\`* abhi Owner ne temporary band ki hui hai.`);
                            continue;
                        }
                        // Fast Anti-Ban Rate Limit (Owner = 0ms delay, Others = CMD_COOLDOWN_MS default 1200ms)
                        if (!isOwner) {
                            const cdMs = Math.max(0, Number(config.CMD_COOLDOWN_MS || 1200));
                            const nowCd = Date.now();
                            const lastCmd = cmdCooldownMap.get(sender) || 0;
                            if (cdMs > 0 && (nowCd - lastCmd) < cdMs) {
                                continue;
                            }
                            cmdCooldownMap.set(sender, nowCd);
                        }
                        if (cmd.react) {
                            void conn.sendMessage(from, { react: { text: cmd.react, key: mek.key } })
                                .catch(e => console.log('Command react error:', e.message));
                        }

                        try {
                            console.log(`[CMD] .${cmdName} | from=${senderNumber} | chat=${from}`);
                            suiteStore.incrementCommandsRun();
                            await Promise.resolve(cmd.function(conn, mek, m, { from, quoted, body, isCmd, command, args, q, isGroup, sender, senderNumber, botNumber2, botNumber, pushname, isMe, isOwner, groupMetadata, groupName, participants, groupAdmins, isBotAdmins, isAdmins, reply }));
                        } catch (e) {
                            console.error("[PLUGIN ERROR] " + e);
                        }
                    }
                }

                for (const eventCommand of events.commands || []) {
                    try {
                        if (body && eventCommand.on === "body") {
                            await Promise.resolve(eventCommand.function(conn, mek, m, { from, l, quoted, body, isCmd, command, args, q, isGroup, sender, senderNumber, botNumber2, botNumber, pushname, isMe, isOwner, groupMetadata, groupName, participants, groupAdmins, isBotAdmins, isAdmins, reply }))
                        } else if (mek.q && eventCommand.on === "text") {
                            await Promise.resolve(eventCommand.function(conn, mek, m, { from, l, quoted, body, isCmd, command, args, q, isGroup, sender, senderNumber, botNumber2, botNumber, pushname, isMe, isOwner, groupMetadata, groupName, participants, groupAdmins, isBotAdmins, isAdmins, reply }))
                        } else if (
                            (eventCommand.on === "image" || eventCommand.on === "photo") &&
                            mek.type === "imageMessage"
                        ) {
                            await Promise.resolve(eventCommand.function(conn, mek, m, { from, l, quoted, body, isCmd, command, args, q, isGroup, sender, senderNumber, botNumber2, botNumber, pushname, isMe, isOwner, groupMetadata, groupName, participants, groupAdmins, isBotAdmins, isAdmins, reply }))
                        } else if (
                            eventCommand.on === "sticker" &&
                            mek.type === "stickerMessage"
                        ) {
                            await Promise.resolve(eventCommand.function(conn, mek, m, { from, l, quoted, body, isCmd, command, args, q, isGroup, sender, senderNumber, botNumber2, botNumber, pushname, isMe, isOwner, groupMetadata, groupName, participants, groupAdmins, isBotAdmins, isAdmins, reply }))
                        }
                    } catch (e) {
                        console.error("[EVENT ERROR] " + e);
                    }
                }
            } catch (e) {
                console.log('Messages.upsert error:', e.message);
            }
            }
        })

        // Handle decryption errors gracefully
        conn.ev.on('decryption.error', (error) => {
            console.log('Decryption error encountered, retrying...');
        });

        return conn;

    } catch (error) {
        botLogger.log('ERROR', 'Connection error: ' + (error.stack || error.message));
        isReconnecting = false;
        setTimeout(connectToWA, 5000);
    }
}

app.get("/", (req, res) => {
    const upSec = Math.floor(process.uptime());
    const hrs = Math.floor(upSec / 3600);
    const mins = Math.floor((upSec % 3600) / 60);
    const secs = upSec % 60;
    const ramMB = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);
    const cmdsRun = (suiteStore.readSuite().stats?.commandsRun) || 0;
    const totalCmds = (require('./command').commands || []).filter(c => c.pattern).length;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${config.BOT_NAME} — Live Status</title><style>body{margin:0;background:#0b0f1a;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh}.card{background:#12192b;border:1px solid #26324d;border-radius:16px;padding:28px 32px;max-width:440px;width:90%;box-shadow:0 20px 50px rgba(0,0,0,.45)}.badge{display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;background:${botConnectedState ? '#065f46' : '#7c2d12'};color:${botConnectedState ? '#6ee7b7' : '#fdba74'}}h1{margin:12px 0 4px;font-size:22px;color:#f8fafc}.sub{color:#94a3b8;font-size:13px;margin:0 0 20px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.box{background:#0b1222;border:1px solid #1e293b;border-radius:10px;padding:12px}.lbl{font-size:11px;color:#94a3b8;text-transform:uppercase}.val{font-size:18px;font-weight:700;color:#38bdf8;margin-top:4px}.foot{margin-top:18px;font-size:12px;color:#64748b;text-align:center}</style></head><body><div class="card"><span class="badge">${botConnectedState ? '● WHATSAPP ONLINE' : '● CONNECTING...'}</span><h1>${config.BOT_NAME}</h1><p class="sub">Owner: ${config.OWNER_NAME || 'Afzaal Khan'}</p><div class="grid"><div class="box"><div class="lbl">Uptime</div><div class="val">${hrs}h ${mins}m ${secs}s</div></div><div class="box"><div class="lbl">RAM Usage</div><div class="val">${ramMB} MB</div></div><div class="box"><div class="lbl">Loaded Cmds</div><div class="val">${totalCmds}</div></div><div class="box"><div class="lbl">Cmds Run</div><div class="val">${cmdsRun}</div></div></div><div class="foot">24/7 Live Keep-Alive Dashboard</div></div></body></html>`);
});

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        bot: config.BOT_NAME,
        connected: botConnectedState,
        uptimeSeconds: Math.floor(process.uptime()),
        ramMB: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1))
    });
});

app.listen(port, () => console.log(`Server listening on port http://localhost:${port}`));

setTimeout(() => {
    connectToWA()
}, 4000);
