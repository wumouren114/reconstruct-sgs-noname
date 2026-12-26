import { lib, game, ui, get } from "noname";
import defaultWeightsJson from "./ai_weights.json";
import { DIY_GENERAL_ROLES } from "./ai_tactics.ts";

export interface RoleThreatWeights {
	burst: number;
	bruiser: number;
	control: number;
	combo: number;
	support: number;
}

export interface AiWeightsConfig {
	focusTargetBonus: number;
	lethalBurstBonus: number;
	noShanAggression: number;
	noWuxieAggression: number;
	lowHpFinishWeight: number;
	antiCounterPenalty: number;
	dismantleBeforeAttackWeight: number;
	saveDefensiveWeight: number;
	aoeNoWuxieBonus: number;
	equipArmorFocusPenalty: number;
	handEmptyBonus: number;
	partnerSyncWeight: number;
	lethalThresholdMargin: number;
	jiuLethalOrderBonus: number;
	discardDefenseBoost: number;
	discardOffensePenalty: number;
	roleThreat: RoleThreatWeights;
}

export const DEFAULT_AI_WEIGHTS: AiWeightsConfig = defaultWeightsJson as AiWeightsConfig;

export interface PlayerBelief {
	noShanScore: number;
	noWuxieScore: number;
}

interface ActorPhaseSnapshot {
	epoch: number;
	focus: Player | null;
	lethalTargets: Set<Player>;
	facingBurst: boolean;
	sunjianProtected: Player | null;
	squishyEnemyCount: number;
	hasDismantleInHand: boolean;
}

const KEY_TRICKS = new Set(["shunshou", "guohe", "lebu", "bingliang", "nanman", "wanjian", "juedou", "huogong"]);
const ARMOR_NAMES = new Set(["bagua", "renwang", "tengjia", "baiyin"]);
const HEDGEHOG_MAIXIE = new Set(["diy_sftx_caocao", "diy_cwwz_xunyu", "diy_cwwz_zhonghui"]);

const beliefMap = new WeakMap<Player, PlayerBelief>();
const snapshotCache = new WeakMap<Player, ActorPhaseSnapshot>();
const teamFocusMap = new Map<string, { epoch: number; target: Player | null }>();
let phaseEpoch = 1;
let discardCacheEpoch = -1;
let discardShanCount = 0;
let brainInstalled = false;
let inBrainHook = false;

/**
 * 读取指定角色（支持镜像训练按阵营/座位注入 _customAiWeights）的参数值
 */
export function getAiWeight(player: any, key: string): number {
	const custom = player?._customAiWeights;
	if (key.includes(".")) {
		const [p1, p2] = key.split(".");
		const cv = custom?.[p1]?.[p2];
		if (typeof cv === "number" && Number.isFinite(cv)) {
			return cv;
		}
		const dv = (DEFAULT_AI_WEIGHTS as any)?.[p1]?.[p2];
		return typeof dv === "number" ? dv : 1;
	}
	const cv = custom?.[key];
	if (typeof cv === "number" && Number.isFinite(cv)) {
		return cv;
	}
	const dv = (DEFAULT_AI_WEIGHTS as any)?.[key];
	return typeof dv === "number" ? dv : 1;
}

export function isBrainDisabledFor(player: any): boolean {
	return Boolean(player?._diyAiBrainDisabled || (globalThis as any).__diyAiBrainGlobalDisabled);
}

export function getPlayerBelief(player: Player): PlayerBelief {
	let b = beliefMap.get(player);
	if (!b) {
		b = { noShanScore: 0, noWuxieScore: 0 };
		beliefMap.set(player, b);
	}
	return b;
}

function getTeamKey(player: Player): string {
	if (typeof (player as any).side === "boolean") {
		return `side_${(player as any).side ? "1" : "0"}`;
	}
	const id = player.identity;
	if (id === "zhu" || id === "zhong") {
		return "id_zhuzhong";
	}
	if (id === "fan") {
		return "id_fan";
	}
	return `solo_${player.playerid || player.name}`;
}

function getDiscardShanCount(): number {
	if (discardCacheEpoch === phaseEpoch) {
		return discardShanCount;
	}
	let shan = 0;
	const nodes = ui.discardPile?.childNodes;
	if (nodes) {
		for (let i = 0; i < nodes.length; i++) {
			if ((nodes[i] as any)?.name === "shan") {
				shan++;
			}
		}
	}
	discardCacheEpoch = phaseEpoch;
	discardShanCount = shan;
	return shan;
}

