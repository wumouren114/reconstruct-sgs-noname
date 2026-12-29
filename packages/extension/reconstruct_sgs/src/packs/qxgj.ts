import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

const YUANSHAO_SYNERGY_PRIORITY: Record<string, number> = {
	wuzhong: 14,
	taoyuan: 13.5,
	wugu: 13,
	shunshou: 12.5,
	guohe: 12.2,
	juedou: 12,
	tiesuo: 11.5,
	tao: 11,
	nanman: 10.5,
	wanjian: 10.5,
};

function scoreCardForYuanshao(card: Card, giver: Player, yuanshao: Player): number {
	const att = get.attitude(giver, yuanshao);
	const syn = YUANSHAO_SYNERGY_PRIORITY[card.name] ?? 0;
	if (att > 0) {
		// 友方 AI：严禁默认交废牌，优先交出最适合袁绍【纵势】群发的高价值牌
		if (syn > 0) {
			return syn;
		}
		return Math.max(1, get.value(card, giver) * 0.5);
	}
	// 敌方 AI：优先交低价值牌（如多余闪、低效装备），严防资敌高价值锦囊
	if (syn > 0) {
		return -syn;
	}
	if (card.name === "shan" && giver.countCards("h", { name: "shan" }) >= 2) {
		return 7;
	}
	return 6 - get.value(card, giver);
}

const HELPFUL_TEMPLATE_CARDS = new Set(["taoyuan", "wugu", "wuzhong", "tao", "jiu"]);

function getZongshiValidTargets(player: Player, templateCard: Card): Player[] {
	const vCard = { name: templateCard.name, nature: templateCard.nature };
	const info = get.info(vCard);
	if (!info || info.enable === false || get.type(vCard) === "equip") {
		return [];
	}
	if (!lib.filter.cardEnabled(vCard, player, "forceEnable") || !lib.filter.cardUsable(vCard, player)) {
		return [];
	}
	const isGroupOrSelf = info.selectTarget === -1 || info.notarget;
	if (templateCard.name === "wuzhong" || templateCard.name === "wugu" || templateCard.name === "taoyuan") {
		return game.filterPlayer(t => {
			if (!t.isIn()) {
				return false;
			}
			if (templateCard.name === "taoyuan" && !t.isDamaged()) {
				return false;
			}
			return lib.filter.targetEnabled2(vCard, player, t);
		});
	}
	if (templateCard.name === "tao") {
		return game.filterPlayer(t => t.isIn() && t.isDamaged());
	}
	if (templateCard.name === "jiu") {
		return game.filterPlayer(t => t.isIn() && t === player);
	}
	return game.filterPlayer(
		t => t.isIn() && lib.filter.targetEnabled2(vCard, player, t) && (isGroupOrSelf || lib.filter.targetInRange(vCard, player, t))
	);
}

function getZongshiValidSuits(player: Player): string[] {
	const hs = player.getCards("h");
	const bySuit: Record<string, Card[]> = {};
	for (const c of hs) {
		const s = get.suit(c);
		if (!s || s === "none") {
			continue;
		}
		if (!bySuit[s]) {
			bySuit[s] = [];
		}
		bySuit[s].push(c);
	}
	const suits: string[] = [];
	for (const [s, list] of Object.entries(bySuit)) {
		if (list.length < 2) {
			continue;
		}
		if (list.some(c => getZongshiValidTargets(player, c).length > 0)) {
			suits.push(s);
		}
	}
	return suits;
}

