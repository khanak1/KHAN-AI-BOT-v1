const fs = require('fs');
const os = require('os');
const path = require('path');
const axios = require('axios');
const btch = require('btch-downloader');

let darkYt = null;
try { darkYt = require('@dark-yasiya/yt-dl.js'); } catch (_) {}

let youtubedl = null;
try { youtubedl = require('youtube-dl-exec'); } catch (_) {}

let ffmpegPath = null;
try { ffmpegPath = require('@ffmpeg-installer/ffmpeg').path; } catch (_) {}

let _innertubePromise = null;
async function getInnertube() {
    if (!_innertubePromise) {
        _innertubePromise = (async () => {
            const { Innertube } = await import('youtubei.js');
            return Innertube.create();
        })().catch((err) => {
            _innertubePromise = null;
            throw err;
        });
    }
    return _innertubePromise;
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function extractYoutubeId(url = '') {
    const match = String(url).match(/(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
}

function makeTempPath(ext) {
    return path.join(os.tmpdir(), `khan-dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`);
}

function safeUnlink(filePath) {
    if (!filePath) return;
    try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (_) {}
}

async function ytdlpDownload(url, opts = {}, ext = 'mp4') {
    if (!youtubedl) throw new Error('youtube-dl-exec not installed');
    const outPath = makeTempPath(ext);
    try {
        const flags = {
            output: outPath,
            noCheckCertificates: true,
            noPlaylist: true,
            noWarnings: true,
            ...opts
        };
        if (ffmpegPath) flags.ffmpegLocation = ffmpegPath;
        await youtubedl(url, flags);

        if (fs.existsSync(outPath)) {
            const buffer = fs.readFileSync(outPath);
            if (buffer.length > 0) return buffer;
        }
        // Fallback: yt-dlp may append extension when post-processing
        const base = outPath.replace(/\.[^.]+$/, '');
        for (const candidateExt of [ext, 'mp3', 'm4a', 'mp4', 'webm']) {
            const p = `${base}.${candidateExt}`;
            if (fs.existsSync(p)) {
                const buffer = fs.readFileSync(p);
                safeUnlink(p);
                if (buffer.length > 0) return buffer;
            }
        }
        throw new Error('yt-dlp produced an empty file');
    } finally {
        safeUnlink(outPath);
    }
}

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

    // 3. Local yt-dlp fallback
    try {
        const buffer = await ytdlpDownload(url, { format: 'best[ext=mp4]/best' }, 'mp4');
        return { buffer, title: 'Facebook Video', uploader: '' };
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
    const videoId = extractYoutubeId(url);
    const errors = [];

    // 1. Local yt-dlp via youtube-dl-exec (most reliable on Windows/PC, handles SABR & PoToken)
    if (youtubedl) {
        try {
            const opts = wantVideo
                ? {
                    format: 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
                    mergeOutputFormat: 'mp4'
                }
                : {
                    extractAudio: true,
                    audioFormat: 'mp3',
                    audioQuality: 0
                };
            const buffer = await ytdlpDownload(url, opts, wantVideo ? 'mp4' : 'mp3');
            return {
                buffer,
                mimetype: wantVideo ? 'video/mp4' : 'audio/mpeg',
                title: '',
                author: ''
            };
        } catch (err) {
            errors.push(`yt-dlp: ${err.message}`);
        }
    }

    // 2. Pure-JS youtubei.js Innertube fallback (no binary postinstall needed)
    if (videoId) {
        try {
            const yt = await getInnertube();
            for (const client of ['ANDROID', 'TV_EMBEDDED', 'WEB']) {
                try {
                    const stream = await yt.download(videoId, {
                        type: wantVideo ? 'video+audio' : 'audio',
                        quality: 'best',
                        format: 'mp4',
                        client
                    });
                    const chunks = [];
                    const reader = stream.getReader();
                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        if (value) chunks.push(Buffer.from(value));
                    }
                    const buffer = Buffer.concat(chunks);
                    if (buffer.length > 0) {
                        return {
                            buffer,
                            mimetype: wantVideo ? 'video/mp4' : 'audio/mp4',
                            title: '',
                            author: ''
                        };
                    }
                } catch (_) {}
            }
        } catch (err) {
            errors.push(`youtubei: ${err.message}`);
        }
    }

    // 3. btch-downloader youtube() fallback
    try {
        if (typeof btch.youtube === 'function') {
            const res = await btch.youtube(url);
            const mediaUrl = wantVideo
                ? (res?.mp4 || res?.video || res?.url)
                : (res?.mp3 || res?.audio || res?.url);
            if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
                return {
                    url: mediaUrl,
                    mimetype: wantVideo ? 'video/mp4' : 'audio/mpeg',
                    title: res?.title || '',
                    author: res?.author || ''
                };
            }
        }
    } catch (err) {
        errors.push(`btch: ${err.message}`);
    }

    // 4. @dark-yasiya/yt-dl.js fallback
    try {
        if (darkYt) {
            const fn = wantVideo ? darkYt.ytmp4 : darkYt.ytmp3;
            if (typeof fn === 'function') {
                const res = await fn(url);
                const mediaUrl = res?.download?.url || res?.result?.dl_link || res?.url || '';
                if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
                    return {
                        url: mediaUrl,
                        mimetype: wantVideo ? 'video/mp4' : 'audio/mpeg',
                        title: res?.result?.title || res?.title || '',
                        author: res?.result?.author || ''
                    };
                }
            }
        }
    } catch (err) {
        errors.push(`darkYt: ${err.message}`);
    }

    throw new Error(`Could not fetch YouTube ${format} (${errors.join(' | ') || 'all servers failed'})`);
}

module.exports = {
    downloadFacebook,
    downloadTiktok,
    downloadYoutube,
    extractYoutubeId
};
