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
	altPortraits: Array<{ label: string; url: string }>;
	skillDetails: Array<{ id: string; name: string; desc: string }>;
	extraMechanisms: Array<{ title: string; desc: string }>;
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
	mo: { label: "魔", color: "#f7d98b", border: "#d4a648", bg: "linear-gradient(145deg,#6e0f17,#220408)" },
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

const MULTI_PORTRAIT_MAP: Record<string, Array<{ label: string; url: string }>> = {
	diy_dwhs_mou_lukang: [
		{ label: "常态 · 谦守西陵", url: "extension/reconstruct_sgs/image/character/diy_dwhs_mou_lukang.webp" },
		{ label: "势举形态", url: "extension/reconstruct_sgs/image/character/diy_dwhs_mou_lukang_shiju.webp" },
	],
	diy_jbhc_taishici: [
		{ label: "双戟常态", url: "extension/reconstruct_sgs/image/character/diy_jbhc_taishici.webp" },
		{ label: "挽弓形态", url: "extension/reconstruct_sgs/image/character/diy_jbhc_taishici_bow.webp" },
	],
	diy_swyl_shen_xuyou: [
		{ label: "阳 · 破晓", url: "extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp" },
		{ label: "阴 · 黄昏", url: "extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yin.webp" },
	],
	diy_wzlj_zhangliao: [
		{ label: "步战常态", url: "extension/reconstruct_sgs/image/character/diy_wzlj_zhangliao.webp" },
		{ label: "逍遥策马", url: "extension/reconstruct_sgs/image/character/diy_wzlj_zhangliao_mounted.webp" },
	],
	diy_xjyh_limi: [
		{ label: "常态 · 陈情", url: "extension/reconstruct_sgs/image/character/diy_xjyh_limi.webp" },
		{ label: "觉醒 · 尽节", url: "extension/reconstruct_sgs/image/character/diy_xjyh_limi_awakened.webp" },
	],
};

const LINKED_CARD_MECHANISM = {
	title: "全局机制 · 「连」牌联动",
	desc: "场上所有带「连」标记的牌共享同一全局连接池：①任一连接牌进入弃牌堆时，场上所有角色区域及移出区内的其余连接牌一并进入弃牌堆并清除「连」标记；②一名角色获得他将的连接牌时，场上其余所有连接牌一并被该角色获得；③连接牌置入陆逊/张飞/贾诩等直接收回型武将牌前时，其余连接牌一并移入并保留「连」标记；置入钟会(权)/谋徐盛(疑城)/孙权(业)/黄忠(矢)/李密(敕)/马谡(兵)/黄月英(机巧)武将牌前时，其余连接牌一并移出游戏挂「连(移出)」（不计作其专属标记牌），待任一连接牌入弃牌堆或该武将阵亡时再一并进入弃牌堆并清标。",
};

