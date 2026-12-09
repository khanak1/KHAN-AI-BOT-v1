const { cmd } = require('../command');
const config = require('../config');

cmd({
  pattern: "owner",
  react: "🦋",
  desc: "Sends contact info of the bot owner.",
  category: "main",
  filename: __filename
},
async (conn, mek, m, { from, reply }) => {
  try {
    const ownerNumber = config.OWNER_NUMBER;
    const ownerName = config.OWNER_NAME;

    // Construct a professional vCard
    const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${ownerName}
TEL;type=CELL;type=VOICE;waid=${ownerNumber.replace('+', '')}:${ownerNumber}
END:VCARD`;

    // Send vCard Contact
    await conn.sendMessage(from, {
      contacts: {
        displayName: ownerName,
        contacts: [{ vcard }]
      }
    }, { quoted: mek });

    // Send Image with Caption
    await conn.sendMessage(from, {
      image: require('fs').readFileSync(require('path').join(__dirname, '../assets/banner.png')),
      caption: 
`╭━━〔 *⎈ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ⎈* 〕━━┈⊷
┃◈╭─────────────·๏
┃◈┃• *Owner Name:* ${ownerName}
┃◈┃• *Phone:* ${ownerNumber}
┃◈┃• *Bot Version:* 2.0.1
┃◈┃• *Team:* Afzaal Khan 🪽💜
┃◈└───────────┈⊷
╰──────────────┈⊷
📣 _Reach out for support, updates, or collabs!_

> 🔐 *Powered by ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`,
      contextInfo: {
        mentionedJid: [`${ownerNumber.replace('+', '')}@s.whatsapp.net`],
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
          newsletterJid: require('../config').CHANNEL_JID,
          newsletterName: require('../config').CHANNEL_NAME,
          serverMessageId: 143
        }
      }
    }, { quoted: mek });

  } catch (error) {
    console.error("[OWNER COMMAND ERROR]", error);
    reply(`❌ *An error occurred:* ${error.message}`);
  }
});