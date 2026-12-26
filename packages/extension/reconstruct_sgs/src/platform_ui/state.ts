import { lib, game, get, _status } from "noname";
import type { PackBundle } from "../types.ts";
import { DIY_GENERAL_ROLES, scorePairSynergy } from "../ai_tactics.ts";

export type PlatformMode = "two" | "identity" | "doudizhu" | "single";
export type PlatformView = "lobby" | "codex" | "room" | "ingame";
export type SeatType = "host" | "ai" | "agent" | "waiting";

export interface SeatConfig {
	seatIndex: number;
	type: SeatType;
	name: string;
}

export interface RoomConfig {
	mode: PlatformMode;
	playerCount: number; // identity: 6 or 8; two: 4; doudizhu: 3; single: 2
	viewTeammateHand: boolean; // 2v2 toggle
	roomCode: string;
	seats: SeatConfig[];
}

export type TableZoomOption = "auto" | "1.0" | "1.25" | "1.5" | "1.75";

export interface PlatformSettings {
	volume: number; // 0..100
	gameSpeed: "slow" | "normal" | "fast" | "veryfast";
	tableBg: "xuanpaper" | "wood" | "ink" | "default";
	tableZoom: TableZoomOption;
	aiAgentEnabled: boolean;
	aiAgentUrl: string;
}

export interface DiyGeneralInfo {
	id: string;
	name: string;
	title: string;
	group: string;
	sex: string;
	hp: number;
	maxHp: number;
	hpText: string;
	skills: string[];
	packKey: string;
	packName: string;
	portraitUrl: string;
	skillDetails: Array<{ id: string; name: string; desc: string }>;
}

export interface DiyPackSummary {
	key: string;
	name: string;
	ids: string[];
}

const KEY_VIEW = "diy_platform_view";
const KEY_ROOM = "diy_platform_room";
const KEY_SETTINGS = "diy_platform_settings";
const KEY_ACTIVE_MATCH = "diy_platform_active_match";

export const MODE_META: Record<
	PlatformMode,
	{
		title: string;
		subtitle: string;
		roomTitle: string;
		nonameMode: string;
		defaultCount: number;
		accent: string;
	}
> = {
	two: {
		title: "2v2",
		subtitle: "双人成双",
		roomTitle: "2v2房间",
		nonameMode: "versus",
		defaultCount: 4,
		accent: "#b5692d",
	},
	identity: {
		title: "身份场",
		subtitle: "6人 / 8人军争",
		roomTitle: "身份场房间",
		nonameMode: "identity",
		defaultCount: 6,
		accent: "#9e3a2b",
	},
	doudizhu: {
		title: "斗地主",
		subtitle: "三人斗地主",
		roomTitle: "斗地主房间",
		nonameMode: "doudizhu",
		defaultCount: 3,
		accent: "#a87424",
	},
	single: {
		title: "单挑",
		subtitle: "1v1 对决",
		roomTitle: "单挑房间",
		nonameMode: "single",
		defaultCount: 2,
		accent: "#5d6e3a",
	},
};

export const GROUP_META: Record<string, { label: string; color: string; border: string; bg: string }> = {
	wei: { label: "魏", color: "#d6e6ff", border: "#3d6aa3", bg: "linear-gradient(145deg,#2a4f82,#1a3357)" },
	shu: { label: "蜀", color: "#e3f5d5", border: "#4d8a3f", bg: "linear-gradient(145deg,#3b7330,#234a1c)" },
	wu: { label: "吴", color: "#ffe0d6", border: "#a83d2e", bg: "linear-gradient(145deg,#8c2c20,#5c1911)" },
	qun: { label: "群", color: "#f5ebd3", border: "#8f7a4a", bg: "linear-gradient(145deg,#736136,#4a3d20)" },
	jin: { label: "晋", color: "#efe0ff", border: "#7a4fa3", bg: "linear-gradient(145deg,#5e3985,#3a2157)" },
	shen: { label: "神", color: "#fff1c7", border: "#c79a36", bg: "linear-gradient(145deg,#9c721b,#5e420b)" },
};

let registeredPacks: PackBundle[] = [];
let cachedGenerals: DiyGeneralInfo[] = [];
let cachedPackSummaries: DiyPackSummary[] = [];

