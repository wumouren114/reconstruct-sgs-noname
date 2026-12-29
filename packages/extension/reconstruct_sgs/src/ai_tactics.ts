import { lib, game, get } from "noname";
import { AI_TRAINED_THREATEN } from "./ai_trained_weights.ts";
import { AI_DIZHU_WEIGHTS } from "./ai_dizhu_weights.ts";

export type GeneralRole = "burst" | "bruiser" | "control" | "combo" | "support";

export interface GeneralRoleProfile {
	role: GeneralRole;
	dizhuWeight: number;
	tags: string[];
}

/**
 * 全 35 名 DIY 武将 5 维精准定位体系 + 连续地主权重 dizhuWeight
 */
export const DIY_GENERAL_ROLES: Record<string, GeneralRoleProfile> = {
	// burst（爆发输出，11 人）
	diy_jbhc_mou_xusheng: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jbhc_mou_xusheng ?? 1.2, tags: ["wu"] },
	diy_whxh_zhangfei: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_whxh_zhangfei ?? 1.2, tags: ["shu"] },
	diy_whxh_machao: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_whxh_machao ?? 1.2, tags: ["shu"] },
	diy_whxh_huangzhong: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_whxh_huangzhong ?? 0.8, tags: ["shu"] },
	diy_jbhc_taishici: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jbhc_taishici ?? 0.8, tags: ["wu"] },
	diy_cbfj_mou_huanggai: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cbfj_mou_huanggai ?? 1.2, tags: ["wu"] },
	diy_cbfj_zhouyu: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cbfj_zhouyu ?? 1.2, tags: ["fragile", "wu"] },
	diy_wwqm_liru: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wwqm_liru ?? 1.2, tags: ["link", "fragile"] },
	diy_swyl_shen_xuyou: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_swyl_shen_xuyou ?? 1.2, tags: ["draw"] },
	diy_xjyh_zhanghua: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xjyh_zhanghua ?? 1.2, tags: ["draw"] },
	diy_dwhs_zhugeke: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_dwhs_zhugeke ?? 0.8, tags: ["fragile", "wu"] },
	diy_wzlj_zhangliao: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wzlj_zhangliao ?? 1.2, tags: ["wei"] },
	diy_xmfw_huangyueying: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xmfw_huangyueying ?? 1.2, tags: ["draw", "fragile"] },
	diy_xjyh_simazhao: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xjyh_simazhao ?? 1.2, tags: ["draw", "jin"] },
	diy_jbhc_sunshangxiang: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jbhc_sunshangxiang ?? 1.1, tags: ["draw", "wu"] },
	diy_wzlj_yuejin: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wzlj_yuejin ?? 1.2, tags: ["draw", "wei"] },
	diy_nmrq_zhurong: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_nmrq_zhurong ?? 1.1, tags: ["nanman", "shu"] },

	// bruiser（前排战士，5 人）
	diy_whxh_zhaoyun: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_whxh_zhaoyun ?? 0.8, tags: ["sustain", "shu"] },
	diy_jhbf_jiangwei: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jhbf_jiangwei ?? 0.8, tags: ["sustain", "shu"] },
	diy_jbhc_sunjian: { role: "bruiser", dizhuWeight: 0, tags: ["protect", "tank", "wu"] },
	diy_dwhs_mou_lukang: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_dwhs_mou_lukang ?? 1.2, tags: ["sustain", "wu"] },
	diy_cwwz_zhonghui: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cwwz_zhonghui ?? 1.2, tags: ["sustain", "wei"] },
	diy_jhbf_mouweiyan: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jhbf_mouweiyan ?? 1.1, tags: ["sustain", "shu"] },
	diy_whxh_guanyu: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_whxh_guanyu ?? 1.2, tags: ["protect", "shu"] },
	diy_wzlj_yujin: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wzlj_yujin ?? 1.0, tags: ["protect", "tank", "wei"] },
	diy_wzlj_xuhuang: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wzlj_xuhuang ?? 1.1, tags: ["sustain", "wei"] },
	diy_nmrq_wutugu: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_nmrq_wutugu ?? 1.0, tags: ["tank", "nanman"] },
	diy_nmrq_menghuo: { role: "bruiser", dizhuWeight: AI_DIZHU_WEIGHTS.diy_nmrq_menghuo ?? 1.2, tags: ["sustain", "nanman", "shu"] },

	// control（谋略运营，14 人）
	diy_cwwz_xunxu: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cwwz_xunxu ?? 1.2, tags: ["draw", "wei"] },
	diy_sftx_caocao: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_sftx_caocao ?? 1.2, tags: ["sustain", "wei"] },
	diy_jhbf_feiyi: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jhbf_feiyi ?? 1.2, tags: ["draw", "shu"] },
	diy_xmfw_majun: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xmfw_majun ?? 1.2, tags: ["draw", "wei"] },
	diy_cbfj_pangtong: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cbfj_pangtong ?? 1.2, tags: ["draw", "shu"] },
	diy_jhbf_mou_zhugeliang: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jhbf_mou_zhugeliang ?? 1.2, tags: ["shu"] },
	diy_sftx_sunquan: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_sftx_sunquan ?? 0.8, tags: ["draw", "wu"] },
	diy_cwwz_zhongyao: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cwwz_zhongyao ?? 0.8, tags: ["draw", "wei"] },
	diy_xmfw_zhangling: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xmfw_zhangling ?? 0.8, tags: [] },
	diy_jhbf_masu: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_jhbf_masu ?? 0.8, tags: ["draw", "shu"] },
	diy_cwwz_wanglang: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cwwz_wanglang ?? 0.8, tags: ["wei"] },
	diy_dwhs_luxun: { role: "control", dizhuWeight: 0, tags: ["link", "draw", "wu"] },
	diy_wzlj_zhanghe: { role: "control", dizhuWeight: 0, tags: ["wei"] },
	diy_xmfw_zuoci: { role: "control", dizhuWeight: 0, tags: ["fragile"] },
	diy_wwqm_jiaxu: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wwqm_jiaxu ?? 0.9, tags: ["control"] },
	diy_xjyh_yanghu: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xjyh_yanghu ?? 1.0, tags: ["draw", "jin"] },
	diy_xjyh_wangyuanji: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xjyh_wangyuanji ?? 0.9, tags: ["draw", "protect", "jin"] },
	diy_cwwz_zhenji: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cwwz_zhenji ?? 1.2, tags: ["draw", "wei"] },
	diy_cbfj_lusu: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_cbfj_lusu ?? 0.9, tags: ["draw", "protect", "wu"] },
	diy_swyl_shenmaliang: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_swyl_shenmaliang ?? 1.2, tags: ["draw", "shen"] },
	diy_xjyh_simayi: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_xjyh_simayi ?? 1.2, tags: ["draw", "jin"] },
	diy_nmrq_huaman: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_nmrq_huaman ?? 0.9, tags: ["draw", "protect", "nanman", "shu"] },
	diy_swyl_modiaochan: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_swyl_modiaochan ?? 1.1, tags: ["control", "fragile", "mo"] },
	diy_qgjs_daqiao: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_qgjs_daqiao ?? 1.0, tags: ["draw", "control", "wu"] },
	diy_qgjs_xiaoqiao: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_qgjs_xiaoqiao ?? 1.0, tags: ["draw", "wu"] },
	diy_qgjs_caiwenji: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_qgjs_caiwenji ?? 0.9, tags: ["draw", "sustain"] },
	diy_qxgj_yuanshao: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_qxgj_yuanshao ?? 1.2, tags: ["draw", "qun"] },
	diy_qxgj_liuyan: { role: "burst", dizhuWeight: AI_DIZHU_WEIGHTS.diy_qxgj_liuyan ?? 1.2, tags: ["draw", "qun"] },
	diy_wwqm_fazheng: { role: "control", dizhuWeight: AI_DIZHU_WEIGHTS.diy_wwqm_fazheng ?? 1.1, tags: ["draw", "protect", "shu"] },

	// combo（强联动核，2 人）
	diy_swyl_shen_zhangjiao: { role: "combo", dizhuWeight: 0, tags: ["combo"] },
	diy_cwwz_dongzhao: { role: "combo", dizhuWeight: 0, tags: ["combo", "wei"] },

	// support（纯保核辅，3 人）
	diy_cwwz_xunyu: { role: "support", dizhuWeight: 0, tags: ["protect", "draw", "wei"] },
	diy_sftx_liubei: { role: "support", dizhuWeight: 0, tags: ["protect", "draw", "shu"] },
	diy_xjyh_limi: { role: "support", dizhuWeight: 0, tags: ["protect", "tank"] },
};

