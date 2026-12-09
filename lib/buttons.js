const fs = require('fs');
const path = require('path');
const config = require('../config');

const DEFAULT_BANNER_PATH = path.join(__dirname, '../assets/banner.png');

function sanitizeContextInfo(ctx) {
    if (!ctx || typeof ctx !== 'object') return undefined;
    const clean = { ...ctx };
    if (Array.isArray(clean.mentionedJid)) {
        clean.mentionedJid = clean.mentionedJid.filter(j => typeof j === 'string' && j.includes('@'));
        if (!clean.mentionedJid.length) delete clean.mentionedJid;
    }
    if (clean.forwardedNewsletterMessageInfo && !clean.forwardedNewsletterMessageInfo.newsletterJid) {
        delete clean.forwardedNewsletterMessageInfo;
        delete clean.isForwarded;
        delete clean.forwardingScore;
    }
    return Object.keys(clean).length ? clean : undefined;
}

/**
 * Sends a rich menu/card message with optional banner image and command list.
 * Uses standard image/text messages instead of nativeFlowMessage because WhatsApp
 * silently suppresses interactiveMessage on personal/companion accounts.
 */
async function sendInteractiveButtons(conn, jid, {
    text = '',
    footer = `© ${config.BOT_NAME} | By ${config.OWNER_NAME}`,
    image = null,
    buttons = [],
    quoted = null,
    contextInfo = {}
} = {}) {
    const cleanCtx = sanitizeContextInfo(contextInfo);
    const btnLines = (buttons || [])
        .map(b => b.url ? `• ${b.text}: ${b.url}` : `• \`${b.id || b.text}\` — ${b.text}`)
        .join('\n');
    const bodyText = String(text || '').trim();
    const fullText = [
        bodyText,
        btnLines ? `\n${btnLines}` : '',
        footer ? `\n_${footer}_` : ''
    ].filter(Boolean).join('\n');

    if (image) {
        const imgPayload = Buffer.isBuffer(image)
            ? image
            : (typeof image === 'string' && fs.existsSync(image))
                ? fs.readFileSync(image)
                : { url: image };
        try {
            return await conn.sendMessage(jid, {
                image: imgPayload,
                caption: fullText,
                ...(cleanCtx ? { contextInfo: cleanCtx } : {})
            }, { quoted: quoted || undefined });
        } catch (imgErr) {
            console.log('Menu image+ctx fallback:', imgErr.message);
            try {
                return await conn.sendMessage(jid, {
                    image: imgPayload,
                    caption: fullText
                }, { quoted: quoted || undefined });
            } catch (imgErr2) {
                console.log('Menu plain-text fallback:', imgErr2.message);
            }
        }
    }

    try {
        return await conn.sendMessage(jid, {
            text: fullText,
            ...(cleanCtx ? { contextInfo: cleanCtx } : {})
        }, { quoted: quoted || undefined });
    } catch (_) {
        return await conn.sendMessage(jid, { text: fullText });
    }
}

function getDefaultBanner() {
    if (config.ALIVE_IMG && /^https?:\/\//i.test(config.ALIVE_IMG)) {
        return config.ALIVE_IMG;
    }
    return fs.existsSync(DEFAULT_BANNER_PATH) ? fs.readFileSync(DEFAULT_BANNER_PATH) : null;
}

module.exports = {
    sendInteractiveButtons,
    getDefaultBanner
};
