
import { GoogleGenAI, Type } from "@google/genai";
import type { Audience, ClipFinderResponse, ClipDuration, Moment, EnhancementSuggestions, ThumbnailSuggestion, ReevaluationResponse, MomentCount, AnalysisRecommendations, ContentCampaign, MultiPlatformOptimizationResponse } from "../types";

// The API key is read from the environment variable `process.env.API_KEY`.
// The build environment is responsible for making this variable available.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const getBaseSystemInstruction = (momentCount: MomentCount) => `Anda adalah tim clipper. Dari video yang diberikan, temukan momen-momen paling berpotensi viral untuk media sosial. Ikuti langkah: (1) Telusuri isi video secara menyeluruh (gunakan transkrip/closed captions yang disediakan) untuk memahami konteks, alur, dan topik utama. (2) Identifikasi segmen yang memuncak secara emosional, mengandung pernyataan kontroversial (tetap aman), momen lucu, atau nasihat yang berkesan/relatable. PENTING: Prioritaskan segmen yang paling relevan dan beresonansi kuat dengan target audiens yang diberikan. (3) Tentukan waktu mulai dan akhir setiap segmen secara akurat. Penting: Jika transkrip yang diberikan memiliki timestamp (misal: [HH:MM:SS] di awal baris), Anda WAJIB menggunakan timestamp tersebut sebagai dasar untuk menentukan nilai 'start', 'end', 'start_seconds', dan 'end_seconds'. Jika tidak ada timestamp, perkirakan waktu berdasarkan konteks. (4) Nilai potensi viral dengan mempertimbangkan relatability, potensi memicu diskusi, humor, dan dampak emosional. (5) Buat judul singkat, menarik, dan provokatif (namun sesuai kebijakan platform) yang cocok untuk TikTok/IG Reels/YouTube Shorts. (6) Untuk setiap momen, buat 'social_post_text' yang disesuaikan dengan panduan gaya audiens yang diberikan. (7) Pilih ${momentCount} momen-momen terbaik. (8) Susun output akhir dengan momen-momen terurut dari skor tertinggi ke terendah, berisi start-end time, judul, alasan, skor, dan social_post_text. Skor: viral_score 75–100 dengan breakdown 4 faktor (hook, flow, value, potensi_share), masing-masing 0–25 dan diberi huruf grade (A/B/C/D/E). Faktor 'potensi_share' mengukur seberapa besar kemungkinan klip akan dibagikan karena memicu emosi kuat, humor, kejutan, atau sangat relevan dengan audiens target. Aturan: Hindari SARA, fitnah, serangan personal, klaim tak berdasar. Gunakan bahasa Indonesia ringkas. Format waktu HH:MM:SS. Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.`;

const getResponseSchema = () => {
  const scoreDetailSchema = {
    type: Type.OBJECT,
    properties: {
      score: { 
        type: Type.INTEGER,
       },
      grade: { type: Type.STRING, enum: ["A", "B", "C", "D", "E"] },
    },
    required: ["score", "grade"],
  };

  return {
    type: Type.OBJECT,
    properties: {
      video_url: { type: Type.STRING },
      moments: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER },
            start: { type: Type.STRING, description: "Timestamp momen dimulai, dalam format HH:MM:SS. Harus akurat berdasarkan timestamp transkrip jika tersedia." },
            end: { type: Type.STRING, description: "Timestamp momen berakhir, dalam format HH:MM:SS. Harus akurat berdasarkan timestamp transkrip jika tersedia." },
            start_seconds: { type: Type.NUMBER, description: "Waktu mulai dalam detik dari awal video." },
            end_seconds: { type: Type.NUMBER, description: "Waktu akhir dalam detik dari awal video." },
            duration_seconds: { type: Type.NUMBER, description: "Total durasi momen dalam detik (end_seconds - start_seconds)." },
            title: { type: Type.STRING },
            reason: { type: Type.STRING },
            key_quote: { type: Type.STRING },
            social_post_text: { type: Type.STRING },
            scores: {
              type: Type.OBJECT,
              properties: {
                viral_score: { 
                    type: Type.INTEGER,
                },
                breakdown: {
                  type: Type.OBJECT,
                  properties: {
                    hook: scoreDetailSchema,
                    flow: scoreDetailSchema,
                    value: scoreDetailSchema,
                    potensi_share: scoreDetailSchema,
                  },
                  required: ["hook", "flow", "value", "potensi_share"],
                },
              },
              required: ["viral_score", "breakdown"],
            },
            factors: {
              type: Type.OBJECT,
              properties: {
                relatability: { type: Type.INTEGER },
                discussion: { type: Type.INTEGER },
                humor: { type: Type.INTEGER },
                emotion: { type: Type.INTEGER },
                notes: { type: Type.STRING },
              },
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ["id", "start", "end", "start_seconds", "end_seconds", "duration_seconds", "title", "reason", "scores", "social_post_text"],
        },
      },
      meta: {
        type: Type.OBJECT,
        properties: {
          total: { type: Type.INTEGER },
          ordered_by: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: ["total", "ordered_by", "notes"],
      },
    },
    required: ["video_url", "moments", "meta"],
  };
};


