import React, { useMemo, useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Lightbulb, ListOrdered, Image as ImageIcon, Film, Mic2, Type, PlayCircle, Upload, RefreshCw, Settings, Wand2 } from "lucide-react";

// Minimal UI primitives (since shadcn components & alias not configured yet)
const cn = (...cls: (string|false|undefined)[]) => cls.filter(Boolean).join(" ");
const Card = ({ className, children }: any) => <div className={cn("glass-panel p-4", className)}>{children}</div>;
const CardHeader = ({ children }: any) => <div className="mb-3">{children}</div>;
const CardTitle = ({ children }: any) => <h2 className="font-semibold tracking-tight text-white">{children}</h2>;
const CardContent = ({ children }: any) => <div>{children}</div>;
const Button = ({ variant="primary", className, ...rest }: any) => <button {...rest} className={cn("text-sm font-medium inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 transition",
	variant==="ghost" && "bg-transparent hover:bg-white/10 text-white/80",
	variant==="secondary" && "bg-white/15 hover:bg-white/25 text-white",
	variant==="outline" && "border border-white/20 hover:bg-white/10 text-white",
	variant==="primary" && "bg-indigo-600 hover:bg-indigo-500 text-white",
	className)} />;
const Input = (props: any) => <input {...props} className={cn("w-full rounded-md bg-white/10 border border-white/20 px-3 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-indigo-500", props.className)} />;
const Textarea = (props: any) => <textarea {...props} className={cn("w-full rounded-md bg-white/10 border border-white/20 px-3 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-indigo-500", props.className)} />;
const Badge = ({ children, variant="default" }: any) => <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
	variant==="default" && "bg-indigo-600 text-white",
	variant==="secondary" && "bg-white/15 text-white/70",
	variant==="outline" && "border border-white/30 text-white/70",
)}>{children}</span>;
const Progress = ({ value }: { value:number }) => <div className="h-2 w-full rounded bg-white/10 overflow-hidden"><div className="h-full bg-gradient-to-r from-indigo-500 to-fuchsia-500" style={{width:`${value}%`}}/></div>;
const Slider = ({ value, onChange, min=0, max=100 }: any) => <input type="range" min={min} max={max} value={value} onChange={(e)=>onChange?.([Number(e.target.value)])} className="w-full"/>;
const Switch = ({ checked, onCheckedChange }: any) => <button onClick={()=>onCheckedChange(!checked)} className={cn("w-11 h-6 rounded-full relative transition", checked?"bg-indigo-500":"bg-white/20")}>{/* knob */}<span className={cn("absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition", checked && "translate-x-5")}/></button>;

// Tooltip / Dialog placeholders (no portals for simplicity)
const TooltipProvider = ({ children }: any)=> children;
const Tooltip = ({ children }: any)=> children;
const TooltipTrigger = ({ children }: any)=> children;
const TooltipContent = ({ children }: any)=> <div className="text-xs text-white/60">{children}</div>;
const Dialog = ({ children }: any)=> <div>{children}</div>;
const DialogTrigger = ({ children }: any)=> children;
const DialogContent = ({ children }: any)=> <div className="mt-4 p-4 border border-white/10 rounded-xl bg-black/60">{children}</div>;
const DialogHeader = ({ children }: any)=> <div className="mb-4">{children}</div>;
const DialogTitle = ({ children }: any)=> <h3 className="text-lg font-semibold text-white">{children}</h3>;
const DialogFooter = ({ children }: any)=> <div className="mt-4 flex justify-end gap-2">{children}</div>;

// Select minimal
const Select = ({ value, onValueChange, children }: any)=> <div className="relative">{children}</div>;
const SelectTrigger = ({ children }: any)=> <div className="w-full rounded-md bg-white/10 border border-white/20 px-3 py-2 text-sm text-white flex items-center justify-between cursor-pointer">{children}</div>;
const SelectValue = ({ placeholder }: any)=> <span className="text-white/70">{placeholder}</span>;
const SelectContent = ({ children }: any)=> <div className="mt-1 grid gap-1">{children}</div>;
const SelectItem = ({ value, children, onSelect }: any)=> <button onClick={()=>onSelect?.(value)} className="text-left px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-sm text-white/80">{children}</button>;

