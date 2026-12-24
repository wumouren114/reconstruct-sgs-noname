import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const whxhPack: PackBundle = {
	sortKey: "reconstruct_sgs_whxh",
	sortName: "五虎兴汉",
	character: {
		diy_whxh_huangzhong: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_whxh_beishi", "diy_whxh_zhanggong"],
			img: "extension/reconstruct_sgs/image/character/diy_whxh_huangzhong.webp",
		},
	},
	characterTitle: {
		diy_whxh_huangzhong: "百步备矢",
	},
	skill: {
		diy_whxh_beishi: {
			audio: "liegong",
			marktext: "矢",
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
			mod: {
				globalFrom(from, to, distance) {
					if (from.getExpansions("diy_whxh_beishi").length > 0) {
						return distance + 1;
					}
				},
				targetInRange(card) {
					if (card?.diy_whxh_shi || get.event().skill === "diy_whxh_beishi") {
						return true;
					}
				},
			},
			enable: "phaseUse",
			expand_pile: "diy_whxh_beishi",
			position: "x",
			selectCard: 1,
			discard: false,
			lose: false,
			filter(event, player) {
				const exps = player.getExpansions("diy_whxh_beishi");
				if (!exps.length) {
					return false;
				}
				return exps.some(c => event.filterCard({ name: c.name, suit: c.suit, number: c.number, nature: c.nature, isCard: true, diy_whxh_shi: true }, player, event));
			},
			filterCard(card, player) {
				if (!player.getExpansions("diy_whxh_beishi").includes(card)) {
					return false;
				}
				const vcard = { name: card.name, suit: card.suit, number: card.number, nature: card.nature, isCard: true, diy_whxh_shi: true };
				const evt = get.event();
				const backupFilter = evt._backup?.filterCard;
				if (typeof backupFilter === "function") {
					return backupFilter(vcard, player, evt);
				}
				return player.hasUseTarget(vcard);
			},
			viewAs(cards) {
				if (!cards?.length) {
					return null;
				}
				const c = cards[0];
				return {
					name: c.name,
					suit: c.suit,
					number: c.number,
					nature: c.nature,
					isCard: true,
					diy_whxh_shi: true,
				};
			},
			onuse(result, player) {
				if (result.cards?.length) {
					const toRemove = result.cards.slice();
					result.cards = [];
					player.loseToDiscardpile({ cards: toRemove });
				}
			},
			prompt: "移去一张“矢”，无距离限制视为使用之",
			check(card) {
				return 8 - get.value(card);
			},
			group: ["diy_whxh_beishi_round"],
			subSkill: {
				round: {
					audio: "liegong",
					trigger: {
						global: "roundStart",
					},
					check() {
						return true;
					},
					prompt2: "摸三张牌，然后将至多五张伤害牌置于武将牌前作为“矢”",
					async content(event, trigger, player) {
						await player.draw(3);
						const dmgCards = player.getCards("he", c => get.tag(c, "damage") > 0);
						if (!dmgCards.length) {
							return;
						}
						const { bool, cards } = await player
							.chooseCard({
								prompt: "备矢：将至多五张伤害牌置于武将牌前作为“矢”",
								position: "he",
								selectCard: [1, Math.min(5, dmgCards.length)],
								filterCard(card) {
									return get.tag(card, "damage") > 0;
								},
								ai(card) {
									return 6 - get.value(card);
								},
							})
							.forResult();
						if (bool && cards?.length) {
							await player.addToExpansion({
								cards,
								source: player,
								animate: "give",
								gaintag: ["diy_whxh_beishi"],
							});
						}
					},
				},
			},
			ai: {
				order: 6,
				threaten: 1.8,
			},
		},
		diy_whxh_zhanggong: {
			audio: "liegong",
			mod: {
				cardUsable(card, player) {
					if (get.tag(card, "damage") > 0) {
						const hands = player.getCards("h");
						const red = hands.filter(c => get.color(c) === "red").length;
						const black = hands.filter(c => get.color(c) === "black").length;
						if (red === black) {
							return Infinity;
						}
					}
				},
			},
			group: ["diy_whxh_zhanggong_directHit", "diy_whxh_zhanggong_boost", "diy_whxh_zhanggong_clear"],
			subSkill: {
				directHit: {
					audio: "liegong",
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter(event, player) {
						const color = get.color(event.card);
						if (!color) {
							return false;
						}
						const usedColors: string[] = player.storage.diy_whxh_zhanggong_colors ?? [];
						return !usedColors.includes(color);
					},
					async content(event, trigger, player) {
						const color = get.color(trigger.card);
						if (!Array.isArray(player.storage.diy_whxh_zhanggong_colors)) {
							player.storage.diy_whxh_zhanggong_colors = [];
						}
						player.storage.diy_whxh_zhanggong_colors.add(color);
						trigger.directHit.addArray(game.filterPlayer());
						game.log(trigger.card, "不可响应");
					},
				},
				boost: {
					audio: "liegong",
					trigger: {
						player: "useCard2",
					},
					filter(event, player) {
						if (get.tag(event.card, "damage") <= 0) {
							return false;
						}
						const need = (player.storage.diy_whxh_zhanggong_times ?? 0) + 1;
						return player.countDiscardableCards(player, "he") >= need;
					},
					async cost(event, trigger, player) {
						const need = (player.storage.diy_whxh_zhanggong_times ?? 0) + 1;
						event.result = await player
							.chooseToDiscard({
								prompt: `张弓：你可以弃置至少${need}张牌，令此牌多指定一个目标或额外结算一次`,
								position: "he",
								selectCard: [need, Infinity],
								chooseonly: true,
								ai(card) {
									if (ui.selected.cards.length >= need) {
										return 0;
									}
									return 5.5 - get.value(card);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						player.storage.diy_whxh_zhanggong_times = (player.storage.diy_whxh_zhanggong_times ?? 0) + 1;
						await player.discard({
							cards: event.cards,
							discarder: player,
						});
						const extraCandidates = game.filterPlayer(
							target => !trigger.targets.includes(target) && lib.filter.targetEnabled2(trigger.card, player, target)
						);
						const controls: string[] = ["额外结算一次"];
						if (extraCandidates.length) {
							controls.unshift("多指定一个目标");
						}
						const { control } = await player
							.chooseControl(controls)
							.set("prompt", "张弓：选择一项")
							.set("ai", () => {
								if (controls.includes("多指定一个目标") && extraCandidates.some(t => get.attitude(player, t) < 0)) {
									return "多指定一个目标";
								}
								return "额外结算一次";
							})
							.forResult();
						if (control === "多指定一个目标" && extraCandidates.length) {
							const { bool, targets } = await player
								.chooseTarget({
									prompt: `张弓：为${get.translation(trigger.card)}额外指定一个目标`,
									filterTarget(card, player, target) {
										return extraCandidates.includes(target);
									},
									forced: true,
									ai(target) {
										return get.effect(target, trigger.card, player, player);
									},
								})
								.forResult();
							if (bool && targets?.length) {
								trigger.targets.add(targets[0]);
								game.log(player, "为", trigger.card, "额外指定了目标", targets[0]);
							}
						} else {
							trigger.effectCount = (trigger.effectCount ?? 1) + 1;
							game.log(trigger.card, "额外结算一次");
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_whxh_zhanggong_colors = [];
						player.storage.diy_whxh_zhanggong_times = 0;
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
	},
	translate: {
		diy_whxh_huangzhong: "黄忠",
		diy_whxh_beishi: "备矢",
		diy_whxh_beishi_info:
			"每轮开始时，你可以摸三张牌并将至多五张伤害牌置于武将牌前，称为“矢”。你持有“矢”时，与其他角色计算距离+1。出牌阶段，你可以移去一张“矢”并无距离限制视为使用之（计入次数）。",
		diy_whxh_zhanggong: "张弓",
		diy_whxh_zhanggong_info:
			"锁定技，你每回合使用每种颜色的第一张牌不可响应；若你手牌中两种颜色的牌数相等，你使用伤害牌无次数限制。你使用伤害牌时，你可以弃置至少X张牌（X为本回合此技能发动次数，从1递增），令此牌多指定一个目标或额外结算一次。",
	},
};