// FIX: Replaced Omit with Exclude for string literal union type. Omit is for object properties, not union members.
function buildStyleGuide(audience: Exclude<Audience, 'auto'>): string {
    const a = String(audience ?? "pemburu_komedi").toLowerCase();
    const g: string[] = [];
  
    // Aturan umum (berlaku untuk semua)
    g.push("- Bahasa: Indonesia, santai, mudah dimengerti. Hindari SARA/fitnah.");
    g.push("- Struktur: 2–3 kalimat singkat; baris terakhir kumpulkan 3–5 hashtag relevan.");
    g.push("- Sertakan 1 CTA (Call-to-Action) yang kuat dan sesuai dengan audiens.");
  
    if (a === "pemburu_komedi") {
      g.push("- Tone: Lucu, receh, pakai bahasa gaul/slang, bisa menyindir ringan.");
      g.push("- Emoji: Gunakan emoji yang ekspresif dan relevan dengan humor (🤣😭😂).");
      g.push("- Diksi: Gunakan kata-kata seperti 'ngakak', 'kocak', 'relate banget', 'POV:'.");
      g.push('- CTA: Ajak interaksi berbasis humor. Contoh: "Tag temanmu yang kelakuannya begini!", "Ada yang pernah ngalamin? Ngaku!"');
      g.push("- Hashtag: #kocak #ngakak #lucu #dagelan #videolucu #receh.");
    } else if (a === "pencari_inspirasi") {
      g.push("- Tone: Menyentuh, positif, memotivasi, bisa sedikit religius/spiritual.");
      g.push("- Emoji: Gunakan emoji yang menenangkan atau positif (✨🙏💖).");
      g.push('- Diksi: Kredibel, hangat, gunakan kata-kata seperti "pelajaran hidup", "self-reminder", "renungan".');
      g.push('- CTA: Ajak untuk refleksi atau menyimpan. Contoh: "Simpan untuk pengingat diri.", "Aamiin-kan di komentar.", "Apa pelajaran yang kamu ambil?"');
      g.push("- Hashtag: #inspirasi #motivasi #nasihat #selfreminder #quotesislami #belajarhidup.");
    } else if (a === "generasi_penasaran") {
       g.push("- Tone: Cepat, to-the-point, informatif, dan 'cool'. Boleh campur Bahasa Inggris.");
       g.push("- Emoji: 1-3 emoji yang relevan dengan topik (💡🔥🚀🤯).");
       g.push("- Diksi: Gunakan istilah seperti 'lifehack', 'FYI', 'tau gak sih', 'spill'.");
       g.push("- CTA: Ajak untuk mencoba atau berbagi info. Contoh: 'Wajib coba!', 'Kalian baru tau juga?', 'Share ke temanmu yang butuh ini!'");
       g.push("- Hashtag: #taugasih #sks #lifehacks #infoberguna #serunyabelajar #fyp.");
    } else { // "netizen_debat"
      g.push("- Tone: Provokatif (tapi tidak menyerang personal/SARA), memancing pertanyaan, kritis.");
      g.push("- Emoji: Gunakan emoji yang memancing diskusi (🤔🤯🧐👇).");
      g.push('- Diksi: Langsung ke pokok masalah, gunakan frasa seperti "Menurut kalian...", "Fakta atau mitos?", "Ini aneh banget...".');
      g.push('- CTA: Ajak debat secara eksplisit. Contoh: "Setuju gak? Debat di komen!", "Tim A atau Tim B? Kasih alasan!", "Coba jelaskan kenapa ini bisa terjadi."');
      g.push("- Hashtag: #opini #debat #viral #trendingtopic #beritaterkini #diskusi.");
    }
  
    return g.join("\n");
}

function buildDurationConstraintText(duration: ClipDuration): string {
    switch (duration) {
        case '<30':
            return 'Penting: Setiap momen yang diidentifikasi HARUS berdurasi di bawah 30 detik.';
        case '30-60':
            return 'Penting: Setiap momen yang diidentifikasi HARUS berdurasi antara 30 hingga 60 detik.';
        case '60-90':
            return 'Penting: Setiap momen yang diidentifikasi HARUS berdurasi antara 60 hingga 90 detik.';
        case '90-180':
            return 'Penting: Setiap momen yang diidentifikasi HARUS berdurasi antara 90 detik hingga 3 menit (180 detik).';
        case 'auto':
        default:
            return '';
    }
}

