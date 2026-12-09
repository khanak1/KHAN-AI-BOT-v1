const fs = require('fs');
const path = require('path');
const {
    proto,
    generateWAMessageFromContent,
    prepareWAMessageMedia
} = require('@whiskeysockets/baileys');
const config = require('../config');

const DEFAULT_BANNER_PATH = path.join(__dirname, '../assets/banner.png');

/**
 * Sends a WhatsApp interactive tap-button message (nativeFlowMessage)
 * with an optional image header and automatic safe fallback.
 *
 * Each item in `buttons`:
 *   - Quick reply button: { text: "📜 Menu", id: ".menu" }
 *   - URL button:         { text: "📢 Channel", url: "https://..." }
 */
async function sendInteractiveButtons(conn, jid, {
    text = '',
    footer = `© ${config.BOT_NAME} | By ${config.OWNER_NAME}`,
    image = null,
    buttons = [],
    quoted = null,
    contextInfo = {}
} = {}) {
    try {
        const nativeButtons = buttons.map((btn) => {
            if (btn.url) {
                return {
                    name: 'cta_url',
                    buttonParamsJson: JSON.stringify({
                        display_text: btn.text,
                        url: btn.url,
                        merchant_url: btn.url
                    })
                };
            }
            return {
                name: 'quick_reply',
                buttonParamsJson: JSON.stringify({
                    display_text: btn.text,
                    id: btn.id || btn.text
                })
            };
        });

        let headerObj = {
            hasMediaAttachment: false
        };

        if (image) {
            const mediaInput = Buffer.isBuffer(image)
                ? { image }
                : (typeof image === 'string' && fs.existsSync(image))
                    ? { image: fs.readFileSync(image) }
                    : { image: { url: image } };

            const media = await prepareWAMessageMedia(mediaInput, {
                upload: conn.waUploadToServer
            });

            headerObj = {
                hasMediaAttachment: true,
                imageMessage: media.imageMessage
            };
        }

        const msgContent = {
            viewOnceMessage: {
                message: {
                    messageContextInfo: {
                        deviceListMetadata: {},
                        deviceListMetadataVersion: 2
                    },
                    interactiveMessage: proto.Message.InteractiveMessage.create({
                        body: proto.Message.InteractiveMessage.Body.create({ text }),
                        footer: proto.Message.InteractiveMessage.Footer.create({ text: footer }),
                        header: proto.Message.InteractiveMessage.Header.create(headerObj),
                        nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                            buttons: nativeButtons
                        }),
                        contextInfo
                    })
                }
            }
        };

        const waMsg = generateWAMessageFromContent(jid, msgContent, {
            quoted: quoted || undefined
        });

        await conn.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id });
        return waMsg;
    } catch (err) {
        console.log('Interactive button fallback:', err.message);
        // Safe fallback so command never fails even if WhatsApp rejects interactiveMessage
        const fallbackBtnList = buttons
            .filter(b => !b.url)
            .map(b => `• \`${b.id}\` — ${b.text}`)
            .join('\n');
        const fullText = fallbackBtnList ? `${text}\n\n${fallbackBtnList}` : text;

        if (image) {
            const imgPayload = Buffer.isBuffer(image)
                ? image
                : (typeof image === 'string' && fs.existsSync(image))
                    ? fs.readFileSync(image)
                    : { url: image };
            return await conn.sendMessage(jid, {
                image: imgPayload,
                caption: fullText,
                contextInfo
            }, { quoted: quoted || undefined });
        }

        return await conn.sendMessage(jid, {
            text: fullText,
            contextInfo
        }, { quoted: quoted || undefined });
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