export function shouldEnablePlatformUI(): boolean {
	try {
		const params = new URLSearchParams(window.location.search);
		if (params.get("no_diy_ui") === "1") {
			return false;
		}
		if (params.get("diy_ui") === "1") {
			return true;
		}
		// 无头自动化训练脚本（Edge --headless=new 且未显式带 ?diy_ui=1）自动跳过大厅，保持 100 局训练脚本零干扰
		if (/Headless/i.test(navigator.userAgent)) {
			return false;
		}
		return true;
	} catch {
		return true;
	}
}

export function registerDiyPacks(packs: PackBundle[]): void {
	registeredPacks = packs;
	rebuildCatalog();
}

function parseHp(raw: any): { hp: number; maxHp: number; hpText: string } {
	if (typeof raw === "number") {
		return { hp: raw, maxHp: raw, hpText: String(raw) };
	}
	const str = String(raw ?? "4");
	if (str.includes("/")) {
		const [a, b] = str.split("/").map(n => Number(n) || 4);
		return { hp: a, maxHp: b, hpText: `${a}/${b}` };
	}
	const n = Number(str) || 4;
	return { hp: n, maxHp: n, hpText: String(n) };
}

export function rebuildCatalog(): void {
	const list: DiyGeneralInfo[] = [];
	const summaries: DiyPackSummary[] = [];

	for (const pack of registeredPacks) {
		const ids = Object.keys(pack.character);
		summaries.push({
			key: pack.sortKey,
			name: pack.sortName,
			ids,
		});
		for (const id of ids) {
			const def = pack.character[id];
			const hpInfo = parseHp(def.hp);
			const skills: string[] = Array.isArray(def.skills) ? def.skills : [];
			const skillDetails = skills.map(sid => ({
				id: sid,
				name: pack.translate[sid] || lib.translate?.[sid] || sid,
				desc: pack.translate[`${sid}_info`] || lib.translate?.[`${sid}_info`] || "暂无技能描述",
			}));
			// 衍生技能也附带展示在详情里
			const derivations: string[] = [];
			for (const sid of skills) {
				const sk = pack.skill[sid];
				if (sk?.derivation) {
					const ds = Array.isArray(sk.derivation) ? sk.derivation : [sk.derivation];
					for (const d of ds) {
						if (!skills.includes(d) && !derivations.includes(d)) {
							derivations.push(d);
						}
					}
				}
			}
			for (const did of derivations) {
				skillDetails.push({
					id: did,
					name: `${pack.translate[did] || lib.translate?.[did] || did}（衍生）`,
					desc: pack.translate[`${did}_info`] || lib.translate?.[`${did}_info`] || "暂无技能描述",
				});
			}

			let portraitUrl = `extension/reconstruct_sgs/image/character/${id}.webp`;
			if (def.img && typeof def.img === "string") {
				portraitUrl = def.img.replace(/^ext:/, "extension/");
			}

			list.push({
				id,
				name: pack.translate[id] || lib.translate?.[id] || id,
				title: pack.characterTitle[id] || lib.characterTitle?.[id] || "",
				group: def.group || "qun",
				sex: def.sex || "male",
				hp: hpInfo.hp,
				maxHp: hpInfo.maxHp,
				hpText: hpInfo.hpText,
				skills,
				packKey: pack.sortKey,
				packName: pack.sortName,
				portraitUrl,
				skillDetails,
			});
		}
	}

	cachedGenerals = list;
	cachedPackSummaries = summaries;
}

export function getDiyGenerals(): DiyGeneralInfo[] {
	if (!cachedGenerals.length && registeredPacks.length) {
		rebuildCatalog();
	}
	return cachedGenerals;
}

export function getDiyGeneralById(id: string): DiyGeneralInfo | undefined {
	return getDiyGenerals().find(g => g.id === id);
}

export function getDiyPackSummaries(): DiyPackSummary[] {
	if (!cachedPackSummaries.length && registeredPacks.length) {
		rebuildCatalog();
	}
	return cachedPackSummaries;
}

export function getAllDiyIds(): string[] {
	return getDiyGenerals().map(g => g.id);
}