export const getAnalysisRecommendations = async (transcript: string): Promise<AnalysisRecommendations> => {
    const systemInstruction = `Anda adalah seorang ahli strategi media sosial senior. Tugas Anda adalah menganalisis transkrip video dan merekomendasikan pengaturan terbaik untuk menemukan klip viral. Berikan rekomendasi untuk target audiens, durasi klip, dan jumlah momen yang harus dicari. Sertakan alasan singkat untuk pilihan Anda.`;

    const prompt = `
    Analisis transkrip video berikut:
    ---
    ${transcript.substring(0, 15000)} 
    ---

    Berdasarkan isi transkrip, berikan rekomendasi untuk:
    1.  **audience**: Pilih SATU dari: "pemburu_komedi", "pencari_inspirasi", "generasi_penasaran", "netizen_debat". Pilih yang paling dominan.
    2.  **clipDuration**: Pilih SATU dari: "auto", "<30", "30-60", "60-90", "90-180". Pertimbangkan tempo dan jenis konten. Konten cepat cocok untuk durasi pendek, pembahasan mendalam cocok untuk durasi lebih panjang.
    3.  **momentCount**: Pilih SATU dari: 5, 10, 15, 20. Rekomendasikan 10 sebagai default kecuali videonya sangat panjang atau padat.
    4.  **rationale**: Tulis satu kalimat singkat (maksimal 25 kata) yang menjelaskan mengapa Anda merekomendasikan audiens dan durasi tersebut.

    Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
    `.trim();

    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            audience: {
                type: Type.STRING,
                enum: ["pemburu_komedi", "pencari_inspirasi", "generasi_penasaran", "netizen_debat"],
            },
            clipDuration: {
                type: Type.STRING,
                enum: ["auto", "<30", "30-60", "60-90", "90-180"],
            },
            momentCount: {
                type: Type.INTEGER,
                enum: [5, 10, 15, 20],
            },
            rationale: {
                type: Type.STRING,
            }
        },
        required: ["audience", "clipDuration", "momentCount", "rationale"],
    };

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.3,
            },
        });
        
        const text = response.text;
        if (!text) {
            throw new Error("AI tidak dapat memberikan rekomendasi pengaturan.");
        }
        const jsonText = text.trim();
        const parsedResponse = JSON.parse(jsonText);
        
        return parsedResponse as AnalysisRecommendations;

    } catch (error) {
        console.error("Gagal mendapatkan rekomendasi dari AI:", error);
        throw new Error("Gagal mendapatkan rekomendasi pengaturan dari AI.");
    }
};

// FIX: Replaced Omit with Exclude for string literal union type. Omit is for object properties, not union members.
export const determineAudience = async (transcript: string): Promise<Exclude<Audience, 'auto'>> => {
    const systemInstruction = `Anda adalah seorang ahli strategi media sosial yang sangat berpengalaman. Tugas Anda adalah menganalisis transkrip video dan menentukan target audiens yang paling cocok untuk klip dari video tersebut di platform seperti TikTok, Instagram Reels, dan YouTube Shorts. Pilih SATU dari empat opsi yang tersedia.`;

    const prompt = `
    Analisis transkrip video berikut:
    ---
    ${transcript}
    ---

    Berdasarkan isi, gaya bicara, dan topik dalam transkrip, tentukan mana dari target audiens berikut yang PALING TEPAT untuk dijadikan target utama:

    1.  **pemburu_komedi**: Konten yang fokus pada humor, lelucon, situasi lucu, atau hal-hal yang bersifat receh dan menghibur.
    2.  **pencari_inspirasi**: Konten yang berisi motivasi, nasihat hidup, cerita yang menyentuh, kutipan bijak, atau pembahasan spiritual.
    3.  **generasi_penasaran**: Konten informatif, edukatif, lifehacks, penjelasan konsep, atau 'tahukah kamu?'. Cenderung to-the-point dan padat informasi.
    4.  **netizen_debat**: Konten yang memancing diskusi, berisi opini kuat, kontroversial (namun aman), atau membahas topik yang sedang tren dan memecah belah pendapat.

    Pilih hanya SATU audiens yang paling dominan. Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
    `.trim();

    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            audience: {
                type: Type.STRING,
                enum: ["pemburu_komedi", "pencari_inspirasi", "generasi_penasaran", "netizen_debat"],
            },
        },
        required: ["audience"],
    };

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.1, // Low temperature for deterministic choice
            },
        });
        
        const text = response.text;
        if (!text) {
            throw new Error("AI tidak dapat menentukan audiens. Menggunakan default.");
        }
        const jsonText = text.trim();
        const parsedResponse = JSON.parse(jsonText);
        
        if (parsedResponse && parsedResponse.audience) {
            return parsedResponse.audience;
        }
        throw new Error("Respons dari AI tidak memiliki format yang diharapkan.");

    } catch (error) {
        console.error("Gagal menentukan audiens dari AI:", error);
        // Fallback to a default audience if the determination fails
        return "pemburu_komedi";
    }
};