function hasArmor(target: Player): boolean {
	const armor = target.getEquip?.(2);
	return Boolean(armor && ARMOR_NAMES.has(armor.name));
}

function isHedgehog(target: Player): boolean {
	return HEDGEHOG_MAIXIE.has(target.name) || target.name === "diy_whxh_guanyu" || target.name === "diy_jhbf_mouweiyan";
}

/**
 * 估算当前手牌对目标的潜在斩杀伤害（O(手牌数)，仅在每阶段快照构建时运行一次）
 */
export function estimateLethal(player: Player, target: Player): { isLethal: boolean; potentialDamage: number } {
	if (!player || !target || !target.isAlive()) {
		return { isLethal: false, potentialDamage: 0 };
	}
	const hs = player.getCards("h");
	if (!hs.length) {
		return { isLethal: false, potentialDamage: 0 };
	}

	const hasLiannu = Boolean(player.getEquip?.(1)?.name === "zhuge") || player.hasSkill?.("diy_paoxiao");
	const maxShaUse = hasLiannu ? 9 : Math.max(0, player.getCardUsable?.("sha") ?? 1);
	let shaCount = 0;
	let jiuCount = 0;
	let directTrickDmg = 0;
	let dismantleCount = 0;

	for (let i = 0; i < hs.length; i++) {
		const n = hs[i].name;
		if (n === "sha") {
			shaCount++;
		} else if (n === "jiu") {
			jiuCount++;
		} else if (n === "juedou" || n === "nanman" || n === "wanjian" || n === "huogong") {
			directTrickDmg++;
		} else if (n === "guohe" || n === "shunshou") {
			dismantleCount++;
		}
	}

	const usableShas = Math.min(shaCount, maxShaUse);
	const belief = getPlayerBelief(target);
	const targetHands = target.countCards("h");
	const shanExhaustBoost = getDiscardShanCount() >= 10 ? 0.35 : 0;

	const expectedShans =
		targetHands === 0
			? 0
			: Math.max(0, Math.min(targetHands, targetHands * 0.32 - belief.noShanScore * 0.45 - dismantleCount * 0.35 - shanExhaustBoost));
	const armorBlock = hasArmor(target) && dismantleCount === 0 ? 0.65 : 0;

	const shaDamage = Math.max(0, usableShas - expectedShans - armorBlock) + (usableShas > 0 && jiuCount > 0 ? 1 : 0);
	const potentialDamage = shaDamage + directTrickDmg * 0.85;
	const margin = getAiWeight(player, "lethalThresholdMargin");
	const isLethal = potentialDamage >= target.hp + margin && (target.hp <= 2 || potentialDamage >= target.hp + 0.5);
	return { isLethal, potentialDamage };
}

/**
 * O(1) 获取当前角色在本阶段的战术快照（含阵营同步集火目标、斩杀集合、防刺猬状态）
 */