// Types & constants
type StepKey = "idea"|"storyboard"|"assets"|"voice"|"subtitles"|"render"|"publish";
const steps: { key: StepKey; label: string; icon: any }[] = [
	{ key: "idea", label: "Idea & Script", icon: Lightbulb },
	{ key: "storyboard", label: "Storyboard", icon: ListOrdered },
	{ key: "assets", label: "Assets", icon: ImageIcon },
	{ key: "voice", label: "Voice", icon: Mic2 },
	{ key: "subtitles", label: "Subtitles", icon: Type },
	{ key: "render", label: "Render", icon: PlayCircle },
	{ key: "publish", label: "Publish", icon: Upload },
];

// Backend API (partial integration: projects + scripts)
const sleep = (ms:number)=> new Promise(r=>setTimeout(r,ms));
const API_BASE = (import.meta as any).env?.VITE_API_BASE || 'http://localhost:4000';
async function checkHealth(){
	try { const r = await fetch(`${API_BASE}/health`); if(!r.ok) return false; return true; } catch { return false; }
}
const api = {
	async createProject(payload:{title:string; idea:string; tone:string; language:string; characterProfile?:string}){
		const res = await fetch(`${API_BASE}/projects`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
		if(!res.ok) throw new Error(await res.text());
		return res.json();
	},
	async generateScript(payload:{projectId:string; idea:string; tone:string}){
		const res = await fetch(`${API_BASE}/scripts`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
		if(!res.ok) throw new Error(await res.text());
		return res.json();
	},
	// Use real backend storyboard endpoint (falls back only if network error)
	async splitStoryboard(script:string, projectId?:string){
		try {
			const res = await fetch(`${API_BASE}/storyboards`,{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ script, projectId })});
			if(!res.ok) throw new Error(await res.text());
			return res.json();
		} catch(err){
			// Fallback local split so UI still works offline
			const words=script.split(/\s+/).filter(Boolean); const items=[] as any[]; for(let i=0;i<words.length;i+=10){ items.push({id:`sb_${i/10}`, index:i/10, text:words.slice(i,i+10).join(" ")}); }
			return { items, fallback:true };
		}
	},
	async generateImage(){ await sleep(100); return { url: ""}; },
	async animateImage(){ await sleep(100); return { url: ""}; },
	async synthVoice(){ await sleep(200); return { url: ""}; },
	async alignSubtitles(){ await sleep(150); return { srt:""}; },
	async render(_:string, quality:"proxy"|"final"){ await sleep(300); return { mp4Url: quality+".mp4"}; },
	async publish(){ await sleep(200); return { url:"https://example.com"}; },
};

function GradientTile({ label }: { label:string }){
	return <div className="relative aspect-[9/16] w-full rounded-xl bg-gradient-to-br from-indigo-500/30 via-fuchsia-500/30 to-purple-500/30 ring-1 ring-white/10 overflow-hidden">
		<div className="absolute inset-0 backdrop-blur-[2px]"/>
		<div className="absolute bottom-2 left-2 text-[10px] font-medium text-white/90">{label}</div>
	</div>;
}
const StepChip = ({ done }: { done:boolean }) => <Badge variant={done?"default":"secondary"}>{done?"Done":"Pending"}</Badge>;