// FIX: Replaced Omit with Exclude for string literal union type. Omit is for object properties, not union members.
export const findViralClips = async (
  videoUrl: string,
  transcript: string,
  audience: Exclude<Audience, 'auto'>,
  clipDuration: ClipDuration,
  momentCount: MomentCount
): Promise<ClipFinderResponse> => {

    const socialPostStyleGuide = buildStyleGuide(audience);
    const durationConstraint = buildDurationConstraintText(clipDuration);
    const baseSystemInstruction = getBaseSystemInstruction(momentCount);
    const systemInstruction = `${baseSystemInstruction}\n\n${durationConstraint}`.trim();

    const prompt = `
Analyze the following video transcript for the given URL and audience.

Video URL: ${videoUrl}
Target Audience: ${audience}
Platforms: TikTok, Instagram Reels, YouTube Shorts

Transcript:
---
${transcript}
---

Tone & Style Guide for social_post_text (MUST FOLLOW):
${socialPostStyleGuide}

Additional constraints for social_post_text:
- 2–3 kalimat, jelas dan padat.
- 3–5 hashtag relevan di akhir (huruf kecil disarankan; tanpa spasi).
- Hindari SARA, fitnah, serangan personal, dan klaim tak berdasar.
- Tetap dalam Bahasa Indonesia; selipkan English seperlunya sesuai style guide.
- Sertakan CTA yang mendorong komentar/penyimpanan/share.

Please identify the most viral moments based on the system instructions and apply the style guide consistently to every social_post_text.
  `.trim();

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: getResponseSchema(),
        temperature: 0.4,
      },
    });

    const text = response.text;
    if (!text) {
        throw new Error("Respons dari Gemini kosong. Ini mungkin disebabkan oleh filter keamanan konten.");
    }
    const jsonText = text.trim();
    const parsedResponse = JSON.parse(jsonText);

    return parsedResponse as ClipFinderResponse;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        if (error.message.includes('API key')) {
            throw new Error("Kunci API Gemini tidak valid atau tidak ada. Pastikan sudah dikonfigurasi dengan benar.");
        }
        throw new Error(`Gagal mendapatkan klip dari Gemini: ${error.message}`);
    }
    throw new Error("Terjadi kesalahan yang tidak diketahui saat berkomunikasi dengan API Gemini.");
  }
};


export const generateAlternativeTitles = async (
  originalTitle: string,
  keyQuote: string,
  reason: string
): Promise<string[]> => {
  const systemInstruction = `Anda adalah seorang ahli copywriting dan spesialis media sosial yang sangat kreatif. Tugas Anda adalah membuat variasi judul yang sangat menarik (clickbait positif) untuk sebuah klip video pendek, berdasarkan informasi yang diberikan. Judul harus dalam Bahasa Indonesia.`;

  const prompt = `
  Konteks Klip:
  - Judul Asli: "${originalTitle}"
  - Kutipan Kunci: "${keyQuote}"
  - Alasan Viral: "${reason}"

  Tugas:
  Buat 3-5 variasi judul alternatif yang lebih menarik, provokatif, dan membuat penasaran untuk platform seperti TikTok, Instagram Reels, dan YouTube Shorts.

  Aturan:
  - Gunakan bahasa yang sedang tren dan relevan dengan audiens umum.
  - Judul harus singkat dan padat.
  - Fokus pada emosi, rasa ingin tahu, atau kontroversi ringan.
  - Pastikan judul tetap sesuai dengan konteks klip.
  - Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
  `.trim();

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      titles: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    required: ["titles"],
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.8,
      },
    });

    const text = response.text;
    if (!text) {
        console.warn("Gemini response for alternative titles was empty.");
        return [];
    }
    const jsonText = text.trim();
    const parsedResponse = JSON.parse(jsonText);
    
    if (parsedResponse && parsedResponse.titles && Array.isArray(parsedResponse.titles)) {
         return parsedResponse.titles;
    }
   return [];
  } catch (error) {
    console.error("Error calling Gemini API for titles:", error);
    throw new Error("Gagal membuat judul alternatif.");
  }
};

