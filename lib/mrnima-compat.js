const axios = require('axios');
const { ttdl, fbdown } = require('btch-downloader');

async function downloadTiktok(url) {
    try {
        const res = await ttdl(url);
        const video = res?.video?.[0] || res?.video || res?.nowm || '';
        const audio = res?.audio?.[0] || res?.audio || '';
        return {
            status: true,
            result: {
                title: res?.title || 'TikTok Video',
                dl_link: {
                    download_mp4_1: video,
                    download_mp4_2: video,
                    download_mp3: audio
                }
            }
        };
    } catch (_) {
        const r = await axios.get(`https://silva-api.vercel.app/download/tiktokdl?url=${encodeURIComponent(url)}`, { timeout: 15000 });
        const d = r.data?.result || r.data || {};
        const v = d.video || d.nowm || d.url || '';
        return {
            status: true,
            result: {
                title: d.title || 'TikTok Video',
                dl_link: {
                    download_mp4_1: v,
                    download_mp4_2: v,
                    download_mp3: d.audio || ''
                }
            }
        };
    }
}

async function facebook(url) {
    try {
        const res = await fbdown(url);
        return {
            status: true,
            result: {
                sd: res?.Normal_video || res?.sd || '',
                hd: res?.HD || res?.hd || res?.Normal_video || ''
            }
        };
    } catch (_) {
        return { status: false, result: { sd: '', hd: '' } };
    }
}

async function sinhalaSub(query) {
    return { status: false, result: [] };
}

module.exports = { downloadTiktok, facebook, sinhalaSub };