const EXTRA_MECHANISM_MAP: Record<string, Array<{ title: string; desc: string }>> = {
	diy_wwqm_liru: [LINKED_CARD_MECHANISM],
	diy_dwhs_luxun: [LINKED_CARD_MECHANISM],
	diy_swyl_shenmaliang: [
		{
			title: "定制锦囊 · 【泼墨】（无花色无点数）",
			desc: "开局洗入牌堆 6 张，神马良持有时不计入手牌上限。任意角色出牌阶段可将其当本回合未以此法使用过的普通锦囊牌（不含南蛮/万箭/无懈）使用并记入【自书】；其他角色使用时实体【泼墨】归还给神马良。",
		},
		{
			title: "定制宝物 · 【神笔】（♣K）",
			desc: "神马良专属宝物牌，离开其装备区时立即销毁。摸牌阶段开始前可跳过摸牌改为获得 3 张【空白牌】；出牌阶段可将【空白牌】书写为本回合未以此法使用过的基本牌或普通锦囊牌使用。",
		},
		{
			title: "定制基本 · 【空白牌】（无花色无点数）",
			desc: "由【神笔】生成，供【神笔】在出牌阶段自由书写转化；一旦进入弃牌堆立即销毁移出游戏。",
		},
	],
	diy_swyl_shen_zhangjiao: [
		{
			title: "定制延时锦囊 · 【閃電】（♠9）",
			desc: "神张角幻化专属独立实体牌，神张角死亡前不可被弃置、获得、重铸、拆除或移出游戏。判定时持续翻牌直至翻出【闪】，随后触发【天罚】（至多获得 5 张判定牌或受到至少 1 点雷电伤害）并顺延传给下家。",
		},
	],
	diy_xmfw_huangyueying: [
		{
			title: "专属区域 · 「机巧」",
			desc: "合法时机将手牌锦囊置于武将牌上称为「机巧」并视为使用；出牌阶段可将装备牌当武将牌上已有的任意单目标锦囊牌使用（每回合每种牌名限一次）。",
		},
	],
	diy_xjyh_wangyuanji: [
		{
			title: "专属标记 · 「俭」",
			desc: "回合外获得的牌均贴上「俭」标记且不计入手牌上限；「俭」牌进入弃牌堆后，可交给一名其他角色并与其各重铸一张牌。",
		},
	],
	diy_wzlj_yuejin: [
		{
			title: "专属交互 · 【先登】阶段排序",
			desc: "回合开始时弹出可拖拽阶段排序面板，自由排列本回合判定、摸牌、出牌、弃牌四个阶段的执行顺序，按最终顺序依次结算。",
		},
	],
	diy_xjyh_yanghu: [
		{
			title: "专属判定 · 【德政】与【轻裘】循环",
			desc: "置入判定区的【德政】牌在判定时若与原牌同色，可无距离与次数限制视为使用原牌；异色则获得判定牌。配合【轻裘】区域达 3 调 1 与变 1 重铸其他两区形成循环。",
		},
	],
	diy_nmrq_wutugu: [
		{
			title: "专属标记 · 「燃」与锁定【藤甲】",
			desc: "锁定视为装备【藤甲】（免疫普通杀/南蛮/万箭，受火伤 +1）且废除防具栏；每受 1 点火伤叠 1 枚「燃」标记，摸牌阶段多摸等量张牌；【传火】每回合对同一目标限选项 1 一次，可先回传兀突骨一次防无限死循环。",
		},
	],
	diy_nmrq_huaman: [
		{
			title: "专属标记 · 「战缘」与【薮影】座次竞争",
			desc: "【战缘】标记的角色同时享受【蛮裔】免疫【南蛮入侵】保护；【薮影】弃牌收回南蛮时与祝融【蛮后】按距使用者座次由近及远结算，若被抢先拿走则不退弃牌。",
		},
	],
	diy_swyl_modiaochan: [
		{
			title: "专属标记 · 「惑」与手牌「惑」",
			desc: "【离间】交给其他角色的牌会附带「惑」标签，该角色获得「惑」标记（持续至魔貂蝉下回合开始自动清除，自然清除不触发失去体力）。带有「惑」标记的角色对魔貂蝉或另一名「惑」角色造成非离间决斗伤害后，魔貂蝉可令另一名「惑」角色视为对其使用【决斗】；「惑」角色出牌阶段开始时若仍持有「惑」牌，魔貂蝉可观看其手牌并强令其使用其中一张非「惑」牌；「惑」牌离开其区域时该角色失去 1 点体力；魔貂蝉成为其他角色伤害牌目标后，令一名「惑」角色将一张非「惑」牌交给魔貂蝉。",
		},
	],
	diy_qgjs_caiwenji: [
		{
			title: "觉醒修改 · 【悲霜（改）】",
			desc: "觉醒【书愤】触发后，【悲霜】改为仅限非装备牌指定你为目标时收入武将牌前（此时可正常装备装备牌），并移除其他角色计算与你距离 +1 的效果；同时觉醒获得的全部“霜”牌附带「书愤」标记，使用无次数限制。",
		},
	],
	diy_wwqm_fazheng: [
		{
			title: "专属标记 · 「恩」牌与「怨」标记",
			desc: "【报恩】可在出牌阶段将可指定自己的基本/锦囊手牌永久标为「恩」（直至离开手牌），使用时可额外指定一名其他角色为目标；【记怨】在受到每 1 点伤害后令伤害来源获得 1 枚「怨」并迫其交牌或失血，法正对有「怨」目标出【杀】时可移去 1 枚「怨」摸 1 牌且该【杀】不计次数。",
		},
	],
	diy_qxgj_yuanshao: [
		{
			title: "核心机制 · 【纵势】目标数重写",
			desc: "展示 X 张同花色手牌并选 1 张为模板，将其余所有该花色手牌合并转化视为使用该模板牌，目标数重写为至多 X 名（群体锦囊如【桃园结义】【五谷丰登】【南蛮入侵】【万箭齐发】亦可自由挑人，只选队友或只选敌方）。",
		},
	],
};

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
			// 衍生技能与专属机制统一聚合到 extraMechanisms 面板中展示
			const extraMechanisms: Array<{ title: string; desc: string }> = [];
			if (EXTRA_MECHANISM_MAP[id]) {
				extraMechanisms.push(...EXTRA_MECHANISM_MAP[id]);
			}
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
				extraMechanisms.push({
					title: `衍生技 · 【${pack.translate[did] || lib.translate?.[did] || did}】`,
					desc: pack.translate[`${did}_info`] || lib.translate?.[`${did}_info`] || "暂无技能描述",
				});
			}

			let portraitUrl = `extension/reconstruct_sgs/image/character/${id}.webp`;
			if (def.img && typeof def.img === "string") {
				portraitUrl = def.img.replace(/^ext:/, "extension/");
			}
			const altPortraits = MULTI_PORTRAIT_MAP[id] ? MULTI_PORTRAIT_MAP[id].slice() : [{ label: "默认原画", url: portraitUrl }];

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
				altPortraits,
				skillDetails,
				extraMechanisms,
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