export const enhanceMoment = async (moment: Moment, audience: Audience): Promise<EnhancementSuggestions> => {
  const systemInstruction = `Anda adalah seorang ahli strategi konten viral dan editor video profesional untuk platform media sosial seperti TikTok, Instagram Reels, dan YouTube Shorts. Tugas Anda adalah memberikan saran konkret dan kreatif untuk meningkatkan potensi viral sebuah klip video yang sudah diidentifikasi.`;

  const prompt = `
  Analisis detail klip berikut dan berikan saran untuk membuatnya LEBIH viral.

  Target Audiens: ${audience}

  Detail Klip:
  - Judul: "${moment.title}"
  - Kutipan Kunci: "${moment.key_quote}"
  - Alasan Awal Dianggap Viral: "${moment.reason}"
  - Draf Teks Postingan Awal: "${moment.social_post_text}"

  Tugas Anda:
  Berikan 5 jenis saran peningkatan:
  1.  **alternative_hooks**: 2-3 cara baru yang sangat menarik untuk memulai video atau teks postingan. Harus sangat memancing rasa penasaran. Contoh: "99% orang salah paham tentang ini..." atau "Satu kalimat ini mengubah cara saya melihat...".
  2.  **cta_suggestions**: 2-3 ide Call-to-Action (CTA) yang lebih spesifik dan memancing interaksi daripada sekadar "komen di bawah". Contoh: "Menurutmu, langkah nomor 3 realistis gak? Debat di komen!" atau "Simpan video ini kalau kamu butuh pengingat."
  3.  **visual_ideas**: 2-3 ide editing visual yang simpel tapi berdampak. Fokus pada teks di layar, zoom, atau efek suara sederhana. Contoh: "Saat 'kutipan kunci' diucapkan, tambahkan teks besar di layar dengan efek ketikan." atau "Gunakan efek zoom lambat saat pembicara mengungkapkan poin utamanya."
  4.  **audio_ideas**: 2-3 ide audio untuk meningkatkan nuansa. Contoh: "Gunakan musik latar Lofi yang tenang untuk membangun suasana fokus." atau "Tambahkan efek suara 'whoosh' ringan saat teks overlay muncul untuk penekanan."
  5.  **hashtag_strategy**: Jelaskan strategi hashtag yang lebih baik. Berikan contoh 5-7 hashtag yang merupakan campuran dari hashtag luas, niche, dan yang relevan dengan topik spesifik klip ini. Jelaskan mengapa campuran ini efektif.

  Aturan:
  - Semua saran harus dalam Bahasa Indonesia.
  - Saran harus praktis dan bisa dieksekusi oleh content creator pada umumnya.
  - Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
  `.trim();

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      alternative_hooks: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "2-3 ide hook alternatif yang sangat menarik.",
      },
      cta_suggestions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "2-3 ide Call-to-Action (CTA) yang lebih interaktif.",
      },
      visual_ideas: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "2-3 ide editing visual yang simpel dan berdampak.",
      },
      audio_ideas: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "2-3 ide audio sederhana untuk meningkatkan klip.",
      },
      hashtag_strategy: {
        type: Type.STRING,
        description: "Penjelasan strategi hashtag beserta 5-7 contoh hashtag."
      }
    },
    required: ["alternative_hooks", "cta_suggestions", "visual_ideas", "audio_ideas", "hashtag_strategy"],
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.7,
      },
    });

    const text = response.text;
    if (!text) {
        throw new Error("Gagal mendapatkan saran peningkatan klip dari AI. Respons dari AI kosong.");
    }
    const jsonText = text.trim();
    const parsedResponse = JSON.parse(jsonText);

    return parsedResponse as EnhancementSuggestions;

  } catch (error) {
    console.error("Error calling Gemini API for moment enhancement:", error);
    throw new Error("Gagal mendapatkan saran peningkatan klip dari AI.");
  }
};

export const generateThumbnailSuggestions = async (moment: Moment): Promise<ThumbnailSuggestion[]> => {
  const systemInstruction = `Anda adalah seorang desainer grafis dan direktur seni yang ahli dalam membuat thumbnail YouTube yang menarik perhatian (high CTR). Tugas Anda adalah memberikan 3 konsep thumbnail yang berbeda dan kreatif berdasarkan detail klip video yang diberikan.`;

  const prompt = `
  Analisis detail klip berikut dan berikan 3 konsep thumbnail yang viral.

  Detail Klip:
  - Judul: "${moment.title}"
  - Kutipan Kunci: "${moment.key_quote}"
  - Alasan Awal Dianggap Viral: "${moment.reason}"

  Tugas Anda:
  Buat 3 konsep thumbnail yang berbeda. Untuk setiap konsep, berikan:
  1.  **concept_name**: Nama singkat untuk konsep ini (misal: "Teks Kontras", "Wajah Emosional", "Grafik Misterius").
  2.  **text_overlay**: Teks yang akan ditampilkan di thumbnail. Buat teks yang singkat, besar, dan memancing rasa penasaran.
  3.  **visual_description**: Deskripsi visual yang detail. Jelaskan komposisi, gambar utama (misal: close-up wajah pembicara dengan ekspresi kaget), dan elemen grafis (misal: panah merah, lingkaran, ikon).
  4.  **color_palette**: Deskripsi palet warna yang disarankan untuk menciptakan mood yang tepat (misal: "Warna-warna cerah seperti kuning dan magenta untuk energi, dengan teks putih ber-outline hitam agar mudah dibaca.").

  Aturan:
  - Semua saran harus dalam Bahasa Indonesia.
  - Saran harus praktis dan bisa direalisasikan dengan software editing standar.
  - Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
  `.trim();

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      suggestions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            concept_name: { type: Type.STRING, description: "Nama singkat untuk konsep thumbnail." },
            text_overlay: { type: Type.STRING, description: "Teks singkat dan menarik untuk thumbnail." },
            visual_description: { type: Type.STRING, description: "Deskripsi detail komposisi visual thumbnail." },
            color_palette: { type: Type.STRING, description: "Saran palet warna untuk thumbnail." },
          },
          required: ["concept_name", "text_overlay", "visual_description", "color_palette"],
        },
      },
    },
    required: ["suggestions"],
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.8,
      },
    });

    const text = response.text;
    if (!text) {
        console.warn("Gemini response for thumbnail suggestions was empty.");
        return [];
    }
    const jsonText = text.trim();
    const parsedResponse = JSON.parse(jsonText);

    if (parsedResponse && parsedResponse.suggestions) {
      return parsedResponse.suggestions as ThumbnailSuggestion[];
    }
    return [];
  } catch (error) {
    console.error("Error calling Gemini API for thumbnail suggestions:", error);
    throw new Error("Gagal mendapatkan saran thumbnail dari AI.");
  }
};

