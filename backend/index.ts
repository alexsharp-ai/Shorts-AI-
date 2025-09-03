import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import { v4 as uuidv4 } from "uuid";
import 'dotenv/config';
import fetch from 'node-fetch';

// Mock service functions (replace with actual integrations)
async function generateScript(idea: string, tone: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY || process.env.OPEN_AI_KEY || process.env.OPENAI_KEY;
  if (!key) {
    return `Demo script for idea: ${idea}, tone: ${tone} (add OPENAI_API_KEY in backend/.env to get real generations)`;
  }
  try {
    // Using OpenAI responses API (compatible with gpt-4o or gpt-4o-mini). Adjust model as needed.
  const prompt = `You are an assistant that writes a vivid, engaging SHORT STORY SCRIPT for a vertical short-form video.\nRequirements:\n- Target EXACTLY ~200 words (acceptable range 195-205).\n- Present as continuous narrative prose (no scene headers, no bullet points, no numbering).\n- 1 protagonist, cinematic pacing, sensory detail, clear emotional hook, natural spoken cadence.\n- Avoid generic hype phrases, no meta commentary, no moral-of-the-story wrap up.\nTone: ${tone}.\nIdea: ${idea}.\nReturn ONLY the story text (no title, no disclaimers).`;
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You write concise cinematic short video scripts.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.9,
        max_tokens: 400
      })
    });
    if (!response.ok) {
      const errTxt = await response.text();
      throw new Error(`OpenAI API error: ${response.status} ${errTxt}`);
    }
    const data: any = await response.json();
    const script = data.choices?.[0]?.message?.content?.trim();
    if (!script) throw new Error('No script returned');
    return script;
  } catch (err: any) {
    console.error('OpenAI generation failed', err);
    return `Failed to generate via OpenAI, fallback demo script for idea: ${idea}, tone: ${tone}`;
  }
}

async function splitStoryboard(script: string): Promise<string[]> {
  const words = script.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 10) {
    chunks.push(words.slice(i, i + 10).join(" "));
  }
  return chunks;
}

async function aiSplitStoryboard(script: string): Promise<string[]> {
  const key = process.env.OPENAI_API_KEY || process.env.OPEN_AI_KEY || process.env.OPENAI_KEY;
  if (!key) return splitStoryboard(script); // fallback local
  const system = "You segment transcripts precisely into fixed-length word groups.";
  const userPrompt = `Your job is to divide the following transcript into many EXACTLY 10 word segments (count words carefully). The final segment may have fewer than 10 ONLY if there are no words left.\nOutput format: Each segment on its own line. NO numbering, NO bullets, NO extra commentary, NO quotes. Only raw lines.\nTranscript:\n${script}`;
  try {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        max_tokens: 800
      })
    });
    if (!resp.ok) throw new Error(await resp.text());
    const data: any = await resp.json();
    const raw = data.choices?.[0]?.message?.content || '';
    const lines = raw.split(/\n+/).map((l:string)=>l.trim()).filter(Boolean);
    const cleaned: string[] = [];
    for (const line of lines) {
      // remove accidental numbering like "1." or "1)" at start
      const norm = line.replace(/^\d+\s*[).:-]?\s*/,'').trim();
      if (!norm) continue;
      cleaned.push(norm);
    }
    if (!cleaned.length) throw new Error('No segments parsed');
    return cleaned;
  } catch (err) {
    console.error('AI storyboard split failed, fallback to local:', err);
    return splitStoryboard(script);
  }
}

