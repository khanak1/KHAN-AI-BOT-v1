const fs = require('fs');
const path = require('path');
const os = require('os');
const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const config = require('./config');

async function writeExif(media, metadata = {}) {
    const outPath = path.join(os.tmpdir(), `khan_exif_${Date.now()}_${Math.floor(Math.random() * 1000)}.webp`);
    const buf = Buffer.isBuffer(media?.data) ? media.data : Buffer.from(media?.data || '');
    const sticker = new Sticker(buf, {
        pack: metadata.packname || config.BOT_NAME || 'ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭',
        author: metadata.author || config.OWNER_NAME || 'Afzaal Khan',
        type: StickerTypes.FULL,
        categories: Array.isArray(metadata.categories) ? metadata.categories : ['🎭'],
        quality: 75
    });
    const outBuf = await sticker.toBuffer();
    fs.writeFileSync(outPath, outBuf);
    return outPath;
}

module.exports = { writeExif };
