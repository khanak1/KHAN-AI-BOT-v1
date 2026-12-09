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

  if (!q) return reply("❌ *Which song should I fetch?* Please provide a song name or YouTube link.");

  reply("🎶 *ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 is processing your request...*\n🔍 Searching and downloading your track...");

  try {
    const search = await ytSearch(q);
    const video = search.videos?.[0];
    if (!video) return reply("❌ *No matching songs found.* Try another title.");

    const dl = await downloadYoutube(video.url, "mp3");
    const mediaSource = dl.buffer ? dl.buffer : { url: dl.url };
    const mime = dl.mimetype || "audio/mpeg";
    const ext = mime.includes("mp4") ? "m4a" : "mp3";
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
      audio: mediaSource,
      mimetype: mime,
      ptt: false
    }, { quoted: message });

    await client.sendMessage(from, {
      document: mediaSource,
      mimetype: mime,
      fileName: `${songTitle.replace(/[^a-zA-Z0-9 ]/g, "").trim() || "audio"}.${ext}`
    }, { quoted: message });

  } catch (error) {
    console.error("❌ Audio Fetch Error:", error.message);
    reply(`⚠️ *All available servers failed to fetch your song.* Please try again later.\n\n🛠 ${error.message}`);
  }
});