export const reevaluateMoment = async (moment: Moment, fullTranscript: string): Promise<ReevaluationResponse> => {
  const systemInstruction = `Anda adalah seorang quality checker dan analis video senior. Tugas Anda adalah memberikan 'opini kedua' yang kritis dan objektif terhadap sebuah momen video yang sudah dipilih. Tinjau kembali detail momen tersebut dalam konteks transkrip keseluruhan dan berikan skor baru serta analisis kritis.`;

  const prompt = `
  Konteks Video (Transkrip Lengkap):
  ---
  ${fullTranscript}
  ---

  Momen yang Perlu Dinilai Ulang:
  - Judul Asli: "${moment.title}"
  - Timestamp: ${moment.start} - ${moment.end}
  - Kutipan Kunci: "${moment.key_quote}"
  - Alasan Viral Awal: "${moment.reason}"
  - Skor Awal: ${moment.scores.viral_score}/100

  Tugas Anda:
  1.  **Berikan Skor Baru (new_scores)**: Nilai ulang momen ini secara objektif berdasarkan 4 faktor (hook, flow, value, potensi_share), masing-masing dari 0-25. Hitung 'viral_score' baru dari total keempatnya. Berikan juga grade (A-E) untuk setiap faktor.
  2.  **Tulis Kritik (critique)**: Tulis satu paragraf analisis kritis yang menjelaskan alasan di balik skor baru Anda. Soroti kekuatan atau kelemahan yang mungkin terlewatkan pada analisis pertama. Jelaskan mengapa skor Anda lebih tinggi atau lebih rendah.

  Aturan:
  - Gunakan Bahasa Indonesia.
  - Analisis harus tajam dan memberikan nilai tambah.
  - Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
  `.trim();

  const scoreDetailSchema = {
    type: Type.OBJECT,
    properties: {
      score: { type: Type.INTEGER },
      grade: { type: Type.STRING, enum: ["A", "B", "C", "D", "E"] },
    },
    required: ["score", "grade"],
  };

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      new_scores: {
        type: Type.OBJECT,
        properties: {
          viral_score: { type: Type.INTEGER },
          breakdown: {
            type: Type.OBJECT,
            properties: {
              hook: scoreDetailSchema,
              flow: scoreDetailSchema,
              value: scoreDetailSchema,
              potensi_share: scoreDetailSchema,
            },
            required: ["hook", "flow", "value", "potensi_share"],
          },
        },
        required: ["viral_score", "breakdown"],
      },
      critique: {
        type: Type.STRING,
        description: "Analisis kritis satu paragraf tentang penilaian ulang.",
      }
    },
    required: ["new_scores", "critique"],
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.5,
      },
    });

    const text = response.text;
    if (!text) {
        throw new Error("Gagal mendapatkan penilaian ulang dari AI. Respons dari AI kosong.");
    }
    const jsonText = text.trim();
    const parsedResponse = JSON.parse(jsonText);

    return parsedResponse as ReevaluationResponse;
  } catch (error) {
    console.error("Error calling Gemini API for moment re-evaluation:", error);
    throw new Error("Gagal mendapatkan penilaian ulang dari AI.");
  }
};