export function createDefaultRoom(mode: PlatformMode, prev?: Partial<RoomConfig>): RoomConfig {
	const meta = MODE_META[mode];
	const count = mode === "identity" ? (prev?.playerCount === 8 ? 8 : 6) : meta.defaultCount;
	const roomCode = prev?.roomCode || String(Math.floor(1000 + Math.random() * 9000));
	const seats: SeatConfig[] = [];
	for (let i = 0; i < count; i++) {
		if (i === 0) {
			seats.push({ seatIndex: 0, type: "host", name: "房主 (玩家)" });
		} else {
			const oldSeat = prev?.seats?.[i];
			const t: SeatType = oldSeat && oldSeat.type !== "host" ? oldSeat.type : "ai";
			seats.push({
				seatIndex: i,
				type: t,
				name: t === "agent" ? "AI 陪玩 (Agent)" : t === "waiting" ? "等待联机 / 空位" : "普通人机",
			});
		}
	}
	return {
		mode,
		playerCount: count,
		viewTeammateHand: prev?.viewTeammateHand !== undefined ? prev.viewTeammateHand : true,
		roomCode,
		seats,
	};
}

export function loadSavedRoom(mode?: PlatformMode): RoomConfig {
	try {
		const raw = sessionStorage.getItem(KEY_ROOM);
		if (raw) {
			const parsed = JSON.parse(raw) as RoomConfig;
			if (!mode || parsed.mode === mode) {
				return createDefaultRoom(parsed.mode, parsed);
			}
		}
	} catch {}
	return createDefaultRoom(mode || "two");
}

export function saveRoomConfig(room: RoomConfig): void {
	try {
		sessionStorage.setItem(KEY_ROOM, JSON.stringify(room));
	} catch {}
}

export function getPendingView(): PlatformView {
	try {
		const v = sessionStorage.getItem(KEY_VIEW) as PlatformView | null;
		if (v === "room" || v === "codex" || v === "ingame" || v === "lobby") {
			return v;
		}
	} catch {}
	return "lobby";
}

export function setPendingView(view: PlatformView): void {
	try {
		sessionStorage.setItem(KEY_VIEW, view);
	} catch {}
}

export function markActiveMatch(room: RoomConfig | null): void {
	try {
		if (room) {
			sessionStorage.setItem(KEY_ACTIVE_MATCH, JSON.stringify(room));
		} else {
			sessionStorage.removeItem(KEY_ACTIVE_MATCH);
		}
	} catch {}
}

export function getActiveMatch(): RoomConfig | null {
	try {
		const raw = sessionStorage.getItem(KEY_ACTIVE_MATCH);
		if (raw) {
			return JSON.parse(raw) as RoomConfig;
		}
	} catch {}
	return null;
}

export function loadSettings(): PlatformSettings {
	const defaults: PlatformSettings = {
		volume: 70,
		gameSpeed: "fast",
		tableBg: "xuanpaper",
		tableZoom: "auto",
		aiAgentEnabled: false,
		aiAgentUrl: "http://127.0.0.1:8787",
	};
	try {
		const raw = localStorage.getItem(KEY_SETTINGS);
		if (raw) {
			return { ...defaults, ...JSON.parse(raw) };
		}
	} catch {}
	return defaults;
}

export function computeEffectiveTableZoom(opt: TableZoomOption): number {
	if (opt !== "auto") {
		const n = Number(opt);
		return Number.isFinite(n) && n >= 0.8 && n <= 2.2 ? n : 1;
	}
	const w = window.innerWidth || document.documentElement.clientWidth || 1280;
	if (w >= 3200) {
		return 1.7;
	}
	if (w >= 2200) {
		return 1.45;
	}
	if (w >= 1800) {
		return 1.2;
	}
	return 1.0;
}

let resizeZoomBound = false;

export function applyTableZoom(opt?: TableZoomOption): void {
	try {
		const modeOpt = opt ?? loadSettings().tableZoom;
		const targetZoom = computeEffectiveTableZoom(modeOpt);
		if (typeof game === "object" && game) {
			(game as any).documentZoom = targetZoom;
		}
		const uiObj = (globalThis as any).ui;
		if (uiObj && typeof uiObj.updatez === "function") {
			uiObj.updatez();
		} else if (document.body) {
			const w = document.documentElement.offsetWidth || window.innerWidth;
			const h = document.documentElement.offsetHeight || window.innerHeight;
			if (targetZoom !== 1) {
				document.body.style.width = `${Math.round(w / targetZoom)}px`;
				document.body.style.height = `${Math.round(h / targetZoom)}px`;
				document.body.style.transform = `scale(${Math.floor(targetZoom * 100) / 100})`;
				document.body.style.transformOrigin = "0 0";
			} else {
				document.body.style.width = `${w}px`;
				document.body.style.height = `${h}px`;
				document.body.style.transform = "";
			}
		}
		if (!resizeZoomBound) {
			resizeZoomBound = true;
			window.addEventListener("resize", () => {
				if (document.body.classList.contains("diy-platform-ingame")) {
					setTimeout(() => applyTableZoom(), 180);
				}
			});
		}
	} catch {}
}

