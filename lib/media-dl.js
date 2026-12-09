const axios = require('axios');
const btch = require('btch-downloader');
let darkYt = null;
try { darkYt = require('@dark-yasiya/yt-dl.js'); } catch (_) {}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function downloadFacebook(url) {
    // 1. fdown.isuru.eu.org (yt-dlp + ffmpeg backed, supports /share/r/, /reel/, /watch/, fb.watch)
    for (const quality of ['best', '720p', '360p']) {
        try {
            const res = await axios.post(
                'https://fdown.isuru.eu.org/download',
                { url, quality },
                {
                    headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json' },
                    timeout: 30000
                }
            );
            const d = res.data || {};
            if (d.status === 'success' && d.download_url) {
                return {
                    url: d.download_url,
                    title: d.video_info?.title || 'Facebook Video',
                    uploader: d.video_info?.uploader || ''
                };
            }
        } catch (_) {}
    }

    // 2. btch-downloader fbdown fallback
    try {
        const res = await btch.fbdown(url);
        const vid = res?.HD || res?.hd || res?.Normal_video || res?.sd || '';
        if (vid) {
            return { url: vid, title: 'Facebook Video', uploader: '' };
        }
    } catch (_) {}

    throw new Error('Could not fetch Facebook video from any server');
}

async function downloadTiktok(url) {
    // 1. TikWM public API (no watermark)
    try {
        const res = await axios.get(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`, {
            headers: { 'User-Agent': UA, Accept: 'application/json' },
            timeout: 20000
        });
        const d = res.data?.data;
        if (res.data?.code === 0 && d && (d.hdplay || d.play)) {
            return {
                video: d.hdplay || d.play,
                audio: d.music || d.music_info?.play || '',
                title: d.title || 'TikTok Video',
                author: d.author?.nickname || d.author?.unique_id || 'TikTok User',
                username: d.author?.unique_id || '',
                likes: d.digg_count || 0,
                comments: d.comment_count || 0,
                shares: d.share_count || 0
            };
        }
    } catch (_) {}

    // 2. btch-downloader ttdl fallback
    try {
        const res = await btch.ttdl(url);
        const video = (Array.isArray(res?.video) ? res.video[0] : res?.video) || res?.nowm || '';
        const audio = (Array.isArray(res?.audio) ? res.audio[0] : res?.audio) || '';
        if (video) {
            return {
                video,
                audio,
                title: res?.title || 'TikTok Video',
                author: res?.title_audio || 'TikTok User',
                username: '',
                likes: 0,
                comments: 0,
                shares: 0
            };
        }
    } catch (_) {}

    throw new Error('Could not fetch TikTok video from any server');
}

async function downloadYoutube(url, format = 'mp3') {
    const wantVideo = format === 'mp4';

    // 1. btch-downloader youtube()
    try {
        if (typeof btch.youtube === 'function') {
            const res = await btch.youtube(url);
            const mediaUrl = wantVideo
                ? (res?.mp4 || res?.video || res?.url)
                : (res?.mp3 || res?.audio || res?.url);
            if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
                return {
                    url: mediaUrl,
                    title: res?.title || '',
                    author: res?.author || ''
                };
            }
        }
    } catch (_) {}

    // 2. @dark-yasiya/yt-dl.js
    try {
        if (darkYt) {
            const fn = wantVideo ? darkYt.ytmp4 : darkYt.ytmp3;
            if (typeof fn === 'function') {
                const res = await fn(url);
                const mediaUrl = res?.download?.url || res?.result?.dl_link || res?.url || '';
                if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
                    return {
                        url: mediaUrl,
                        title: res?.result?.title || res?.title || '',
                        author: res?.result?.author || ''
                    };
                }
            }
        }
    } catch (_) {}

    throw new Error(`Could not fetch YouTube ${format} from any server`);
}

module.exports = {
    downloadFacebook,
    downloadTiktok,
    downloadYoutube
};