async function executeZongshi(player: Player): Promise<boolean> {
	if (!player.isIn()) {
		return false;
	}
	const validSuits = getZongshiValidSuits(player);
	if (!validSuits.length) {
		return false;
	}
	const hs = player.getCards("h");
	const suitCounts: Record<string, number> = {};
	for (const c of hs) {
		const s = get.suit(c);
		if (s) {
			suitCounts[s] = (suitCounts[s] ?? 0) + 1;
		}
	}

	const showRes =
		(await player
			.chooseCard({
				prompt: "纵势：选择并展示任意张同花色手牌（至少留1张该花色手牌用于转化，展示数X为最大目标数）",
				position: "h",
				selectCard: [1, Infinity],
				complexCard: true,
				filterCard(card) {
					const s = get.suit(card);
					if (!validSuits.includes(s)) {
						return false;
					}
					const selected = ui.selected.cards;
					if (selected.length > 0) {
						if (get.suit(selected[0]) !== s) {
							return false;
						}
						// 必须至少留 1 张其余同花色手牌用于合并转化
						if (selected.length >= (suitCounts[s] ?? 0) - 1) {
							return false;
						}
					} else {
						// 首张必须保证该花色至少 2 张，且若只有 2 张则首张本身须可作模板
						if ((suitCounts[s] ?? 0) < 2) {
							return false;
						}
						if (suitCounts[s] === 2 && getZongshiValidTargets(player, card).length === 0) {
							return false;
						}
					}
					return true;
				},
				filterOk() {
					const selected = ui.selected.cards;
					if (!selected.length) {
						return false;
					}
					const s = get.suit(selected[0]);
					if (selected.length >= (suitCounts[s] ?? 0)) {
						return false;
					}
					return selected.some(c => getZongshiValidTargets(player, c).length > 0);
				},
				ai(card) {
					const s = get.suit(card);
					const selected = ui.selected.cards;
					const total = suitCounts[s] ?? 0;
					const syn = YUANSHAO_SYNERGY_PRIORITY[card.name] ?? 0;
					if (selected.length === 0) {
						if (getZongshiValidTargets(player, card).length === 0) {
							return 0;
						}
						return Math.max(1, (syn > 0 ? syn : get.value(card, player)) + (total >= 3 ? 2 : 0));
					}
					// 已有模板时，若展示数达到敌方/友方目标上限（通常 2~3）就停止展示，把多余同花色牌拿去转化
					const maxWant = Math.min(total - 1, Math.max(2, game.players.length - 1));
					if (selected.length >= maxWant) {
						return 0;
					}
					return get.value(card, player) + 1;
				},
			})
			.forResult()) ?? {};

	if (!showRes.bool || !showRes.cards?.length || !player.isIn()) {
		player.storage._diy_zongshi_cancel_key = `${game.phaseNumber}:${player
			.getCards("h")
			.map(c => c.cardid)
			.join(",")}`;
		return false;
	}
	delete player.storage._diy_zongshi_cancel_key;
	const shownCards: Card[] = showRes.cards.slice();
	const suit = get.suit(shownCards[0]);
	const x = shownCards.length;
	await player.showCards(shownCards, `${get.translation(player)}发动【纵势】展示了${shownCards.length}张牌`);

	const restSuitCards = player.getCards("h").filter(c => get.suit(c) === suit && !shownCards.includes(c));
	if (!restSuitCards.length || !player.isIn()) {
		return false;
	}

	const usableTemplates = shownCards.filter(c => getZongshiValidTargets(player, c).length > 0);
	if (!usableTemplates.length) {
		return false;
	}
	let templateCard = usableTemplates[0];
	if (usableTemplates.length > 1) {
		const tmplRes =
			(await player
				.chooseCardButton({
					prompt: `纵势：选择其中一张牌作为转化模板（最多指定${x}名目标）`,
					cards: usableTemplates,
					select: 1,
					forced: true,
					ai(button) {
						const c: Card = button.link;
						return (YUANSHAO_SYNERGY_PRIORITY[c.name] ?? 0) + get.value(c, player);
					},
				})
				.forResult()) ?? {};
		if (tmplRes.bool && tmplRes.links?.length) {
			templateCard = tmplRes.links[0];
		}
	}

	const validTargets = getZongshiValidTargets(player, templateCard);
	if (!validTargets.length) {
		return false;
	}
	const maxTargets = Math.min(x, validTargets.length);
	const isHelpful = HELPFUL_TEMPLATE_CARDS.has(templateCard.name);
	let chosenTargets: Player[] = [validTargets[0]];
	if (validTargets.length > 1 || maxTargets > 1) {
		const tRes =
			(await player
				.chooseTarget({
					prompt: `纵势：为转化的【${get.translation(templateCard.name)}】选择至多${maxTargets}名目标`,
					selectTarget: [1, maxTargets],
					forced: true,
					filterTarget(card, p, target) {
						return validTargets.includes(target);
					},
					ai(target) {
						const att = get.attitude(player, target);
						if (isHelpful) {
							return att > 0 ? att * (target.isDamaged() && (templateCard.name === "tao" || templateCard.name === "taoyuan") ? 2.5 : 1.5) : -10;
						}
						if (att < 0) {
							return -att * (target.hp <= 2 ? 2.2 : 1.4);
						}
						return -10;
					},
				})
				.forResult()) ?? {};
		if (tRes.bool && tRes.targets?.length) {
			chosenTargets = tRes.targets.slice();
		} else {
			// 保底筛选避免 AI 选错阵营
			const filtered = validTargets.filter(t => (isHelpful ? get.attitude(player, t) > 0 : get.attitude(player, t) < 0));
			chosenTargets = (filtered.length ? filtered : validTargets).slice(0, maxTargets);
		}
	}

	const vCard = { name: templateCard.name, nature: templateCard.nature };
	await player.useCard(vCard, restSuitCards, chosenTargets);
	if (player.isIn()) {
		await player.draw(1);
	}
	return true;
}