export function saveSettings(settings: PlatformSettings): void {
	try {
		localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
	} catch {}
	applySettingsToEngine(settings);
}

export function applySettingsToEngine(settings: PlatformSettings): void {
	try {
		const volLevel = Math.round((Math.max(0, Math.min(100, settings.volume)) / 100) * 8);
		if (typeof game?.saveConfig === "function") {
			game.saveConfig("volumn_audio", volLevel);
			game.saveConfig("volumn_background", Math.max(0, volLevel - 2));
			game.saveConfig("game_speed", settings.gameSpeed);
			game.saveConfig("extension_ai_companion_enable_llm", settings.aiAgentEnabled);
			game.saveConfig("extension_ai_companion_server_url", settings.aiAgentUrl);
		}
		if (lib?.config) {
			lib.config.volumn_audio = volLevel;
			lib.config.volumn_background = Math.max(0, volLevel - 2);
			lib.config.game_speed = settings.gameSpeed;
			lib.config.extension_ai_companion_enable_llm = settings.aiAgentEnabled;
			lib.config.extension_ai_companion_server_url = settings.aiAgentUrl;
		}
		document.documentElement.dataset.diyTableBg = settings.tableBg;
		applyTableZoom(settings.tableZoom);
	} catch {}
}

/**
 * 锁定纯净 DIY 将池（不物理删除任何官方源码，仅禁用官方内置武将包并过滤非 DIY 将）
 */
export function enforcePureDiyPool(): void {
	try {
		if (lib?.config) {
			lib.config.characters = [];
			if (typeof game?.saveConfig === "function") {
				game.saveConfig("characters", []);
			}
		}
		const diySet = new Set(getAllDiyIds());
		if (diySet.size === 0) {
			return;
		}
		// 过滤 lib.characterPack 中非 DIY 武将包，防止原版武将混入随机/选将池
		if (lib?.characterPack) {
			for (const packName of Object.keys(lib.characterPack)) {
				if (packName === "reconstruct_sgs" || packName.startsWith("diy_")) {
					continue;
				}
				const packObj = lib.characterPack[packName];
				if (packObj && typeof packObj === "object") {
					for (const cid of Object.keys(packObj)) {
						if (!diySet.has(cid) && lib.character?.[cid]) {
							lib.character[cid].isUnseen = true;
						}
					}
				}
			}
		}
		if (lib?.filter?.characterDisabled && !(lib.filter as any)._diyPurePoolWrapped) {
			const origDisabled = lib.filter.characterDisabled.bind(lib.filter);
			lib.filter.characterDisabled = function (id: string, ...rest: any[]) {
				if (id && !id.startsWith("diy_") && !diySet.has(id)) {
					return true;
				}
				return origDisabled(id, ...rest);
			};
			(lib.filter as any)._diyPurePoolWrapped = true;
		}
	} catch {}
}

/**
 * 智能从候选池中挑 1 名最契合伙伴的 DIY 武将（用于 2v2 AI 队友自动择优 / 斗地主农民配对）
 */
export function pickBestPartner(candidates: string[], partnerId: string): string {
	if (!candidates.length) {
		return getAllDiyIds()[0] || "diy_sftx_liubei";
	}
	let best = candidates[0];
	let bestScore = -Infinity;
	for (const id of candidates) {
		const sc = scorePairSynergy(id, partnerId) + Math.random() * 2;
		if (sc > bestScore) {
			bestScore = sc;
			best = id;
		}
	}
	return best;
}

/**
 * 智能从剩余池中为 2 人阵营选出一对最佳 DIY 组合
 */