function getActorSnapshot(player: Player): ActorPhaseSnapshot {
	const cached = snapshotCache.get(player);
	if (cached && cached.epoch === phaseEpoch && (!cached.focus || cached.focus.isAlive())) {
		return cached;
	}

	const enemies: Player[] = [];
	let facingBurst = false;
	let sunjianProtected: Player | null = null;
	let squishyEnemyCount = 0;

	const allPlayers = game.players || [];
	for (let i = 0; i < allPlayers.length; i++) {
		const p = allPlayers[i];
		if (!p || p === player || !p.isAlive()) {
			continue;
		}
		if (p.name === "diy_jbhc_sunjian" && p.hp >= 2 && p.countCards("h") < p.maxHp && !p.hasSkill?.("diy_zhenhun_redirected")) {
			const prot = p.storage?.diy_zhenhun_target;
			if (prot && prot.isAlive()) {
				sunjianProtected = prot;
			}
		}
		if (get.attitude(player, p) < 0) {
			enemies.push(p);
			if (DIY_GENERAL_ROLES[p.name]?.role === "burst") {
				facingBurst = true;
			}
			if (!isHedgehog(p)) {
				squishyEnemyCount++;
			}
		}
	}

	const lethalTargets = new Set<Player>();
	const key = getTeamKey(player);
	const prevTeam = teamFocusMap.get(key);
	const prevTarget = prevTeam?.target;

	const lowHpW = getAiWeight(player, "lowHpFinishWeight");
	const noShanW = getAiWeight(player, "noShanAggression");
	const handEmptyW = getAiWeight(player, "handEmptyBonus");
	const armorPen = getAiWeight(player, "equipArmorFocusPenalty");
	const syncW = getAiWeight(player, "partnerSyncWeight");
	const lethalW = getAiWeight(player, "lethalBurstBonus");
	const antiPen = getAiWeight(player, "antiCounterPenalty");

	let bestTarget: Player | null = null;
	let bestScore = -Infinity;

	for (let i = 0; i < enemies.length; i++) {
		const enemy = enemies[i];
		const { isLethal } = estimateLethal(player, enemy);
		if (isLethal) {
			lethalTargets.add(enemy);
		}
		const role = DIY_GENERAL_ROLES[enemy.name]?.role ?? "control";
		const roleMult = getAiWeight(player, `roleThreat.${role}`);
		const belief = getPlayerBelief(enemy);
		const hp = Math.max(1, enemy.hp);
		const hCount = enemy.countCards("h");

		let score = (4.5 - Math.min(4.5, hp)) * lowHpW + roleMult * 2.2;
		score += belief.noShanScore * noShanW;
		if (hCount === 0) {
			score += handEmptyW;
		} else if (hCount === 1) {
			score += handEmptyW * 0.5;
		}
		if (hasArmor(enemy)) {
			score += armorPen;
		}
		if (prevTarget && prevTarget === enemy) {
			score += syncW * 0.7;
		}
		if (isLethal) {
			score += lethalW * 1.4;
		} else if (isHedgehog(enemy) && hp >= 3 && squishyEnemyCount > 0) {
			score += antiPen * 0.55;
		}

		if (score > bestScore) {
			bestScore = score;
			bestTarget = enemy;
		}
	}

	teamFocusMap.set(key, { epoch: phaseEpoch, target: bestTarget });
	const hasDismantleInHand = player.hasCards?.("h", (c: Card) => c.name === "guohe" || c.name === "shunshou") ?? false;

	const snap: ActorPhaseSnapshot = {
		epoch: phaseEpoch,
		focus: bestTarget,
		lethalTargets,
		facingBurst,
		sunjianProtected,
		squishyEnemyCount,
		hasDismantleInHand,
	};
	snapshotCache.set(player, snap);
	return snap;
}

export function getTeamFocusTarget(player: Player): Player | null {
	if (!player || isBrainDisabledFor(player)) {
		return null;
	}
	return getActorSnapshot(player).focus;
}

/**
 * O(1) 40 将反制/卖血刺猬将避坑雷达（仅调整相对优先级，绝不让正常进攻牌变成负数卡死出牌）
 */
function getCounterRadarDelta(player: Player, target: Player, card: any, snap: ActorPhaseSnapshot, isLethal: boolean): number {
	if (isLethal) {
		return 0;
	}
	const cardName = card.name;
	if (cardName === "guohe" || cardName === "shunshou" || cardName === "lebu" || cardName === "bingliang") {
		return 0;
	}
	const basePenalty = getAiWeight(player, "antiCounterPenalty"); // 负数，例如 -1.8
	let penalty = 0;

	if (target.name === "diy_whxh_guanyu" && cardName === "sha" && target.hp >= 3 && target.countCards("h") >= 1 && !card.diy_directHit) {
		penalty += basePenalty * 0.5;
	}
	if (
		target.name === "diy_jhbf_mouweiyan" &&
		!target.hasSkill?.("diy_jhbf_juming_disabled") &&
		target.hp >= 3 &&
		(cardName === "sha" || cardName === "juedou" || cardName === "huogong")
	) {
		penalty += basePenalty * 0.45;
	}
	if (snap.sunjianProtected === target && get.tag(card, "damage") > 0) {
		penalty += basePenalty * 0.45;
	}
	if (target.name === "diy_wwqm_jiaxu") {
		const muCards: Card[] = target.getExpansions?.("diy_wwqm_weimu") ?? [];
		if (muCards.length) {
			const cSuit = get.suit(card, player);
			if (cSuit && muCards.some(mc => get.suit(mc) === cSuit)) {
				return -6; // 贾诩免疫该花色，绝不浪费
			}
			if (muCards.length >= 3 && cardName === "sha") {
				penalty += basePenalty * 0.35;
			}
		}
	}
	if (HEDGEHOG_MAIXIE.has(target.name) && get.tag(card, "damage") > 0 && target.hp >= 3 && snap.squishyEnemyCount > 0) {
		penalty += basePenalty * 0.35;
	}
	return penalty;
}

