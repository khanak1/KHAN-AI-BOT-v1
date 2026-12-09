const { cmd } = require("../command");
const { searchImages } = require("../lib/media-dl");

cmd({
    pattern: "img",
    alias: ["pinterest", "image", "searchpin", "pin"],
    react: "🔍",
    desc: "Search and download images.",
    category: "fun",
    use: ".img <keywords>",
    filename: __filename
}, async (conn, mek, m, { reply, args, from }) => {
    try {
        const query = args.join(" ").trim();
        if (!query) {
            return reply("*❗ Please provide a search query.*\n\nExample: `.img islamic calligraphy`");
        }

        await reply(`*🔎 Searching images for:* ${query}...`);

        const images = await searchImages(query, 5);
        if (!images || images.length === 0) {
            return reply("*⚠️ No results found. Please try different keywords.*");
        }

        let sent = 0;
        for (const imgUrl of images) {
            try {
                await conn.sendMessage(
                    from,
                    {
                        image: { url: imgUrl },
                        caption: `*🔎 Results for:* ${query}\n\n> *Powered by ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ✨*`
                    },
                    { quoted: mek }
                );
                sent++;
            } catch (_) {}
        }

        if (sent === 0) {
            return reply("*⚠️ Found images but failed to send them. Try another query.*");
        }
    } catch (error) {
        console.error("IMG Error:", error.message);
        reply(`*❌ Image search failed:* ${error.message}`);
    }
});