/**
 * 评估 2 人组合的配阵协同分（纯计算）：
 * - 硬禁：support + support、support + combo
 * - 神张角优先配 bruiser 或高存活 burst/control，避开 2 血左慈
 * - 陆逊 + 李儒共享全局「连」牌池高加权
 * - protect（孙坚/荀彧/刘备/李密）配输出核加权
 */
export function scorePairSynergy(idA: string, idB: string): number {
	const a = DIY_GENERAL_ROLES[idA];
	const b = DIY_GENERAL_ROLES[idB];
	if (!a || !b) {
		return 0;
	}
	if (a.role === "support" && b.role === "support") {
		return -100;
	}
	if ((a.role === "support" && b.role === "combo") || (b.role === "support" && a.role === "combo")) {
		return -100;
	}
	let score = 0;
	// 神张角避开 2 血左慈，优先配 bruiser 或高存活 burst/control
	if (idA === "diy_swyl_shen_zhangjiao" || idB === "diy_swyl_shen_zhangjiao") {
		const partnerId = idA === "diy_swyl_shen_zhangjiao" ? idB : idA;
		const partner = DIY_GENERAL_ROLES[partnerId];
		if (partnerId === "diy_xmfw_zuoci") {
			return -80;
		}
		if (partner?.role === "bruiser") {
			score += 10;
		} else if ((partner?.role === "burst" || partner?.role === "control") && !partner.tags.includes("fragile")) {
			score += 6;
		}
	}
	// 陆逊 + 李儒共享全局「连」牌池联动
	if (a.tags.includes("link") && b.tags.includes("link")) {
		score += 12;
	}
	// 羊陆之交（羊祜 + 谋陆抗）同队配阵加权
	if (
		(idA === "diy_xjyh_yanghu" && idB === "diy_dwhs_mou_lukang") ||
		(idB === "diy_xjyh_yanghu" && idA === "diy_dwhs_mou_lukang")
	) {
		score += 10;
	}
	// 保核（孙坚/荀彧/刘备/李密/王元姬）搭配输出核
	if (
		(a.tags.includes("protect") && (b.role === "burst" || b.role === "control")) ||
		(b.tags.includes("protect") && (a.role === "burst" || a.role === "control"))
	) {
		score += 8;
	}
	// 王元姬/司马昭与晋势力及补牌手牌联动核心额外配合加权
	if (
		(idA === "diy_xjyh_wangyuanji" && (b.tags.includes("jin") || b.tags.includes("draw"))) ||
		(idB === "diy_xjyh_wangyuanji" && (a.tags.includes("jin") || a.tags.includes("draw")))
	) {
		score += 6;
	}
	if (
		(idA === "diy_xjyh_simazhao" && (b.tags.includes("jin") || idB === "diy_cwwz_xunxu")) ||
		(idB === "diy_xjyh_simazhao" && (a.tags.includes("jin") || idA === "diy_cwwz_xunxu"))
	) {
		score += 7;
	}
	// 晋·司马懿与《西晋英华》晋势力武将（司马昭/王元姬/羊祜/张华/李密）控顶控底高协同
	if (
		(idA === "diy_xjyh_simayi" && (b.tags.includes("jin") || idB === "diy_xjyh_limi" || idB === "diy_xjyh_zhanghua")) ||
		(idB === "diy_xjyh_simayi" && (a.tags.includes("jin") || idA === "diy_xjyh_limi" || idA === "diy_xjyh_zhanghua"))
	) {
		score += 8;
	}
	// 孙尚香搭配补血/装备/给牌队友（刘备/于禁/王元姬/荀彧）额外加权
	if (
		(idA === "diy_jbhc_sunshangxiang" && (b.tags.includes("protect") || idB === "diy_wzlj_yujin")) ||
		(idB === "diy_jbhc_sunshangxiang" && (a.tags.includes("protect") || idA === "diy_wzlj_yujin"))
	) {
		score += 6;
	}
	// 南蛮入侵体系联动：孟获+祝融、花鬘+祝融/孟获/输出核高协同
	if (a.tags.includes("nanman") && b.tags.includes("nanman")) {
		score += 10;
	}
	if (
		(idA === "diy_nmrq_huaman" && b.role === "burst") ||
		(idB === "diy_nmrq_huaman" && a.role === "burst")
	) {
		score += 7;
	}
	return score;
}