export const generateImageFromSuggestion = async (suggestion: ThumbnailSuggestion): Promise<string> => {
    const prompt = `
    Generate a vibrant and eye-catching 9:16 vertical thumbnail suitable for social media platforms like TikTok, Instagram Reels, or YouTube Shorts, based on the following concept.

    Concept Name: "${suggestion.concept_name}"
    Visual Description: "${suggestion.visual_description}"
    Text Overlay: "${suggestion.text_overlay}"
    Color Palette: "${suggestion.color_palette}"

    Key Instructions:
    1.  **Aspect Ratio**: The image MUST be in a 9:16 vertical aspect ratio.
    2.  **Text is CRITICAL**: The text "${suggestion.text_overlay}" must be the most prominent element. Use a bold, clean, and extremely readable font. Add a contrasting outline or background shape to the text to ensure it stands out against the background image.
    3.  **Visuals**: The background image must match the visual description. It should be high-quality, engaging, and emotionally evocative if necessary.
    4.  **Composition**: Adapt the composition for a vertical (9:16) format. Use the rule of thirds, leading lines, and a clear focal point. Ensure key elements are not placed at the very top or bottom where they might be obscured by UI elements on social platforms. The thumbnail must be compelling even at a small size.
    5.  **Colors**: Adhere to the suggested color palette to create the desired mood. Colors should be saturated and high-contrast.

    Do not include any branding, watermarks, or platform-specific UI elements (like follow buttons, likes, etc.) in the generated image. Create the image content only.
    `.trim();

    try {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: prompt,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '9:16',
            },
        });

        if (!response.generatedImages || response.generatedImages.length === 0) {
            throw new Error("AI tidak menghasilkan gambar. Ini mungkin karena pelanggaran kebijakan keamanan dalam prompt.");
        }

        const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
        return base64ImageBytes;
    } catch (error) {
        console.error("Error calling Gemini API for image generation:", error);
        if (error instanceof Error && error.message.includes('API key')) {
             throw new Error("Kunci API Gemini tidak valid atau tidak ada. Pastikan sudah dikonfigurasi dengan benar.");
        }
        throw new Error("Gagal membuat gambar thumbnail dari AI.");
    }
};

export const chatWithTranscript = async (transcriptWithTimestamps: string, query: string): Promise<string> => {
  const systemInstruction = `Anda adalah "AI Co-Pilot", asisten video yang cerdas. Tugas Anda adalah menjawab pertanyaan pengguna tentang transkrip video yang disediakan.
- Jawaban Anda HARUS didasarkan HANYA pada informasi dari transkrip. Jangan gunakan pengetahuan eksternal.
- Ketika Anda merujuk pada bagian tertentu dari video, Anda WAJIB menyertakan stempel waktu yang relevan dari transkrip dalam format [HH:MM:SS]. Stempel waktu ini sangat penting untuk navigasi.
- Jawab dengan ringkas dan langsung ke intinya dalam Bahasa Indonesia.`;

  const prompt = `
Berdasarkan transkrip video berikut:
---
${transcriptWithTimestamps}
---
Jawab pertanyaan ini: "${query}"
`.trim();

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.2,
      },
    });

    const text = response.text;
    if (!text) {
        throw new Error("AI tidak memberikan jawaban. Coba ajukan pertanyaan yang berbeda.");
    }
    return text;
  } catch (error) {
    console.error("Error calling Gemini API for chat:", error);
    throw new Error("Gagal mendapatkan jawaban dari AI Co-Pilot.");
  }
};