async function executeXiaoyan(player: Player): Promise<void> {
	if (!player.isIn()) {
		return;
	}
	const others = game.filterPlayer(p => p !== player && p.isIn());
	for (const t of others) {
		if (!t.isIn() || !player.isIn()) {
			continue;
		}
		await t.damage(1, player);
		if (!t.isIn() || !player.isIn() || t.countCards("he") === 0) {
			continue;
		}
		const giveRes =
			(await t
				.chooseCard({
					prompt: `硝焰：你可以交给${get.translation(player)}一张牌并回复1点体力`,
					position: "he",
					selectCard: 1,
					ai(card) {
						const att = get.attitude(t, player);
						const sc = scoreCardForYuanshao(card, t, player);
						if (att > 0) {
							// 友方有好牌或掉血时非常乐意交牌给袁绍回血+喂牌
							return sc + (t.isDamaged() ? 4 : 0);
						}
						// 敌方只在掉血且手里有不资敌的低价值牌时才交牌回血
						if (!t.isDamaged()) {
							return 0;
						}
						return sc;
					},
				})
				.forResult()) ?? {};
		if (giveRes.bool && giveRes.cards?.length && t.isIn() && player.isIn()) {
			await t.give(giveRes.cards, player, false);
			if (t.isIn() && t.isDamaged()) {
				await t.recover(1);
			}
		}
	}
}

function getLiuyanPriorTargetCount(player: Player): number {
	let total = 0;
	for (const evt of player.getHistory("useCard")) {
		if (Array.isArray(evt.targets)) {
			total += evt.targets.length;
		}
	}
	return total;
}