export function pickBestPair(pool: string[]): [string, string] {
	if (pool.length <= 2) {
		return [pool[0] || "diy_sftx_caocao", pool[1] || "diy_sftx_sunquan"];
	}
	const sample = pool.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(12, pool.length));
	let bestPair: [string, string] = [sample[0], sample[1]];
	let bestScore = -Infinity;
	for (let i = 0; i < sample.length; i++) {
		for (let j = i + 1; j < sample.length; j++) {
			const sc = scorePairSynergy(sample[i], sample[j]) + Math.random() * 2.5;
			if (sc > bestScore) {
				bestScore = sc;
				bestPair = [sample[i], sample[j]];
			}
		}
	}
	return bestPair;
}

/**
 * 斗地主地主位按 dizhuWeight 加权随机选将
 */
export function pickWeightedDizhu(pool: string[]): string {
	const weighted = pool
		.map(id => ({ id, w: Math.max(0, DIY_GENERAL_ROLES[id]?.dizhuWeight ?? 0.5) }))
		.filter(x => x.w > 0);
	const list = weighted.length ? weighted : pool.map(id => ({ id, w: 1 }));
	const total = list.reduce((acc, x) => acc + x.w, 0);
	let r = Math.random() * total;
	for (const item of list) {
		r -= item.w;
		if (r <= 0) {
			return item.id;
		}
	}
	return list[list.length - 1].id;
}

/**
 * 身份场 AI 主公加权抽将（优先刘备/曹操/孙权 + 高存活核）
 */
export function pickWeightedLord(pool: string[]): string {
	const lordBoost: Record<string, number> = {
		diy_sftx_liubei: 8,
		diy_sftx_caocao: 8,
		diy_sftx_sunquan: 8,
		diy_dwhs_mou_lukang: 3.5,
		diy_cwwz_zhonghui: 3.2,
		diy_jhbf_feiyi: 3.0,
		diy_jbhc_sunjian: 3.0,
		diy_whxh_zhaoyun: 2.5,
		diy_jhbf_mouweiyan: 2.5,
	};
	const list = pool.map(id => ({ id, w: lordBoost[id] ?? 1 }));
	const total = list.reduce((acc, x) => acc + x.w, 0);
	let r = Math.random() * total;
	for (const item of list) {
		r -= item.w;
		if (r <= 0) {
			return item.id;
		}
	}
	return list[0]?.id || "diy_sftx_liubei";
}

/**
 * 预留 AI 陪玩 Agent 对话回调钩子（未连接外部 Agent 服务时自动降级为本地国风人设回复，0 报错）
 */
export async function notifyAiCompanionChat(
	playerMessage: string,
	agentPlayers: Player[]
): Promise<{ speaker: Player; text: string } | null> {
	if (!agentPlayers.length) {
		return null;
	}
	const speaker = agentPlayers[Math.floor(Math.random() * agentPlayers.length)];
	const settings = loadSettings();
	if (settings.aiAgentEnabled && settings.aiAgentUrl) {
		try {
			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 2500);
			const res = await fetch(`${settings.aiAgentUrl.replace(/\/+$/, "")}/chat`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				signal: controller.signal,
				body: JSON.stringify({
					message: playerMessage,
					generalId: speaker.name,
					generalName: get.translation(speaker.name),
					hp: speaker.hp,
					maxHp: speaker.maxHp,
					round: game.roundNumber || 1,
				}),
			});
			clearTimeout(timer);
			if (res.ok) {
				const data = (await res.json()) as { reply?: string; bubble_text?: string };
				const text = (data.reply || data.bubble_text || "").trim();
				if (text) {
					return { speaker, text };
				}
			}
		} catch {
			// 未启动外部服务时无缝降级
		}
	}

	const gName = get.translation(speaker.name) || "谋士";
	const fallbacks = [
		`收到，${gName}自有定计，看我下一手！`,
		`莫急，局势尚在掌握之中。`,
		`好主意，且看我配合集火！`,
		`此战方酣，胜负犹未可知！`,
	];
	const reply = playerMessage.includes("杀") || playerMessage.includes("打")
		? `明白，${gName}这就寻找破绽集火！`
		: playerMessage.includes("救") || playerMessage.includes("桃")
			? `稳住血线，手牌留有后手！`
			: fallbacks[Math.floor(Math.random() * fallbacks.length)];
	return { speaker, text: reply };
}

export function getStatusSafely(): any {
	return _status;
}
