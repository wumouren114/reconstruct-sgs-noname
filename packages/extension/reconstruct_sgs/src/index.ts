import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "./types.ts";
import { sftxPack } from "./packs/sftx.ts";
import { cbfjPack } from "./packs/cbfj.ts";
import { cwwzPack } from "./packs/cwwz.ts";
import { jbhcPack } from "./packs/jbhc.ts";
import { xmfwPack } from "./packs/xmfw.ts";
import { swylPack } from "./packs/swyl.ts";
import { jhbfPack } from "./packs/jhbf.ts";
import { dwhsPack } from "./packs/dwhs.ts";
import { whxhPack } from "./packs/whxh.ts";
import { wzljPack } from "./packs/wzlj.ts";
import { xjyhPack } from "./packs/xjyh.ts";
import { wwqmPack } from "./packs/wwqm.ts";
import { nmrqPack } from "./packs/nmrq.ts";
import { qgjsPack } from "./packs/qgjs.ts";
import { qxgjPack } from "./packs/qxgj.ts";
import { installZeroTokenTactics } from "./ai_tactics.ts";
import { installAiBrain } from "./ai_brain.ts";
import { initPlatformUIPrecontent, initPlatformUIContent } from "./platform_ui/index.ts";

export const type = "extension";

const packs: PackBundle[] = [sftxPack, cbfjPack, cwwzPack, jbhcPack, xmfwPack, jhbfPack, dwhsPack, whxhPack, wzljPack, xjyhPack, wwqmPack, swylPack, nmrqPack, qgjsPack, qxgjPack];

const character: Record<string, any> = {};
const characterTitle: Record<string, string> = {};
const characterSort: Record<string, string[]> = {};
const skill: Record<string, any> = {};
const card: Record<string, any> = {};
const characterTranslate: Record<string, string> = {};
const skillTranslate: Record<string, string> = {};
const cardTranslate: Record<string, string> = {};

for (const pack of packs) {
	characterSort[pack.sortKey] = Object.keys(pack.character);
	characterTranslate[pack.sortKey] = pack.sortName;
	Object.assign(character, pack.character);
	Object.assign(characterTitle, pack.characterTitle);
	Object.assign(skill, pack.skill);
	if (pack.card) {
		Object.assign(card, pack.card);
	}
	for (const [k, v] of Object.entries(pack.translate)) {
		if (k in pack.character) {
			characterTranslate[k] = v;
		} else if (pack.card && (k in pack.card || k.endsWith("_bg") || (k.endsWith("_info") && k.slice(0, -5) in pack.card))) {
			cardTranslate[k] = v;
		} else {
			skillTranslate[k] = v;
		}
	}
}

// 统一补齐全部牌面 gaintag 的简洁中文标记展示（防止出现英文原键名）
Object.assign(skillTranslate, {
	diy_sftx_ren: "仁",
	diy_wwqm_linked: "连",
	diy_jhbf_xingye: "兴业",
	diy_weiqi_card: "威骑",
	diy_nu_marked: "怒",
	diy_huashen_red: "阳化",
	diy_huashen_black: "阴化",
	diy_huashen_designated: "化身",
	diy_xmfw_wuwei_ignore: "无为",
	diy_zhenjin_nolimit: "震津",
	diy_wwqm_weimu_ignore: "幕",
	diy_jhbf_tanbing: "探兵",
	diy_wwqm_zhizhe: "智哲",
	diy_jiqiao: "机巧",
	diy_jianlian: "俭",
	diy_luoshen: "洛神",
	diy_wwqm_linked_exile: "连(移出)",
	diy_danlie_disabled: "单烈",
	diy_jhbf_mouduan_unequip: "谋断",
	diy_wulie_sha: "武烈",
	diy_wwqm_mengshi_buff: "猛士",
	diy_wwqm_qimou_buff: "奇谋",
	diy_wwqm_zhizhe_loop: "智哲",
	diy_zhenhun_redirected: "镇魂",
	diy_zhiyuan_thunder: "志远",
	diy_swyl_huo_card: "惑",
	diy_qgjs_beishuang: "霜",
	diy_qgjs_shufen_card: "书愤",
	diy_wwqm_en_card: "恩",
	mo: "魔",
	mo2: "魔",
});

export default function (): importExtensionConfig {
	return {
		name: "reconstruct_sgs",
		editable: false,
		connect: false,
		content: function (config, pack) {
			lib.characterSort.reconstruct_sgs = characterSort;
			Object.assign(lib.characterTitle, characterTitle);
			lib.group.add("mo");
			lib.groupnature.mo = "mo";
			lib.translate.mo = "魔";
			lib.translate.mo2 = "魔";
			installZeroTokenTactics();
			installAiBrain();
			initPlatformUIContent(packs);
		},
		precontent: function () {
			if (typeof game.addGroup === "function") {
				game.addGroup("mo", "魔", "魔", { color: "#8c1d18" });
			}
			lib.group.add("mo");
			lib.groupnature.mo = "mo";
			lib.translate.mo = "魔";
			lib.translate.mo2 = "魔";
			initPlatformUIPrecontent(packs);
		},
		config: {},
		help: {},
		package: {
			character: {
				character,
				characterSort: {
					reconstruct_sgs: characterSort,
				},
				characterTitle,
				translate: characterTranslate,
			},
			card: {
				card,
				translate: cardTranslate,
				list: [],
			},
			skill: {
				skill,
				translate: skillTranslate,
			},
			intro: "重构三国杀 — 支持多分栏与跨包同名武将的 DIY 扩展包（三分天下 / 赤壁焚江 / 曹魏望族 / 江表虎臣 / 玄门方外 / 季汉北伐 / 东吴后枢 / 五虎兴汉 / 五子良将 / 西晋英华 / 帷幄奇谋 / 神武英烈 / 南蛮入侵 / 倾国绝色 / 群雄割据）",
			author: "重构三国杀",
			diskURL: "",
			forumURL: "",
			version: "1.0",
		},
		files: { character: [], card: [], skill: [], audio: [] },
	};
}