export const qxgjPack: PackBundle = {
	sortKey: "reconstruct_sgs_qxgj",
	sortName: "群雄割据",
	character: {
		diy_qxgj_yuanshao: {
			sex: "male",
			group: "qun",
			hp: 4,
			skills: ["diy_qxgj_xiaoyan", "diy_qxgj_zongshi", "diy_qxgj_aozhu"],
			isZhugong: true,
			img: "extension/reconstruct_sgs/image/character/diy_qxgj_yuanshao.webp",
		},
		diy_qxgj_liuyan: {
			sex: "male",
			group: "qun",
			hp: 3,
			skills: ["diy_qxgj_tushe", "diy_qxgj_limu", "diy_qxgj_juyi"],
			isZhugong: true,
			img: "extension/reconstruct_sgs/image/character/diy_qxgj_liuyan.webp",
		},
	},
	characterTitle: {
		diy_qxgj_yuanshao: "四世三公",
		diy_qxgj_liuyan: "裂土封疆",
	},
	skill: {
		// ================= 袁绍 =================
		diy_qxgj_xiaoyan: {
			audio: "luanji",
			locked: true,
			group: ["diy_qxgj_xiaoyan_start", "diy_qxgj_xiaoyan_round"],
			subSkill: {
				start: {
					audio: "luanji",
					trigger: {
						global: ["gameStart", "phaseBefore"],
					},
					forced: true,
					filter(event, player) {
						if (player.storage._diy_xiaoyan_started) {
							return false;
						}
						return event.name === "gameStart" || game.phaseNumber === 0;
					},
					async content(event, trigger, player) {
						player.storage._diy_xiaoyan_started = true;
						await executeXiaoyan(player);
					},
				},
				round: {
					audio: "luanji",
					trigger: {
						global: "roundEnd",
					},
					forced: true,
					filter() {
						return !game.getRoundHistory("everything", evt => evt.name === "die").length;
					},
					async content(event, trigger, player) {
						await player.loseHp(1);
						if (player.isIn()) {
							await executeXiaoyan(player);
						}
					},
				},
			},
			ai: {
				threaten: 2.1,
			},
		},
		diy_qxgj_zongshi: {
			audio: "luanji",
			enable: "phaseUse",
			filter(event, player) {
				return getZongshiValidSuits(player).length > 0;
			},
			async content(event, trigger, player) {
				await executeZongshi(player);
			},
			ai: {
				order: 7.4,
				result: {
					player(player) {
						const key = `${game.phaseNumber}:${player
							.getCards("h")
							.map(c => c.cardid)
							.join(",")}`;
						if (player.storage._diy_zongshi_cancel_key === key) {
							return 0;
						}
						return getZongshiValidSuits(player).length > 0 ? 2.2 : 0;
					},
				},
				threaten: 2.0,
			},
		},
		diy_qxgj_aozhu: {
			audio: "xueyi",
			zhuSkill: true,
			global: "diy_qxgj_aozhu_give",
			ai: {
				threaten: 1.5,
			},
		},
		diy_qxgj_aozhu_give: {
			audio: "xueyi",
			enable: "phaseUse",
			usable: 1,
			position: "h",
			selectCard: 1,
			filterCard: true,
			filter(event, player) {
				if (player.group !== "qun" || player.countCards("h") === 0) {
					return false;
				}
				return game.hasPlayer(p => p !== player && p.isIn() && p.hasZhuSkill("diy_qxgj_aozhu", player));
			},
			selectTarget: 1,
			filterTarget(card, player, target) {
				return target !== player && target.isIn() && target.hasZhuSkill("diy_qxgj_aozhu", player);
			},
			check(card) {
				const player = get.player();
				const ys = game.findPlayer(p => p !== player && p.isIn() && p.hasZhuSkill("diy_qxgj_aozhu", player));
				if (!ys || get.attitude(player, ys) <= 0) {
					return 0;
				}
				return scoreCardForYuanshao(card, player, ys);
			},
			async content(event, trigger, player) {
				const yuanshao: Player | undefined = event.targets?.[0];
				const cards: Card[] = event.cards ?? [];
				if (!yuanshao || !yuanshao.isIn() || !cards.length) {
					return;
				}
				await player.give(cards, yuanshao, false);
				if (yuanshao.isIn() && getZongshiValidSuits(yuanshao).length > 0) {
					const { bool } =
						(await yuanshao
							.chooseBool("傲主：是否立即发动一次【纵势】？")
							.set("ai", () => true)
							.forResult()) ?? {};
					if (bool && yuanshao.isIn()) {
						await executeZongshi(yuanshao);
					}
				}
			},
			ai: {
				order: 7.0,
				result: {
					target(player, target) {
						return get.attitude(player, target) > 0 ? 2.5 : 0;
					},
				},
			},
		},

		// ================= 刘焉 =================
		diy_qxgj_tushe: {
			audio: "xinfu_tushe",
			locked: true,
			mod: {
				targetInRange(card, player, target) {
					if (player.countCards("j") > 0 && target && player.inRange(target)) {
						return true;
					}
				},
				cardUsable(card, player) {
					if (player.countCards("j") > 0) {
						return Infinity;
					}
				},
			},
			trigger: {
				player: "useCard",
			},
			forced: true,
			filter(event, player) {
				return Array.isArray(event.targets) && event.targets.length > 0 && !player.hasCard(c => get.type(c) === "basic", "h");
			},
			async content(event, trigger, player) {
				await player.draw(trigger.targets.length);
			},
			ai: {
				threaten: 2.2,
			},
		},
		diy_qxgj_limu: {
			audio: "xinfu_limu",
			group: ["diy_qxgj_limu_lebu", "diy_qxgj_limu_sha"],
			subSkill: {
				lebu: {
					audio: "xinfu_limu",
					enable: "phaseUse",
					position: "he",
					selectCard: 1,
					filter(event, player) {
						if (player.isDisabledJudge() || player.hasJudge("lebu")) {
							return false;
						}
						return player.hasCard(c => get.color(c, player) === "red", "he");
					},
					filterCard(card, player) {
						return get.color(card, player) === "red";
					},
					check(card) {
						const player = get.player();
						const noBasic = !player.hasCard(c => get.type(c) === "basic", "h");
						const bonus = player.isDamaged() || noBasic ? 9 : 6.5;
						return bonus - get.value(card, player);
					},
					async content(event, trigger, player) {
						const card: Card | undefined = event.cards?.[0];
						if (!card || !player.isIn()) {
							return;
						}
						await player.useCard({ name: "lebu" }, [card], player);
						if (player.isIn() && player.isDamaged()) {
							await player.recover(1);
						}
					},
					ai: {
						order: 8.8,
						result: {
							player(player) {
								if (player.isDamaged() || !player.hasCard(c => get.type(c) === "basic", "h") || player.countCards("h") >= 3) {
									return 2.5;
								}
								return 0.5;
							},
						},
					},
				},
				sha: {
					audio: "xinfu_limu",
					enable: "phaseUse",
					usable: 1,
					filter(event, player) {
						const hs = player.getCards("h");
						if (!hs.length) {
							return false;
						}
						const vSha = { name: "sha" };
						if (!lib.filter.cardEnabled(vSha, player, "forceEnable") || !lib.filter.cardUsable(vSha, player)) {
							return false;
						}
						return game.hasPlayer(
							t => t !== player && lib.filter.targetEnabled2(vSha, player, t) && lib.filter.targetInRange(vSha, player, t)
						);
					},
					async content(event, trigger, player) {
						const hs = player.getCards("h");
						if (!hs.length) {
							return;
						}
						const priorX = getLiuyanPriorTargetCount(player);
						const vSha = { name: "sha" };
						const validTargets = game.filterPlayer(
							t => t !== player && lib.filter.targetEnabled2(vSha, player, t) && lib.filter.targetInRange(vSha, player, t)
						);
						if (!validTargets.length) {
							return;
						}
						const maxT = Math.min(1 + priorX, validTargets.length);
						const tRes =
							(await player
								.chooseTarget({
									prompt: `立牧：将全部手牌（${hs.length}张）当一张【杀】使用，可指定至多${maxT}名目标`,
									selectTarget: [1, maxT],
									forced: true,
									filterTarget(card, p, target) {
										return validTargets.includes(target);
									},
									ai(target) {
										return get.effect(target, vSha, player, player);
									},
								})
								.forResult()) ?? {};
						const targets: Player[] = tRes.bool && tRes.targets?.length ? tRes.targets : [validTargets[0]];
						await player.useCard(vSha, hs, targets);
					},
					ai: {
						order: 2.5,
						result: {
							player(player) {
								const priorX = getLiuyanPriorTargetCount(player);
								const hs = player.getCards("h");
								// 累计目标数较高且手牌不多（或手里无桃/无高价值牌）时发动全手牌转多目标杀
								if (hs.length === 1 && hs[0].name !== "tao") {
									return 2.0;
								}
								if (priorX >= 2 && hs.length <= 2 && !hs.some(c => c.name === "tao")) {
									return 1.8;
								}
								return 0;
							},
						},
					},
				},
			},
			ai: {
				threaten: 2.0,
			},
		},
		diy_qxgj_juyi: {
			audio: "xinfu_limu",
			zhuSkill: true,
			locked: true,
			mod: {
				globalTo(from, to, distance) {
					if (from && from.group !== "qun") {
						return distance + 1;
					}
				},
				globalFrom(from, to, distance) {
					if (to && to !== from && to.group === "qun") {
						return distance - 1;
					}
				},
			},
			ai: {
				threaten: 1.4,
			},
		},
	},
	translate: {
		diy_qxgj_yuanshao: "袁绍",
		diy_qxgj_liuyan: "刘焉",
		diy_qxgj_xiaoyan: "硝焰",
		diy_qxgj_xiaoyan_start: "硝焰",
		diy_qxgj_xiaoyan_round: "硝焰",
		diy_qxgj_xiaoyan_info:
			"锁定技，游戏开始时，你对所有其他角色各造成1点伤害，每名角色可交给你一张牌并回复1点体力；每轮结束时，若本轮没有角色死亡，你失去1点体力并再次发动此效果。",
		diy_qxgj_zongshi: "纵势",
		diy_qxgj_zongshi_info:
			"出牌阶段，你可以展示任意张同花色手牌（记为X张，须至少留一张其余同花色手牌），选择其中一张可使用的牌为模板，将你其余所有该花色手牌合并转化视为使用之，目标数改为至多X名（群体锦囊亦可自由选择至多X名合法目标），然后你摸一张牌。",
		diy_qxgj_aozhu: "傲主",
		diy_qxgj_aozhu_give: "傲主",
		diy_qxgj_aozhu_info: "主公技，其他群雄势力角色出牌阶段限一次，其可以将一张手牌交给你，然后你可以立即发动一次【纵势】。",
		diy_qxgj_tushe: "图射",
		diy_qxgj_tushe_info:
			"锁定技，当你使用牌指定目标时，若你的手牌中没有基本牌，你摸X张牌（X为此牌的目标数）；当你的判定区有牌时，你对攻击范围内的角色使用牌无距离与次数限制。",
		diy_qxgj_limu: "立牧",
		diy_qxgj_limu_lebu: "立牧",
		diy_qxgj_limu_sha: "立牧",
		diy_qxgj_limu_info:
			"出牌阶段，你可以将一张红色牌当【乐不思蜀】对自己使用并回复1点体力；出牌阶段限一次，你可以将所有手牌当一张【杀】使用，此【杀】可指定的目标数+X（X为本回合你此前使用牌累计指定的目标总数）。",
		diy_qxgj_juyi: "据益",
		diy_qxgj_juyi_info: "主公技，锁定技，其他非群雄势力角色计算与你的距离+1；你计算与其他群雄势力角色的距离-1。",
	},
};