let installed = false;

/**
 * 零 Token 纯计算全局战术 AI 增强：
 * 1. 动态融合自博弈训练权重 + 残血集火系数 + DIY 武将实时滚雪球状态
 * 2. 将高权重（dizhuWeight >= 1.0）角色注入斗地主推荐地主池
 * 3. 统一优化过牌/控场锦囊与【杀】的出牌顺序
 */
export function installZeroTokenTactics(): void {
	if (installed) {
		return;
	}
	installed = true;

	// 将高权重地主（dizhuWeight >= 1.0）注入斗地主推荐地主池
	try {
		if (Array.isArray((game as any).recommendDizhu)) {
			for (const [id, profile] of Object.entries(DIY_GENERAL_ROLES)) {
				if (profile.dizhuWeight >= 1.0 && !(game as any).recommendDizhu.includes(id)) {
					(game as any).recommendDizhu.push(id);
				}
			}
		}
	} catch {}

	const origThreaten = get.threaten.bind(get);
	get.threaten = function (target: Player): number {
		let base = origThreaten(target);
		if (!target || typeof target !== "object") {
			return base;
		}
		try {
			const trained = AI_TRAINED_THREATEN[target.name];
			if (typeof trained === "number") {
				base = Math.max(base, trained);
			}
			// 1. 残血集火（Lethal Focus-Fire）：优先收割 1~2 血低手牌目标，避免伤害分散
			const hp = target.hp ?? 0;
			const hCount = target.countCards?.("h") ?? 0;
			if (hp <= 1 && hCount <= 1) {
				base *= 1.45;
			} else if (hp <= 2 && hCount === 0) {
				base *= 1.25;
			}

			// 2. DIY 武将实时局面感知（纯计算，零 Token）
			if (target.name === "diy_whxh_machao" && (target.storage?.diy_feijiang_dist ?? 0) <= -1) {
				base += 0.4;
			}
			if (target.name === "diy_xjyh_limi" && !target.hasSkill?.("diy_yunshou") && (target.getExpansions?.("diy_chi")?.length ?? 0) >= 4) {
				base += 0.45;
			}
			if (target.name === "diy_cbfj_mou_huanggai" && (target.storage?.diy_cbfj_zhaxiang ?? 2) >= 3) {
				base += 0.35;
			}
			if (target.name === "diy_xmfw_huangyueying") {
				// 黄月英为高成长锦囊核，机巧叠到 3~5 后滚雪球极强，优先压低血线
				const jq = target.getExpansions?.("diy_jiqiao")?.length ?? 0;
				base += 0.35 + Math.min(5, jq) * 0.14;
			}
			if (
				target.name === "diy_whxh_zhangfei" &&
				!target.storage?.diy_chennu_used &&
				hp === 1 &&
				(target.getExpansions?.("diy_nu")?.length ?? 0) >= 3
			) {
				// 张飞1血且存了>=3张怒，贸然打进濒死会触发其满血+额外回合反杀，略微降低无脑补刀冲动
				base *= 0.78;
			}
		} catch {}
		return base;
	};

	// 全局出牌顺序优化（charlotte 隐藏被动）：优先打过牌/拆顺锦囊再出【杀】，提升连招上限
	lib.skill._diy_zero_token_ai_order = {
		charlotte: true,
		mod: {
			aiOrder(player, card, num) {
				if (typeof num !== "number") {
					return num;
				}
				const name = card?.name;
				if (name === "wuzhong" || name === "shunshou" || name === "guohe") {
					return num + 1.2;
				}
				if (name === "sha" && player.hasCards("h", c => c.name === "wuzhong" || c.name === "shunshou")) {
					return num - 0.8;
				}
				return num;
			},
		},
	};
}