/**
 * 安装毫秒级本地通用人机战术大脑
 */
export function installAiBrain(): void {
	if (brainInstalled) {
		return;
	}
	brainInstalled = true;

	// 1. 全局轻量记牌器与阶段纪元更新（charlotte 静默被动，仅由 0 号角色更新一次）
	lib.skill._diy_ai_brain_tracker = {
		charlotte: true,
		silent: true,
		trigger: {
			global: ["phaseBegin", "phaseUseBegin", "phaseEnd", "damageAfter", "drawAfter", "useCardAfter"],
		},
		forced: true,
		popup: false,
		filter(event, player) {
			return player === game.players[0];
		},
		async content(event, trigger) {
			const evtName = trigger.name;
			if (evtName === "phase" || evtName === "phaseUse") {
				phaseEpoch++;
				return;
			}
			if (evtName === "damage" && trigger.player && trigger.card?.name === "sha") {
				const b = getPlayerBelief(trigger.player);
				b.noShanScore = Math.min(3.0, b.noShanScore + 1.15);
				phaseEpoch++;
				return;
			}
			if ((evtName === "draw" || evtName === "gain") && trigger.player) {
				const cnt = Math.max(1, trigger.cards?.length ?? trigger.num ?? 1);
				const b = getPlayerBelief(trigger.player);
				b.noShanScore = Math.max(0, b.noShanScore - 0.35 * cnt);
				b.noWuxieScore = Math.max(0, b.noWuxieScore - 0.22 * cnt);
				return;
			}
			if (evtName === "useCard" && trigger.card && KEY_TRICKS.has(trigger.card.name)) {
				const targets: Player[] = Array.isArray(trigger.targets) ? trigger.targets : [];
				for (let i = 0; i < targets.length; i++) {
					const t = targets[i];
					if (!t || !t.isAlive() || t === trigger.player) {
						continue;
					}
					if (!trigger.excluded?.includes?.(t)) {
						const b = getPlayerBelief(t);
						b.noWuxieScore = Math.min(3.0, b.noWuxieScore + 0.7);
					}
				}
				return;
			}
			if (evtName === "phaseEnd" && trigger.player) {
				const b = getPlayerBelief(trigger.player);
				b.noShanScore *= 0.72;
				b.noWuxieScore *= 0.78;
			}
		},
	};

	// 2. O(1) 出牌顺序与防守留牌优化
	lib.skill._diy_ai_brain_mod = {
		charlotte: true,
		mod: {
			aiOrder(player, card, num) {
				if (inBrainHook || typeof num !== "number" || !card || isBrainDisabledFor(player)) {
					return num;
				}
				inBrainHook = true;
				try {
					const snap = getActorSnapshot(player);
					const focus = snap.focus;
					if (!focus) {
						return num;
					}
					const name = card.name;
					const isLethal = snap.lethalTargets.has(focus);
					const dismantleW = getAiWeight(player, "dismantleBeforeAttackWeight");
					const lethalW = getAiWeight(player, "lethalBurstBonus");

					if (isLethal) {
						if (name === "guohe" || name === "shunshou") {
							return num + dismantleW * 1.1;
						}
						if (name === "jiu") {
							return num + getAiWeight(player, "jiuLethalOrderBonus");
						}
						if (name === "sha" && card.nature) {
							return num + lethalW * 0.45;
						}
						if (name === "juedou" || name === "huogong" || name === "nanman" || name === "wanjian") {
							return num + lethalW * 0.35;
						}
					} else {
						if (hasArmor(focus)) {
							if (name === "guohe" || name === "shunshou") {
								return num + dismantleW;
							}
							if (name === "sha" && snap.hasDismantleInHand) {
								return num - dismantleW * 0.7;
							}
						}
						const focusBelief = getPlayerBelief(focus);
						if (focusBelief.noWuxieScore >= 0.8 && KEY_TRICKS.has(name)) {
							return num + getAiWeight(player, "noWuxieAggression") * 0.55;
						}
					}
				} catch {
				} finally {
					inBrainHook = false;
				}
				return num;
			},
			aiValue(player, card, num) {
				if (inBrainHook || typeof num !== "number" || !card || isBrainDisabledFor(player)) {
					return num;
				}
				inBrainHook = true;
				try {
					const name = card.name;
					const isLowHp = player.hp <= 2;
					const snap = getActorSnapshot(player);
					if (isLowHp || snap.facingBurst) {
						const saveW = getAiWeight(player, "saveDefensiveWeight");
						const boost = getAiWeight(player, "discardDefenseBoost");
						if (name === "tao" || name === "jiu") {
							return num + saveW * boost * (isLowHp ? 0.9 : 0.35);
						}
						if (name === "shan" || name === "wuxie") {
							return num + saveW * boost * (isLowHp ? 0.7 : 0.25);
						}
						if (isLowHp && name === "sha" && player.countCards("h", "sha") >= 2) {
							return num + getAiWeight(player, "discardOffensePenalty");
						}
					}
				} catch {
				} finally {
					inBrainHook = false;
				}
				return num;
			},
		},
	};

	// 3. O(1) 轻量包装 get.effect：保留全部参数（含第 5 参数 linking 防铁索连环无限递归），仅修正进攻方自身视角
	const origEffect = get.effect.bind(get);
	get.effect = function (target: Player, card: any, player?: Player, viewer?: Player, linking?: any): number {
		const base = origEffect(target, card, player, viewer, linking);
		// 铁索连环传导子调用（linking 有值）直接返回原值，绝不干扰连环递归终止条件
		if (linking || inBrainHook || typeof base !== "number" || !target || !card) {
			return base;
		}
		const actor = player || viewer;
		const view = viewer || player;
		// 仅在进攻方/施法者自己评估收益时介入，绝不干扰防守方出【闪】/【无懈】的负收益判断
		if (!actor || view !== actor || isBrainDisabledFor(actor)) {
			return base;
		}
		const cardName = card.name;
		const isDmg = cardName === "sha" || get.tag(card, "damage") > 0;
		const isKeyTrick = KEY_TRICKS.has(cardName);
		if (!isDmg && !isKeyTrick && cardName !== "jiu") {
			return base;
		}

		inBrainHook = true;
		try {
			if (get.attitude(actor, target) >= 0) {
				return base;
			}
			const snap = getActorSnapshot(actor);
			const isLethal = snap.lethalTargets.has(target);
			const belief = getPlayerBelief(target);
			let delta = 0;

			if (snap.focus === target && base > 0) {
				delta += getAiWeight(actor, "focusTargetBonus") * 0.7;
			}
			if (isLethal && base > 0) {
				delta += getAiWeight(actor, "lethalBurstBonus") * (card.nature || cardName === "jiu" ? 1.1 : 0.85);
			}
			if (cardName === "sha" && belief.noShanScore > 0.2 && base > 0) {
				delta += belief.noShanScore * getAiWeight(actor, "noShanAggression") * 0.6;
			}
			if (isKeyTrick && belief.noWuxieScore > 0.2 && base > 0) {
				const isAoe = cardName === "nanman" || cardName === "wanjian";
				const mult = isAoe ? getAiWeight(actor, "aoeNoWuxieBonus") : 1;
				delta += belief.noWuxieScore * getAiWeight(actor, "noWuxieAggression") * 0.5 * mult;
			}

			const radarDelta = getCounterRadarDelta(actor, target, card, snap, isLethal);
			if (radarDelta <= -5) {
				return base + radarDelta; // 贾诩免疫花色直接拦截
			}
			const out = base + delta + radarDelta;
			// 若原收益为正，反制降权只用于引导优先转火脆皮，绝不把唯一合法攻击压成负数导致空过回合
			if (base > 0 && radarDelta < 0 && out < 0.25) {
				return snap.squishyEnemyCount > 0 ? 0.25 : Math.max(0.5, base * 0.55);
			}
			return out;
		} catch {
			return base;
		} finally {
			inBrainHook = false;
		}
	};

	// 暴露给 ai-arena / 镜像进化训练脚本动态注入权重与 A/B 开关
	(globalThis as any).__diyAiBrain = {
		DEFAULT_AI_WEIGHTS,
		getAiWeight,
		getTeamFocusTarget,
		estimateLethal,
		getPlayerBelief,
		setTeamWeights(sideOrPlayers: Player[], weights: Partial<AiWeightsConfig> | null, disabled = false) {
			for (const p of sideOrPlayers) {
				if (!p) {
					continue;
				}
				if (weights) {
					(p as any)._customAiWeights = weights;
				} else {
					delete (p as any)._customAiWeights;
				}
				(p as any)._diyAiBrainDisabled = disabled;
			}
			phaseEpoch++;
		},
	};
}
