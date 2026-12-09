const { sendInteractiveButtons, getDefaultBanner } = require('../lib/buttons');
const { cmd } = require('../command');
const os = require('os');
const { runtime } = require('../lib/functions');
const pkg = require('../package.json'); // Get version from package.json
const config = require('../config');

cmd({
  pattern: "alive",
  alias: ["status", "runtime", "uptime"],
  desc: "Check uptime and system status",
  category: "main",
  react: "💡",
  filename: __filename
}, async (conn, mek, m, {
  from, sender, reply
}) => {
  try {
    const usedMemMB = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
    const totalMemGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
    const up = runtime(process.uptime());

    const caption = `
╭━━〔 ✦ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ✦ 〕━━╮
┃ ⚙️ *Bot Status Report* ⚙️
┃
┃ 🧬 *Version:* ${pkg.version}
┃ ⏱ *Uptime:* ${up}
┃ 🧠 *Memory:* ${usedMemMB} MB / ${totalMemGB} GB
┃ 🖥 *Host:* ${os.hostname()}
┃ 👑 *Owner:* ${global?.config?.OWNER_NAME || "Afzaal Khan"}
┃ 💖 *Framework:* ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭
┃
╰━━━━━━━━━━━━━━━━━━━━╯
🔗 Powered by Afzaal Khan
`;

    const pfx = config.PREFIX || '.';
    await sendInteractiveButtons(conn, from, {
      image: getDefaultBanner(),
      text: caption,
      quoted: mek,
      buttons: [
        { text: '📜 Menu', id: `${pfx}menu` },
        { text: '⚡ Ping', id: `${pfx}ping` },
        { text: '👑 Owner', id: `${pfx}owner` },
        ...(config.CHANNEL_URL ? [{ text: '📢 Channel', url: config.CHANNEL_URL }] : [])
      ],
      contextInfo: {
        mentionedJid: [sender],
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
          newsletterJid: require('../config').CHANNEL_JID,
          newsletterName: require('../config').CHANNEL_NAME,
          serverMessageId: 143
        }
      }
    });

  } catch (e) {
    console.error("🔥 Error in .alive command:", e);
    reply(`❌ Error: ${e.message}`);
  }
});