const { cmd } = require("../command");
const { downloadFacebook } = require("../lib/media-dl");

cmd({
  pattern: "fb",
  alias: ["facebook", "fbdl"],
  desc: "Download Facebook videos",
  category: "download",
  filename: __filename,
  use: "<Facebook URL>",
}, async (conn, m, store, { from, q, reply }) => {
  try {
    if (!q || !/^https?:\/\//i.test(q.trim())) {
      return reply("*`Need a valid Facebook URL`*\n\nExample: `.fb https://www.facebook.com/...`");
    }

    await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });

    const res = await downloadFacebook(q.trim());
    await conn.sendMessage(from, {
      video: { url: res.url },
      caption: `📥 *Facebook Video Downloaded*\n🎬 ${res.title || ''}\n\n- Powered By ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 💥 ✅`,
    }, { quoted: m });

  } catch (error) {
    console.error("FB Error:", error.message);
    reply(`❌ Error fetching the video: ${error.message}`);
  }
});