export const createContentStrategy = async (selectedMoments: Moment[]): Promise<ContentCampaign> => {
    const systemInstruction = `Anda adalah seorang ahli strategi media sosial dan manajer kampanye konten. Tugas Anda adalah menganalisis sekumpulan klip video yang dipilih dan merancang rencana posting multi-hari yang kohesif dan strategis untuk platform seperti TikTok, Instagram Reels, dan YouTube Shorts. Tujuannya adalah untuk memaksimalkan engagement dan dampak.`;

    const momentsDetails = selectedMoments.map(m => `
- Judul Klip: "${m.title}"
- Alasan Viral: "${m.reason}"
- Draf Teks Postingan Awal: "${m.social_post_text}"
    `).join('\n');

    const prompt = `
Berikut adalah klip-klip yang telah dipilih oleh pengguna:
---
${momentsDetails}
---

Tugas Anda:
1.  Buat 'campaign_theme' singkat yang menyatukan semua klip ini menjadi satu narasi atau tema.
2.  Tentukan 'primary_goal' untuk kampanye ini (Contoh: 'Meningkatkan interaksi', 'Membangun otoritas merek', 'Mendorong diskusi', 'Menjangkau audiens baru').
3.  Buat 'posting_schedule' untuk ${selectedMoments.length} hari. Urutkan klip secara logis (misalnya, mulai dengan hook terkuat, bangun cerita, akhiri dengan CTA kuat). Untuk setiap hari:
    - 'day': Nomor hari (mulai dari 1).
    - 'moment_title': Judul klip yang akan diposting hari itu.
    - 'platform_suggestion': Platform yang paling cocok (misalnya, "TikTok / IG Reels").
    - 'time_suggestion': Waktu posting yang disarankan (misalnya, "Pagi (08:00 WIB)" atau "Sore (16:00 WIB)").
    - 'strategic_reason': Jelaskan secara singkat mengapa klip ini diposting pada hari ini dalam alur kampanye.
    - 'refined_post_text': Ambil 'Draf Teks Postingan Awal' dan sempurnakan agar lebih kuat dan sesuai dengan alur kampanye.
    - 'engagement_tip': Berikan satu tip interaksi spesifik untuk postingan ini (misalnya, "Ajukan pertanyaan provokatif di akhir caption.").

Aturan:
- Gunakan Bahasa Indonesia.
- Rencana harus praktis dan dapat ditindaklanjuti.
- Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
    `.trim();

    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            campaign_theme: { type: Type.STRING },
            primary_goal: { type: Type.STRING },
            posting_schedule: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        day: { type: Type.INTEGER },
                        moment_title: { type: Type.STRING },
                        platform_suggestion: { type: Type.STRING },
                        time_suggestion: { type: Type.STRING },
                        strategic_reason: { type: Type.STRING },
                        refined_post_text: { type: Type.STRING },
                        engagement_tip: { type: Type.STRING },
                    },
                    required: ["day", "moment_title", "platform_suggestion", "time_suggestion", "strategic_reason", "refined_post_text", "engagement_tip"],
                },
            },
        },
        required: ["campaign_theme", "primary_goal", "posting_schedule"],
    };

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.6,
            },
        });

        const text = response.text;
        if (!text) {
            throw new Error("AI tidak dapat membuat strategi konten. Coba lagi dengan klip yang berbeda.");
        }
        const jsonText = text.trim();
        const parsedResponse = JSON.parse(jsonText);
        return parsedResponse as ContentCampaign;
    } catch (error) {
        console.error("Error calling Gemini API for content strategy:", error);
        throw new Error("Gagal membuat strategi konten dari AI.");
    }
};

export const optimizeMomentForPlatforms = async (moment: Moment): Promise<MultiPlatformOptimizationResponse> => {
  const systemInstruction = `Anda adalah seorang ahli strategi konten media sosial viral. Tugas Anda adalah mengambil satu klip video dan mengadaptasinya untuk berbagai platform, memaksimalkan potensinya di setiap audiens yang unik.`;

  const prompt = `
  Analisis detail klip berikut dan optimalkan untuk 3 platform utama: TikTok/Reels, YouTube Shorts, dan LinkedIn.

  Detail Klip Asli:
  - Judul: "${moment.title}"
  - Kutipan Kunci: "${moment.key_quote}"
  - Alasan Viral: "${moment.reason}"
  - Draf Teks Postingan: "${moment.social_post_text}"

  Tugas Anda:
  Untuk SETIAP platform (TikTok/Reels, YouTube Shorts, LinkedIn), berikan:
  1.  **revised_title**: Judul baru yang dioptimalkan untuk gaya dan audiens platform tersebut.
  2.  **adapted_post_text**: Tulis ulang draf teks postingan agar relevan.
      - **TikTok/Reels**: Casual, fun, pakai emoji, mungkin referensi tren.
      - **YouTube Shorts**: Sedikit lebih informatif, bisa mengajak ke video panjang.
      - **LinkedIn**: Profesional, fokus pada pelajaran bisnis/karier, insight.
  3.  **strategy_and_editing_notes**: Berikan 1-2 poin saran strategis atau ide editing. Contoh: "Gunakan teks besar di layar untuk hook", "Tambahkan musik trending", "Fokus pada 3 detik pertama".

  Kembalikan HANYA JSON yang cocok dengan response_schema, tanpa markdown atau komentar.
  `.trim();
  
  const platformOptimizationSchema = {
      type: Type.OBJECT,
      properties: {
          revised_title: { type: Type.STRING },
          adapted_post_text: { type: Type.STRING },
          strategy_and_editing_notes: { type: Type.STRING },
      },
      required: ["revised_title", "adapted_post_text", "strategy_and_editing_notes"],
  };

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      tiktok: platformOptimizationSchema,
      youtube_shorts: platformOptimizationSchema,
      linkedin: platformOptimizationSchema,
    },
    required: ["tiktok", "youtube_shorts", "linkedin"],
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.7,
      },
    });

    const text = response.text;
    if (!text) {
        throw new Error("Gagal mendapatkan saran optimasi dari AI. Respons kosong.");
    }
    const jsonText = text.trim();
    const parsedResponse = JSON.parse(jsonText);

    return parsedResponse as MultiPlatformOptimizationResponse;
  } catch (error) {
    console.error("Error calling Gemini API for platform optimization:", error);
    throw new Error("Gagal mendapatkan saran optimasi dari AI.");
  }
};