// Direct OpenAI Images API call
async function callOpenAIImageAPI(prompt: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
  const size = process.env.OPENAI_IMAGE_SIZE || '512x768';
  
  if (!key) {
    throw new Error('OpenAI API key not found');
  }

  console.log('Calling OpenAI Images API with prompt:', prompt);
  
  // Build request body - only include supported parameters for gpt-image-1
  const requestBody: any = {
    model: model,
    prompt: prompt,
    size: size,
    n: 1
  };

  // Only add response_format for DALL-E models, not gpt-image-1
  if (model.includes('dall-e')) {
    requestBody.response_format = 'b64_json';
  }
  
  const resp = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!resp.ok) {
    const errorText = await resp.text();
    console.error('OpenAI Images API error:', resp.status, errorText);
    throw new Error(`OpenAI Images API error: ${resp.status} ${errorText}`);
  }

  const data: any = await resp.json();
  const item = data.data?.[0];
  
  // gpt-image-1 returns URL directly, DALL-E can return b64_json
  const directUrl = item?.url;
  const b64 = item?.b64_json;
  
  if (directUrl) {
    console.log('Received image URL from OpenAI:', directUrl);
    return directUrl;
  }
  
  if (b64) {
    console.log('Received base64 image from OpenAI');
    return `data:image/png;base64,${b64}`;
  }
  
  throw new Error('No image data returned from OpenAI');
}

// Provider-agnostic image generation (currently OpenAI primary, Gemini stub)
async function generateImage(text: string, style: string, rawPrompt = false): Promise<string> {
  const allowPlaceholder = process.env.USE_IMAGE_PLACEHOLDER_ON_FAIL !== 'false';
  
  const prompt = rawPrompt ? text : `${style}\nScene description: ${text}`;
  
  try {
    return await callOpenAIImageAPI(prompt);
  } catch (err) {
    console.error('Image generation failed', err);
    if (allowPlaceholder) {
      return `https://picsum.photos/seed/${encodeURIComponent(text)}/540/960`;
    }
    return '';
  }
}

async function animateImage(url: string): Promise<string> {
  return url + "?motion";
}

async function synthVoice(script: string, voiceId: string): Promise<string> {
  return `https://dummy-voice/${voiceId}-${uuidv4()}.mp3`;
}

async function alignSubtitles(script: string) {
  return { srt: "WEBVTT\n00:00:00.000 --> 00:00:02.000\nDemo line" };
}

async function renderVideo(projectId: string, quality: "proxy" | "final"): Promise<string> {
  return `https://dummy-render/${projectId}-${quality}.mp4`;
}

async function publishVideo(url: string, payload: any) {
  return { url: "https://youtube.com/shorts/demo", id: "yt_demo" };
}

// Express setup
const app = express();
app.use(cors());
app.use(bodyParser.json());

app.get('/health', (_req,res)=>{
  res.json({ status:'ok', time:Date.now() });
});

const projects: Record<string, any> = {};

app.post("/projects", (req, res) => {
  const { title, idea, tone, language, characterProfile } = req.body;
  const id = uuidv4();
  projects[id] = { id, title, idea, tone, language, characterProfile: characterProfile || null, created: Date.now(), scenes: [], lockedStyle: null, lockedNegativePrompt: null };
  res.json({ projectId: id });
});

app.post("/scripts", async (req, res) => {
  const { projectId, idea, tone } = req.body;
  const script = await generateScript(idea, tone);
  projects[projectId].script = script;
  res.json({ script });
});

app.post("/storyboards", async (req, res) => {
  const { script } = req.body;
  const items = await aiSplitStoryboard(script);
  const mapped = items.map((t, i) => ({ id: `sb_${i}`, index: i, text: t }));
  // Attempt to find projectId in request (optional) to persist
  const { projectId } = req.body;
  if (projectId && projects[projectId]) {
    projects[projectId].scenes = mapped.map(s => ({ ...s, prompt: null, imageUrl: null, motionUrl: null, status: 'pending', attempts: 0, variant: 0 }));
  }
  res.json({ items: mapped });
});

