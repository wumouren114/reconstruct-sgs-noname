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

export const type = "extension";

const packs: PackBundle[] = [sftxPack, cbfjPack, cwwzPack, jbhcPack, xmfwPack, jhbfPack, dwhsPack, whxhPack, swylPack];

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

export default function (): importExtensionConfig {
	return {
		name: "reconstruct_sgs",
		editable: false,
		connect: false,
		content: function (config, pack) {
			lib.characterSort.reconstruct_sgs = characterSort;
			Object.assign(lib.characterTitle, characterTitle);
		},
		precontent: function () {},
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
			intro: "重构三国杀 — 支持多分栏与跨包同名武将的 DIY 扩展包（三分天下 / 赤壁焚江 / 曹魏望族 / 江表虎臣 / 玄门方外 / 季汉北伐 / 东吴后枢 / 五虎兴汉 / 神武英烈）",
			author: "重构三国杀",
			diskURL: "",
			forumURL: "",
			version: "1.0",
		},
		files: { character: [], card: [], skill: [], audio: [] },
	};
}