export default function ShortsAIStudio(){
	const [activeStep,setActiveStep]=useState<StepKey>("idea");
	const [projectId,setProjectId]=useState<string|null>(null);
	const [title,setTitle]=useState("Midnight Coordinates");
	const [idea,setIdea]=useState("A mysterious USB found in a DJ booth triggers a hunt.");
	const [tone,setTone]=useState("mysterious, cinematic");
	const [language,setLanguage]=useState("en");
	const [characterProfile,setCharacterProfile]=useState("A 22-year-old female underground DJ with neon blue hair, silver jacket, and a small geometric tattoo under her left eye");
	const [script,setScript]=useState("");
	const [storyboard,setStoryboard]=useState<any[]>([]); // items: {id,index,text,imageUrl?,motionUrl?,status}
	const [imageStyle,setImageStyle]=useState("cinematic ultra-realistic, moody lighting, 4k detail");
	const [voiceId,setVoiceId]=useState("voice_a");
	const [stability,setStability]=useState(60);
	const [similarity,setSimilarity]=useState(60);
	const [proxyUrl,setProxyUrl]=useState("");
	const [finalUrl,setFinalUrl]=useState("");
	const [caption,setCaption]=useState("We followed the beat.");
	const [hashtags,setHashtags]=useState("#demo #shorts");
	const [madeForKids,setMadeForKids]=useState(false);
	const [syntheticMedia,setSyntheticMedia]=useState(true);
	const [publishedUrl,setPublishedUrl]=useState("");
	const [generating,setGenerating]=useState(false);
	const [genError,setGenError]=useState<string|undefined>();
	// Auto-retry state
	const [autoRetry,setAutoRetry]=useState(false);
	const [retryAttempt,setRetryAttempt]=useState(0);
	const [retryDelay,setRetryDelay]=useState(0); // seconds until next attempt
	const [countdown,setCountdown]=useState(0);
	// Simple toast system
	const [toasts,setToasts]=useState<{id:number;message:string;type:'info'|'error'|'success'}[]>([]);
	const pushToast = useCallback((message:string,type:'info'|'error'|'success'='info')=>{
		setToasts(t=>[...t,{id:Date.now()+Math.random(),message,type}]);
	},[]);
	const removeToast = (id:number)=> setToasts(t=>t.filter(x=>x.id!==id));

	const done = useMemo(()=>({
		idea: !!projectId && !!script,
		storyboard: storyboard.length>0,
		assets: storyboard.length>0 && storyboard.every(s=>s.imageUrl && s.motionUrl),
		voice: !!voiceId,
		subtitles: !!proxyUrl,
		render: !!finalUrl,
		publish: !!publishedUrl,
	}),[projectId,script,storyboard,voiceId,proxyUrl,finalUrl,publishedUrl]);

	const overallProgress = useMemo(()=>{
		const order:StepKey[]=["idea","storyboard","assets","voice","subtitles","render","publish"]; return Math.round(order.reduce((a,k)=>a+(done[k]?1:0),0)/order.length*100);
	},[done]);

	function scheduleRetry(){
		const nextAttempt = retryAttempt+1;
		if(nextAttempt>3){
			setAutoRetry(false); setRetryAttempt(0); setRetryDelay(0); setCountdown(0);
			pushToast('Stopped retrying after 3 attempts','error');
			return;
		}
		const delay = Math.min(2 * Math.pow(2,nextAttempt-1), 10); // 2,4,8 (cap 10)
		setRetryAttempt(nextAttempt);
		setRetryDelay(delay);
		setCountdown(delay);
		setAutoRetry(true);
		pushToast(`Retrying in ${delay}s (attempt ${nextAttempt}/3)`,'info');
	}

	async function attemptGeneration(){
		try {
			setGenError(undefined); setGenerating(true);
			const { projectId } = await api.createProject({ title, idea, tone, language, characterProfile });
			setProjectId(projectId);
			const { script } = await api.generateScript({ projectId, idea, tone });
			setScript(script);
			
			// Don't auto-generate storyboard - let user control the process
			setActiveStep("storyboard");
			setAutoRetry(false); setRetryAttempt(0); setRetryDelay(0); setCountdown(0);
			pushToast('Script generated - click "Split" to create storyboard','success');
		} catch (e:any){
			console.error(e);
			if(e instanceof TypeError && e.message.includes('fetch')){
				setGenError('Network error: could not reach backend');
				scheduleRetry();
			}else{
				setGenError(e.message || 'Failed to generate');
				// only retry network failures
			}
		} finally { setGenerating(false); }
	}

	async function handleCreateProject(){
		if(!(await checkHealth())){
			setGenError('Backend not reachable on '+API_BASE);
			return;
		}
		// Reset any previous retry sequence and attempt fresh
		setAutoRetry(false); setRetryAttempt(0); setRetryDelay(0); setCountdown(0);
		attemptGeneration();
	}

	// Countdown effect for retry
	useEffect(()=>{
		if(!autoRetry || countdown<=0) return;
		const id = setTimeout(()=> setCountdown(c=>c-1),1000);
		return ()=> clearTimeout(id);
	},[autoRetry,countdown]);
	// Trigger attempt after countdown completes
	useEffect(()=>{
		if(autoRetry && countdown===0 && retryDelay>0){
			attemptGeneration();
		}
	},[autoRetry,countdown,retryDelay]);

	function cancelRetry(){
		setAutoRetry(false); setRetryAttempt(0); setRetryDelay(0); setCountdown(0);
		pushToast('Auto-retry cancelled','info');
	}
	async function handleSplitStoryboard(){
		if(!script.trim()) return;
		try {
			const res = await fetch(`${API_BASE}/storyboards`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ script })});
			if(!res.ok) throw new Error(await res.text());
			const data = await res.json();
			setStoryboard(data.items.map((it:any)=>({...it,status:'pending'})));
			pushToast('Storyboard created','success');
		} catch(e:any){
			pushToast('Storyboard failed: '+(e.message||'error'),'error');
		}
	}

	async function generateSceneAsset(i:number){
		setStoryboard(sb=> sb.map((s,idx)=> idx===i?{...s,status:'generating-image'}:s));
		let imageUrl:string|undefined; let motionUrl:string|undefined;
		try {
			// Pass character context and scene info for better prompts
			const imgRes = await fetch(`${API_BASE}/assets/images`,{
				method:'POST',
				headers:{'Content-Type':'application/json'},
				body:JSON.stringify({ 
					text: storyboard[i].text, 
					style: imageStyle, 
					projectId,
					sceneIndex: i,
					includeContext: true,
					negativePrompt: "blurry, low quality, text overlay, watermark, multiple faces, deformed"
				})
			});
			if(!imgRes.ok) throw new Error(await imgRes.text());
			const imgData = await imgRes.json();
			imageUrl = imgData.url;
			console.log('Generated prompt for scene', i, ':', imgData.prompt);
			
			setStoryboard(sb=> sb.map((s,idx)=> idx===i?{...s,imageUrl,status:'animating'}:s));
			const motionRes = await fetch(`${API_BASE}/assets/motion`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ imageUrl })});
			if(!motionRes.ok) throw new Error(await motionRes.text());
			motionUrl = (await motionRes.json()).url;
			setStoryboard(sb=> sb.map((s,idx)=> idx===i?{...s,imageUrl,motionUrl,status:'done'}:s));
		} catch(e:any){
			pushToast(`Scene ${i+1} failed: ${(e.message)||'error'}`,'error');
			setStoryboard(sb=> sb.map((s,idx)=> idx===i?{...s,status:'error'}:s));
		}
	}

	async function handleGenerateAssets(){
		// Instead of auto-generating all, just show a message
		pushToast('Click individual "Generate" buttons for each scene to control the process','info');
	}

	function regenerateScene(i:number){ generateSceneAsset(i); }
	async function handleBuildVoice(){ await api.synthVoice(); }
	async function handleAlignSubsAndProxy(){ await api.alignSubtitles(); const { mp4Url }= await api.render(projectId!,"proxy"); setProxyUrl(mp4Url); }
	async function handleFinalRender(){ const { mp4Url }= await api.render(projectId!,"final"); setFinalUrl(mp4Url); }
	async function handlePublish(){ const { url }= await api.publish(); setPublishedUrl(url); }

	return <div className="min-h-screen text-white bg-[#0f172a]">
		{/* Toasts */}
		<div className="fixed z-50 top-4 right-4 space-y-2 w-64">
			{toasts.map(t=> <div key={t.id} className={`rounded-md text-sm px-3 py-2 shadow-glow border flex justify-between items-start gap-2 ${t.type==='error'?'bg-red-600/20 border-red-500/40 text-red-200':t.type==='success'?'bg-emerald-600/20 border-emerald-500/40 text-emerald-200':'bg-slate-700/60 border-slate-500/30 text-slate-100'}`}> <span className="flex-1">{t.message}</span><button onClick={()=>removeToast(t.id)} className="text-xs opacity-60 hover:opacity-100">×</button></div>)}
		</div>
		<header className="border-b border-white/10 px-6 py-3 flex items-center gap-4">
			<div className="h-8 w-8 rounded-lg bg-gradient-to-br from-fuchsia-500 to-indigo-500"/>
			<h1 className="font-semibold">Shorts AI Studio</h1>
			<Badge variant="outline">MVP</Badge>
		</header>
		<main className="max-w-7xl mx-auto px-6 py-6 grid gap-6 lg:grid-cols-[260px_1fr]">
			<aside>
				<Card className="bg-black/40">
					<CardHeader><CardTitle>Build Steps</CardTitle></CardHeader>
					<CardContent className="space-y-2">
						{steps.map(({key,label,icon:Icon})=> <button key={key} onClick={()=>setActiveStep(key)} className={cn("w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm", activeStep===key?"bg-white/10":"hover:bg-white/5")}> <span className="flex items-center gap-2"><Icon className="h-4 w-4"/><span>{label}</span></span><StepChip done={done[key]} /></button>)}
						<div className="pt-2 space-y-1"><div className="text-[11px] text-white/60">Overall progress</div><Progress value={overallProgress}/></div>
					</CardContent>
				</Card>
			</aside>
			<section className="space-y-6">
				{activeStep==="idea" && <Card className="bg-black/40"><CardHeader><CardTitle>Idea & Script</CardTitle></CardHeader><CardContent className="grid md:grid-cols-2 gap-6">
					<div className="space-y-3">
						<label className="text-xs font-medium">Title</label><Input value={title} onChange={e=>setTitle(e.target.value)}/>
						<label className="text-xs font-medium">Idea</label><Textarea rows={6} value={idea} onChange={e=>setIdea(e.target.value)}/>
						<div className="grid grid-cols-2 gap-3">
							<div><label className="text-xs font-medium">Tone</label><Input value={tone} onChange={e=>setTone(e.target.value)}/></div>
							<div><label className="text-xs font-medium">Language</label><Input value={language} onChange={e=>setLanguage(e.target.value)}/></div>
						</div>
							<div>
								<label className="text-xs font-medium flex items-center justify-between">Character Profile <span className="text-[10px] font-normal text-white/50">(stay consistent)</span></label>
								<Textarea rows={4} value={characterProfile} onChange={e=>setCharacterProfile(e.target.value)} placeholder="e.g. A 22-year-old female underground DJ with neon blue hair..." />
								<p className="text-[10px] text-white/40 mt-1">Describe stable physical traits, clothing, signature colors, mood. Avoid changing later for consistency.</p>
							</div>
						<div className="flex gap-3 pt-2">
							<Button onClick={handleCreateProject} disabled={generating || autoRetry}>
								{generating ? <><Wand2 className="h-4 w-4 animate-spin"/>Generating...</> : autoRetry ? <><Wand2 className="h-4 w-4 animate-pulse"/>Retry in {countdown}s</> : <><Wand2 className="h-4 w-4"/>Generate Script</>}
							</Button>
							{autoRetry && <Button variant="outline" onClick={cancelRetry} className="ml-1">Cancel</Button>}
							<Button variant="secondary" disabled={!script} onClick={()=>setActiveStep("storyboard")}>Continue</Button>
						</div>
					</div>
					<div className="space-y-3">
						<label className="text-xs font-medium">Generated Script</label>
						<Textarea rows={16} value={script} onChange={e=>setScript(e.target.value)}/>
						<div className="text-[11px] text-white/60 flex justify-between">
							<span>Tip: keep under 200 words.</span>
							{genError && <span className="text-red-400">{genError}{autoRetry && ` (attempt ${retryAttempt+1}/3 soon)`}</span>}
						</div>
					</div>
				</CardContent></Card>}
				{activeStep==="storyboard" && <Card className="bg-black/40"><CardHeader><CardTitle>Storyboard</CardTitle></CardHeader><CardContent className="space-y-4">
						<div className="flex flex-wrap gap-3 items-end">
							<Button onClick={handleSplitStoryboard}><ListOrdered className="h-4 w-4"/>Split</Button>
							<Button variant="secondary" disabled={!storyboard.length} onClick={handleGenerateAssets}><ImageIcon className="h-4 w-4"/>Manual Mode</Button>
							<div className="flex-1 min-w-[240px]">
								<label className="text-[11px] font-medium">Image Style Prompt</label>
								<Input value={imageStyle} onChange={e=>setImageStyle(e.target.value)} placeholder="cinematic..." />
							</div>
						</div>
						{storyboard.length===0? <div className="text-sm text-white/60">No storyboard yet.</div>: <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{storyboard.map((s,i)=> <Card key={s.id} className="p-3 space-y-3 group">
							<div className="relative aspect-[9/16] w-full rounded-xl overflow-hidden bg-white/5 border border-white/10 flex items-center justify-center text-[10px] text-white/50">
								{s.imageUrl ? <img src={s.imageUrl} alt={s.text} className="absolute inset-0 w-full h-full object-cover"/> : <span>{s.status==='generating-image'?'Generating image...':'No image'}</span>}
								{s.status && <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/50 backdrop-blur text-[9px] uppercase tracking-wide">{s.status}</span>}
								{(s.status==='done' || s.status==='error') && <button onClick={()=>regenerateScene(i)} className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition bg-black/60 rounded px-1.5 py-0.5 text-[9px]">Regen</button>}
							</div>
							<div className="text-[11px] min-h-[42px] text-white/80 line-clamp-3">{s.text}</div>
							<div className="flex gap-2 flex-wrap items-center">
								<Badge variant={s.imageUrl?"default":"secondary"}>Img</Badge>
								<Badge variant={s.motionUrl?"default":"secondary"}>Motion</Badge>
								{s.status==='error' && <Badge variant="outline">Error</Badge>}
								{s.status==='pending' && <Button onClick={()=>generateSceneAsset(i)} className="text-[9px] px-2 py-1 h-auto">Generate</Button>}
								{s.status==='generating-image' && <span className="text-[9px] text-blue-400">Generating...</span>}
							</div>
						</Card>)}</div>}
					</CardContent></Card>}
				{activeStep==="voice" && <Card className="bg-black/40"><CardHeader><CardTitle>Voiceover</CardTitle></CardHeader><CardContent className="grid md:grid-cols-[1fr_340px] gap-6">
					<div className="space-y-3">
						<label className="text-xs font-medium">Voice Id</label><Input value={voiceId} onChange={e=>setVoiceId(e.target.value)}/>
						<div className="grid grid-cols-2 gap-6 pt-2">
							<div><div className="flex justify-between text-[11px] mb-1"><span>Stability</span><span>{stability}</span></div><Slider value={[stability]} onChange={v=>setStability(v[0])}/></div>
							<div><div className="flex justify-between text-[11px] mb-1"><span>Similarity</span><span>{similarity}</span></div><Slider value={[similarity]} onChange={v=>setSimilarity(v[0])}/></div>
						</div>
						<div className="flex gap-3 pt-2"><Button onClick={handleBuildVoice}><Mic2 className="h-4 w-4"/>Voice</Button><Button variant="secondary" onClick={handleAlignSubsAndProxy}><Film className="h-4 w-4"/>Proxy+Subs</Button></div>
					</div>
					<div className="space-y-2"><div className="text-xs font-medium">Script Preview</div><Textarea rows={12} value={script} onChange={e=>setScript(e.target.value)}/></div>
				</CardContent></Card>}
				{activeStep==="subtitles" && <Card className="bg-black/40"><CardHeader><CardTitle>Subtitles & Proxy</CardTitle></CardHeader><CardContent className="grid md:grid-cols-[1fr_340px] gap-6">
					<div className="rounded-xl bg-white/5 border border-white/10 min-h-[300px] flex items-center justify-center text-sm text-white/60">{proxyUrl?"Proxy ready":"Build proxy first in Voice step"}</div>
					<div className="space-y-4"><div className="flex gap-3"><Button onClick={handleFinalRender} disabled={!proxyUrl}><PlayCircle className="h-4 w-4"/>Render Final</Button><Button variant="secondary" disabled={!proxyUrl} onClick={()=>setActiveStep("render")}>Continue</Button></div></div>
				</CardContent></Card>}
				{activeStep==="render" && <Card className="bg-black/40"><CardHeader><CardTitle>Final Render</CardTitle></CardHeader><CardContent className="grid md:grid-cols-[1fr_340px] gap-6"><div className="rounded-xl bg-white/5 border border-white/10 min-h-[300px] flex items-center justify-center text-sm text-white/60">{finalUrl?"Final ready":"Render your final output"}</div><div className="space-y-4"><Button onClick={handleFinalRender}><PlayCircle className="h-4 w-4"/>Render Final</Button><Button variant="secondary" disabled={!finalUrl && !proxyUrl} onClick={()=>setActiveStep("publish")}>Continue</Button></div></CardContent></Card>}
				{activeStep==="publish" && <Card className="bg-black/40"><CardHeader><CardTitle>Publish</CardTitle></CardHeader><CardContent className="grid md:grid-cols-2 gap-6"><div className="space-y-3"><label className="text-xs font-medium">Caption</label><Input value={caption} onChange={e=>setCaption(e.target.value)}/><label className="text-xs font-medium">Hashtags</label><Input value={hashtags} onChange={e=>setHashtags(e.target.value)}/><div className="flex items-center gap-2 text-xs"><Switch checked={madeForKids} onCheckedChange={setMadeForKids}/> <span>Made for kids</span></div><div className="flex items-center gap-2 text-xs"><Switch checked={syntheticMedia} onCheckedChange={setSyntheticMedia}/> <span>Synthetic media</span></div><div className="flex gap-3 pt-2"><Button onClick={handlePublish} disabled={!finalUrl && !proxyUrl}><Upload className="h-4 w-4"/>Publish</Button>{publishedUrl && <a href={publishedUrl} target="_blank" className="text-sm underline">Open</a>}</div></div><div className="rounded-xl bg-white/5 border border-white/10 min-h-[220px] flex items-center justify-center text-sm text-white/60">{publishedUrl?"Published!":"Preview"}</div></CardContent></Card>}
			</section>
		</main>
		<footer className="text-center text-[11px] text-white/50 py-6">© {new Date().getFullYear()} Shorts AI Studio</footer>
	</div>;
}