app.post("/assets/images", async (req, res) => {
  const { text, style, projectId, negativePrompt, includeContext = true, sceneIndex, force=false, variant=false } = req.body;
  // Fallback to global negative prompt if none provided
  const globalNeg = process.env.GLOBAL_NEGATIVE_PROMPT;
  const project = projectId ? projects[projectId] : null;
  if (project && !project.anchorToken) project.anchorToken = `CHAR_${projectId.slice(0,8)}`;

  const key = process.env.OPENAI_API_KEY || process.env.OPEN_AI_KEY || process.env.OPENAI_KEY;
  let finalPrompt = '';
  let contextExcerpt = '';
  if (includeContext && project?.script) {
    // Limit context to avoid hitting token limits; take first 1200 chars
    contextExcerpt = project.script.slice(0, 1200);
  }
  // Enforce locked style / negative prompt after first successful scene
  let effectiveStyle = project?.lockedStyle || style;
  let effectiveNegative = project?.lockedNegativePrompt || negativePrompt || globalNeg;
  if (project && project.lockedStyle) effectiveStyle = project.lockedStyle;
  if (project && project.lockedNegativePrompt) effectiveNegative = project.lockedNegativePrompt;

  if (key) {
    // Use ChatGPT to intelligently construct a scene-specific prompt
    const sys = 'You are an expert at creating detailed visual prompts for AI image generation. Your job is to create a single, coherent prompt that shows the main character performing the exact action described in the scene text.';
    
    const characterDesc = project?.characterProfile || 'the main character';
    const storyContext = project?.script ? `Full story context: ${project.script.slice(0, 600)}` : '';
    const sceneAction = text;
    
    const userPrompt = `${storyContext}

Character description: ${characterDesc}

Current scene text: "${sceneAction}"

Create a detailed visual prompt for this specific scene that:
1. Shows the character performing the EXACT action from the scene text
2. Includes specific physical details of the character
3. Describes the environment/setting that matches the story context
4. Uses cinematic, professional photography style
5. Keep it under 150 words

Format as a single descriptive paragraph, no bullet points.`;

    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: sys },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.7,
          max_tokens: 200
        })
      });
      
      if (!resp.ok) throw new Error(await resp.text());
      const data: any = await resp.json();
      finalPrompt = (data.choices?.[0]?.message?.content || '').trim();
      
      // Add style and negative prompt
      if (effectiveStyle) finalPrompt += `, ${effectiveStyle}`;
      if (effectiveNegative) finalPrompt += `. Avoid: ${effectiveNegative}`;
      
    } catch (e) {
      console.warn('ChatGPT prompt generation failed, using fallback:', e);
      // Fallback: direct construction
      finalPrompt = `${characterDesc} ${sceneAction}, cinematic still frame, ${effectiveStyle || 'professional photography, detailed, 4k'}`;
      if (effectiveNegative) finalPrompt += `. Avoid: ${effectiveNegative}`;
    }
  } else {
    finalPrompt = `${project?.characterProfile || 'main character'} ${text}, cinematic still frame`;
  }

  if (variant && project) {
    finalPrompt += ` variant v${variant === true && sceneIndex!=null ? (project.scenes?.[sceneIndex]?.variant||0)+1 : variant}`;
  }

  // Provider selection (openai | gemini | huggingface | custom)
  const provider = (process.env.IMAGE_PROVIDER || 'openai').toLowerCase();
  let url: string = '';
  try {
    if (provider === 'openai') {
      url = await callOpenAIImageAPI(finalPrompt);
    } else if (provider === 'gemini') {
      const gKey = process.env.GEMINI_API_KEY;
      const gModel = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image-preview';
      
      if (!gKey) {
        return res.status(400).json({ error: 'GEMINI_API_KEY missing', provider });
      }
      
      // Use Gemini's generateContent endpoint with the image-capable model
      const geminiResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gModel}:generateContent?key=${gKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `Generate an image: ${finalPrompt}`
            }]
          }],
          generationConfig: {
            temperature: 0.8,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
          }
        })
      });
      
      if (!geminiResp.ok) {
        const errorText = await geminiResp.text();
        throw new Error(`Gemini API error: ${geminiResp.status} ${errorText}`);
      }
      
      const gData: any = await geminiResp.json();
      console.log('Gemini response:', JSON.stringify(gData, null, 2));
      
      // Look for image data in the response
      let imageData: string | null = null;
      const candidates = gData.candidates || [];
      
      for (const candidate of candidates) {
        const parts = candidate.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            imageData = part.inlineData.data;
            break;
          }
        }
        if (imageData) break;
      }
      
      if (!imageData) {
        throw new Error('No image data found in Gemini response');
      }
      
      url = `data:image/png;base64,${imageData}`;
    } else if (provider === 'huggingface') {
      const hfKey = process.env.HF_API_KEY;
      const hfModel = process.env.HF_IMAGE_MODEL || 'stabilityai/stable-diffusion-xl-base-1.0';
      if (!hfKey) return res.status(400).json({ error: 'HF_API_KEY missing', provider });
      // Build prompt with negative prompt if provided
      const payload: any = { inputs: finalPrompt, parameters: { guidance_scale: 7.0, num_inference_steps: 28 } };
      if (effectiveNegative) payload.parameters.negative_prompt = effectiveNegative;
      const hfResp = await fetch(`https://api-inference.huggingface.co/models/${hfModel}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${hfKey}`, 'Accept': 'image/png', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!hfResp.ok) {
        const errTxt = await hfResp.text();
        throw new Error(errTxt);
      }
      const arrayBuf = await hfResp.arrayBuffer();
      const b64 = Buffer.from(arrayBuf).toString('base64');
      url = `data:image/png;base64,${b64}`;
    } else {
      // Custom: user supplies their own diffusion server endpoint in CUSTOM_IMAGE_BASE_URL
      const base = process.env.CUSTOM_IMAGE_BASE_URL;
      if (base) {
        const customResp = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: finalPrompt, negative_prompt: effectiveNegative }) });
        if (!customResp.ok) throw new Error(await customResp.text());
        const cData: any = await customResp.json();
        url = cData.url || cData.image || cData.data || '';
        if (!url) throw new Error('Custom provider returned no url');
      } else {
        url = `https://picsum.photos/seed/${encodeURIComponent(provider + '-' + finalPrompt)}/540/960`;
      }
    }
  } catch (providerErr:any) {
    console.error(`Provider ${provider} image generation failed`, providerErr);
    if (process.env.USE_IMAGE_PLACEHOLDER_ON_FAIL !== 'false') {
      url = `https://picsum.photos/seed/${encodeURIComponent(provider + '-' + finalPrompt)}/540/960`;
    } else {
      return res.status(502).json({ error: 'image_generation_failed', provider, details: String(providerErr) });
    }
  }

  // Persist scene data if available
  if (project && typeof sceneIndex === 'number' && project.scenes?.[sceneIndex]) {
    const scene = project.scenes[sceneIndex];
    if (!scene.imageUrl || force) {
      scene.prompt = finalPrompt;
      scene.imageUrl = url;
      scene.status = 'done';
      scene.attempts = (scene.attempts||0)+1;
      if (variant) scene.variant = (scene.variant||0)+1;
      // Lock style / negative after first success
      if (!project.lockedStyle) project.lockedStyle = style;
      if (!project.lockedNegativePrompt && negativePrompt) project.lockedNegativePrompt = negativePrompt;
    }
  }
  const isPlaceholder = /^https:\/\/picsum\.photos\//.test(url);
  res.json({ url, prompt: finalPrompt, anchor: project?.anchorToken, provider, lockedStyle: project?.lockedStyle, lockedNegativePrompt: project?.lockedNegativePrompt, placeholder: isPlaceholder });
});

// Export prompts for audit
app.get('/projects/:id/prompts', (req,res)=>{
  const p = projects[req.params.id];
  if(!p) return res.status(404).json({error:'Not found'});
  const prompts = (p.scenes||[]).map((s:any)=>({ index:s.index, text:s.text, prompt:s.prompt, imageUrl:s.imageUrl, variant:s.variant||0 }));
  res.json({ projectId: p.id, prompts });
});

app.post("/assets/motion", async (req, res) => {
  const { imageUrl } = req.body;
  const url = await animateImage(imageUrl);
  res.json({ url });
});

app.post("/voices", async (req, res) => {
  const { script, voiceId } = req.body;
  const url = await synthVoice(script, voiceId);
  res.json({ url });
});

app.post("/subtitles", async (req, res) => {
  const { script } = req.body;
  const subs = await alignSubtitles(script);
  res.json(subs);
});

app.post("/renders", async (req, res) => {
  const { projectId, quality } = req.body;
  const url = await renderVideo(projectId, quality);
  res.json({ url, quality });
});

app.post("/publish", async (req, res) => {
  const { renderUrl, payload } = req.body;
  const result = await publishVideo(renderUrl, payload);
  res.json(result);
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
