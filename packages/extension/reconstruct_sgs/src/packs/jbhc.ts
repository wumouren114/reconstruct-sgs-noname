import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const jbhcPack: PackBundle = {
	sortKey: "reconstruct_sgs_jbhc",
	sortName: "江表虎臣",
	character: {
		diy_jbhc_mou_xusheng: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_jbhc_xiebei", "diy_jbhc_yicheng"],
			img: "extension/reconstruct_sgs/image/character/diy_jbhc_mou_xusheng.webp",
		},
	},
	characterTitle: {
		diy_jbhc_mou_xusheng: "百里疑城",
	},
	skill: {
		diy_jbhc_xiebei: {
			audio: "repojun",
			marktext: "偕",
			intro: {
				content(storage) {
					return storage ? `偕备角色：${get.translation(storage)}` : "未选择偕备角色";
				},
			},
			onremove(player) {
				delete player.storage.diy_jbhc_xiebei;
			},
			group: ["diy_jbhc_xiebei_start", "diy_jbhc_xiebei_trigger", "diy_jbhc_xiebei_roundEnd"],
			subSkill: {
				start: {
					audio: "repojun",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					filter(event) {
						return event.name !== "phase" || game.phaseNumber === 0;
					},
					async cost(event, trigger, player) {
						event.result = await player
							.chooseTarget({
								prompt: "偕备：你可以选择一名其他角色作为【偕备】角色",
								filterTarget: lib.filter.notMe,
								ai(target) {
									return get.attitude(player, target);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						player.storage.diy_jbhc_xiebei = target;
						player.markSkill("diy_jbhc_xiebei");
						game.log(player, "选择了", target, "作为【偕备】角色");
					},
				},
				trigger: {
					audio: "repojun",
					usable: 1,
					trigger: {
						global: "phaseDiscardBegin",
					},
					filter(event, player) {
						const ally: Player | undefined = player.storage.diy_jbhc_xiebei;
						return Boolean(ally && ally.isIn() && event.player === ally);
					},
					check(event, player) {
						return get.attitude(player, event.player) > 0;
					},
					logTarget: "player",
					prompt2(event) {
						return `发动一次【疑城】，然后可交给${get.translation(event.player)}任意张牌并复原你的武将牌`;
					},
					async content(event, trigger, player) {
						const ally = trigger.player;
						await player.draw(4);
						const nonEquips = player.getCards("he", c => get.type(c) !== "equip");
						if (nonEquips.length) {
							const { bool, cards } = await player
								.chooseCard({
									prompt: "疑城：将任意张非装备牌暗置于你的武将牌前",
									position: "he",
									selectCard: [1, nonEquips.length],
									filterCard(card) {
										return get.type(card) !== "equip";
									},
									ai(card) {
										if (["sha", "juedou", "guohe", "shunshou", "nanman", "wanjian"].includes(card.name)) {
											return 8;
										}
										return 4 - get.value(card);
									},
								})
								.forResult();
							if (bool && cards?.length) {
								await player.addToExpansion({
									cards,
									source: player,
									animate: "give",
									gaintag: ["diy_jbhc_yicheng"],
									toUnderneath: true,
								});
							}
						}
						if (ally.isIn() && player.hasCards("he")) {
							const { bool, cards } = await player
								.chooseCard({
									prompt: `偕备：你可以交给${get.translation(ally)}任意张牌`,
									position: "he",
									selectCard: [1, Infinity],
									ai(card) {
										if (get.attitude(player, ally) <= 0) {
											return 0;
										}
										return player.countCards("h") > 3 ? 6 - get.value(card) : 0;
									},
								})
								.forResult();
							if (bool && cards?.length) {
								await player.give(cards, ally);
							}
						}
						if (player.isTurnedOver()) {
							await player.turnOver(false);
						}
					},
				},
				roundEnd: {
					trigger: {
						global: "roundEnd",
					},
					forced: true,
					filter(event, player) {
						return !player.isTurnedOver() && player.getExpansions("diy_jbhc_yicheng").length > 0;
					},
					async content(event, trigger, player) {
						const exps = player.getExpansions("diy_jbhc_yicheng");
						if (exps.length) {
							await player.loseToDiscardpile({ cards: exps });
						}
					},
				},
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_jbhc_yicheng: {
			audio: "repojun",
			marktext: "疑",
			derivation: ["repojun"],
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile({ cards });
				}
			},
			group: ["diy_jbhc_yicheng_store", "diy_jbhc_yicheng_match", "diy_jbhc_yicheng_punish", "diy_jbhc_yicheng_clear"],
			subSkill: {
				store: {
					audio: "repojun",
					trigger: {
						global: "roundStart",
						player: "phaseDiscardBegin",
					},
					check() {
						return true;
					},
					prompt2: "摸四张牌，然后将任意张非装备牌暗置于武将牌前",
					async content(event, trigger, player) {
						await player.draw(4);
						const nonEquips = player.getCards("he", c => get.type(c) !== "equip");
						if (nonEquips.length) {
							const { bool, cards } = await player
								.chooseCard({
									prompt: "疑城：将任意张非装备牌暗置于你的武将牌前",
									position: "he",
									selectCard: [1, nonEquips.length],
									filterCard(card) {
										return get.type(card) !== "equip";
									},
									ai(card) {
										if (["sha", "juedou", "guohe", "shunshou", "nanman", "wanjian"].includes(card.name)) {
											return 8;
										}
										return 4 - get.value(card);
									},
								})
								.forResult();
							if (bool && cards?.length) {
								await player.addToExpansion({
									cards,
									source: player,
									animate: "give",
									gaintag: ["diy_jbhc_yicheng"],
									toUnderneath: true,
								});
							}
						}
					},
				},
				match: {
					audio: "repojun",
					trigger: {
						global: "useCardToPlayered",
					},
					forced: true,
					filter(event, player) {
						if (event.player === player || !event.player.isIn()) {
							return false;
						}
						const ally: Player | undefined = player.storage.diy_jbhc_xiebei;
						if (event.target !== player && event.target !== ally) {
							return false;
						}
						return player.getExpansions("diy_jbhc_yicheng").some(c => c.name === event.card.name);
					},
					async content(event, trigger, player) {
						const same = player.getExpansions("diy_jbhc_yicheng").find(c => c.name === trigger.card.name);
						if (!same) {
							return;
						}
						trigger.player.storage.diy_jbhc_yicheng_hit = true;
						await player.loseToDiscardpile({ cards: [same] });
						await player.draw(2);
					},
				},
				punish: {
					audio: "repojun",
					trigger: {
						global: "phaseEnd",
					},
					filter(event, player) {
						if (event.player === player || !event.player.isIn()) {
							return false;
						}
						if (event.player.storage.diy_jbhc_yicheng_hit) {
							return false;
						}
						return player.canUse({ name: "sha", isCard: true }, event.player, false);
					},
					logTarget: "player",
					check(event, player) {
						return get.attitude(player, event.player) < 0 && get.effect(event.player, { name: "sha", isCard: true }, player, player) > 0;
					},
					prompt2(event) {
						return `翻面并视为对${get.translation(event.player)}使用一张附带界【破军】的【杀】`;
					},
					async content(event, trigger, player) {
						await player.turnOver();
						if (!player.isIn() || !trigger.player.isIn()) {
							return;
						}
						const hadPojun = player.hasSkill("repojun");
						if (!hadPojun) {
							player.addTempSkill("repojun", "useCardAfter");
						}
						await player.useCard({
							card: { name: "sha", isCard: true },
							targets: [trigger.player],
							addCount: false,
						});
						if (!hadPojun && player.hasSkill("repojun")) {
							player.removeSkill("repojun");
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger) {
						delete trigger.player.storage.diy_jbhc_yicheng_hit;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
	},
	translate: {
		diy_jbhc_mou_xusheng: "谋徐盛",
		diy_jbhc_xiebei: "偕备",
		diy_jbhc_xiebei_info:
			"游戏开始时，你可以选择一名其他角色。每回合限一次，当其进入弃牌阶段开始时，你可以发动一次【疑城】，交给其任意张牌，并复原你的武将牌。每轮结束时，若你正面朝上，弃置你武将牌前的所有牌。",
		diy_jbhc_yicheng: "疑城",
		diy_jbhc_yicheng_info:
			"每轮开始或你的弃牌阶段开始时，你可以摸四张牌，然后将任意张非装备牌暗置于你的武将牌前。其他角色使用牌指定你或【偕备】角色为目标时，若你武将牌上有同名牌，你移去一张同名牌并摸两张牌；若该其他角色本回合结束时未使用你武将牌上有的同名牌指定你或【偕备】角色，你可以翻面并视为对其使用一张【杀】，且此【杀】结算期间你视为拥有界徐盛版【破军】。",
	},
};
