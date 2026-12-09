const ytSearch = require("yt-search");
const { cmd } = require("../command");
const { downloadYoutube } = require("../lib/media-dl");

cmd({
  pattern: "audio3",
  alias: ["spotify", "ytmusic", "play", "song"],
  react: "🎶",
  desc: "Download and send MP3 audio from YouTube or Spotify",
  category: "media",
  filename: __filename
}, async (client, message, details, context) => {
  const { from, q, reply } = context;

  if (!q) return reply("❌ *Which song should I fetch?* Please provide a song name or keywords.");

  reply("🎶 *ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 is processing your request...*\n🔍 Searching for your track...");

  try {
    const search = await ytSearch(q);
    const video = search.videos?.[0];
    if (!video) return reply("❌ *No matching songs found.* Try another title.");

    const dl = await downloadYoutube(video.url, "mp3");
    const audioUrl = dl.url;
    const songTitle = dl.title || video.title || "Song";
    const artistName = dl.author || video.author?.name || "YouTube";
    const thumbnail = video.thumbnail;

    await client.sendMessage(from, {
      image: { url: thumbnail },
      caption: `
🎧 *Now Playing:*
╭─────⊷
│ 🎶 *Title:* ${songTitle}
│ 🎤 *Artist:* ${artistName}
│ 🔗 *Source:* YouTube
╰─────⊷
🪄 _Delivered by ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭_ ✨
      `.trim()
    }, { quoted: message });

    await client.sendMessage(from, {
      audio: { url: audioUrl },
      mimetype: "audio/mpeg",
      ptt: false
    }, { quoted: message });

    await client.sendMessage(from, {
      document: { url: audioUrl },
      mimetype: "audio/mpeg",
      fileName: `${songTitle.replace(/[^a-zA-Z0-9 ]/g, "").trim() || "audio"}.mp3`
    }, { quoted: message });

  } catch (error) {
    console.error("❌ Audio Fetch Error:", error.message);
    reply(`⚠️ *All available servers failed to fetch your song.* Please try again later.\n\n🛠 ${error.message}`);
  }
});