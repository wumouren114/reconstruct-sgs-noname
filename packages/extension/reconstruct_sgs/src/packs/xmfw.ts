import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const xmfwPack: PackBundle = {
	sortKey: "reconstruct_sgs_xmfw",
	sortName: "玄门方外",
	character: {
		diy_xmfw_zhangling: {
			sex: "male",
			group: "qun",
			hp: 3,
			skills: ["diy_xmfw_wuwei", "diy_xmfw_daozhuan"],
			img: "extension/reconstruct_sgs/image/character/diy_xmfw_zhangling.webp",
		},
	},
	characterTitle: {
		diy_xmfw_zhangling: "天师",
	},
	skill: {
		diy_xmfw_wuwei: {
			audio: "jizhi",
			enable: "phaseUse",
			filter(event, player) {
				const lockedSuits: string[] = player.storage.diy_xmfw_wuwei_suits ?? [];
				return player.hasCards("h", c => {
					const s = get.suit(c);
					return Boolean(s) && !lockedSuits.includes(s);
				});
			},
			mod: {
				ignoredHandcard(card) {
					if (card.hasGaintag("diy_xmfw_wuwei_ignore")) {
						return true;
					}
				},
			},
			group: ["diy_xmfw_wuwei_gain", "diy_xmfw_wuwei_clear"],
			async content(event, trigger, player) {
				const lockedSuits: string[] = player.storage.diy_xmfw_wuwei_suits ?? [];
				const handCards = player.getCards("h");
				const suits = Array.from(new Set(handCards.map(c => get.suit(c)).filter(s => Boolean(s) && !lockedSuits.includes(s))));
				if (!suits.length) {
					return;
				}
				const controls = suits.map(s => `${s}2`);
				const { control } = await player
					.chooseControl(controls)
					.set("prompt", "无为：选择一种花色，将该花色所有手牌当【无中生有】使用")
					.set("ai", () => {
						let best = controls[0];
						let minCount = Infinity;
						for (const s of suits) {
							const cnt = handCards.filter(c => get.suit(c) === s).length;
							if (cnt < minCount) {
								minCount = cnt;
								best = `${s}2`;
							}
						}
						return best;
					})
					.forResult();
				if (!control) {
					return;
				}
				const chosenSuit = control.slice(0, -1);
				const suitCards = player.getCards("h", c => get.suit(c) === chosenSuit);
				if (!suitCards.length) {
					return;
				}
				if (!Array.isArray(player.storage.diy_xmfw_wuwei_suits)) {
					player.storage.diy_xmfw_wuwei_suits = [];
				}
				player.storage.diy_xmfw_wuwei_suits.add(chosenSuit);
				for (const target of game.filterPlayer()) {
					target.addTempSkill("diy_xmfw_wuwei_ban");
				}
				await player.useCard({
					card: { name: "wuzhong", isCard: true },
					cards: suitCards,
					targets: [player],
					skill: "diy_xmfw_wuwei",
				});
			},
			subSkill: {
				ban: {
					charlotte: true,
					mod: {
						cardEnabled(card, player) {
							if (get.position(card) !== "h") {
								return;
							}
							const suit = get.suit(card);
							const locked = game.hasPlayer(p => Array.isArray(p.storage.diy_xmfw_wuwei_suits) && p.storage.diy_xmfw_wuwei_suits.includes(suit));
							if (locked) {
								return false;
							}
						},
						cardRespondable(card, player) {
							if (get.position(card) !== "h") {
								return;
							}
							const suit = get.suit(card);
							const locked = game.hasPlayer(p => Array.isArray(p.storage.diy_xmfw_wuwei_suits) && p.storage.diy_xmfw_wuwei_suits.includes(suit));
							if (locked) {
								return false;
							}
						},
					},
				},
				gain: {
					trigger: {
						player: "gainAfter",
					},
					silent: true,
					filter(event) {
						const useEvt = event.getParent("useCard");
						return Boolean(useEvt && useEvt.skill === "diy_xmfw_wuwei");
					},
					async content(event, trigger, player) {
						if (trigger.cards?.length) {
							player.addGaintag(trigger.cards, "diy_xmfw_wuwei_ignore");
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_xmfw_wuwei_suits = [];
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player(player) {
						const handCards = player.getCards("h");
						const counts: Record<string, number> = {};
						for (const c of handCards) {
							const s = get.suit(c);
							if (s) {
								counts[s] = (counts[s] || 0) + 1;
							}
						}
						const minSuitCount = Math.min(...Object.values(counts));
						return minSuitCount <= 2 ? 2 : -1;
					},
				},
				threaten: 1.7,
			},
		},
		diy_xmfw_daozhuan: {
			audio: "guicai",
			enable: "chooseToUse",
			group: ["diy_xmfw_daozhuan_record", "diy_xmfw_daozhuan_clear"],
			filter(event, player) {
				if (player.storage.diy_xmfw_daozhuan_done) {
					return false;
				}
				const turnDiscards: Card[] = (player.storage.diy_xmfw_daozhuan_pool ?? []).filter((c: Card) => get.position(c, true) === "d");
				if (!turnDiscards.length) {
					return false;
				}
				const usedBySkill: string[] = player.storage.diy_xmfw_daozhuan_names ?? [];
				return turnDiscards.some(c => !usedBySkill.includes(c.name) && event.filterCard({ name: c.name, nature: c.nature, isCard: true }, player, event));
			},
			chooseButton: {
				dialog(event, player) {
					const turnDiscards: Card[] = (player.storage.diy_xmfw_daozhuan_pool ?? []).filter((c: Card) => get.position(c, true) === "d");
					const usedBySkill: string[] = player.storage.diy_xmfw_daozhuan_names ?? [];
					const valid = turnDiscards.filter(c => !usedBySkill.includes(c.name) && event.filterCard({ name: c.name, nature: c.nature, isCard: true }, player, event));
					return ui.create.dialog("道转：选择一张本回合进入弃牌堆的牌视为使用", valid);
				},
				check(button) {
					const player = get.player();
					const card: Card = button.link;
					return player.getUseValue({ name: card.name, nature: card.nature, isCard: true });
				},
				backup(links, player) {
					const picked: Card = links[0];
					const cardName = picked.name;
					const neverUsedThisTurn = !player.hasHistory("useCard", evt => evt.card.name === cardName);
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: cardName, nature: picked.nature, isCard: true },
						onuse(result, player) {
							if (!Array.isArray(player.storage.diy_xmfw_daozhuan_names)) {
								player.storage.diy_xmfw_daozhuan_names = [];
							}
							player.storage.diy_xmfw_daozhuan_names.add(cardName);
							if (neverUsedThisTurn) {
								player.storage.diy_xmfw_daozhuan_pending = picked;
								player.addTempSkill("diy_xmfw_daozhuan_place");
							} else {
								player.storage.diy_xmfw_daozhuan_done = true;
							}
						},
					};
				},
				prompt(links) {
					const picked: Card = links[0];
					return `道转：视为使用【${get.translation(picked.name)}】`;
				},
			},
			subSkill: {
				record: {
					trigger: {
						global: ["loseAfter", "cardsDiscardAfter", "loseAsyncAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						if (!Array.isArray(player.storage.diy_xmfw_daozhuan_pool)) {
							player.storage.diy_xmfw_daozhuan_pool = [];
						}
						const cards: Card[] = trigger.cards ?? [];
						for (const c of cards) {
							if (get.position(c, true) === "d") {
								player.storage.diy_xmfw_daozhuan_pool.add(c);
							}
						}
					},
				},
				place: {
					charlotte: true,
					trigger: {
						player: "useCardAfter",
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						const card: Card | undefined = player.storage.diy_xmfw_daozhuan_pending;
						delete player.storage.diy_xmfw_daozhuan_pending;
						player.removeSkill("diy_xmfw_daozhuan_place");
						if (!card || get.position(card, true) !== "d") {
							return;
						}
						const { control } = await player
							.chooseControl(["置于牌堆顶", "置于牌堆底"])
							.set("prompt", `道转：将弃牌堆中的${get.translation(card)}置于牌堆顶或牌堆底（本次道转视为未发动过）`)
							.set("ai", () => (get.value(card, player) >= 6 ? "置于牌堆顶" : "置于牌堆底"))
							.forResult();
						if (control === "置于牌堆顶") {
							ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
						} else {
							ui.cardPile.appendChild(card);
						}
						game.updateRoundNumber();
						game.log(player, "将", card, control === "置于牌堆顶" ? "置于了牌堆顶" : "置于了牌堆底");
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_xmfw_daozhuan_pool = [];
						player.storage.diy_xmfw_daozhuan_names = [];
						player.storage.diy_xmfw_daozhuan_done = false;
					},
				},
			},
			ai: {
				order: 6,
				save: true,
				respondSha: true,
				respondShan: true,
				threaten: 1.8,
			},
		},
	},
	translate: {
		diy_xmfw_zhangling: "张陵",
		diy_xmfw_wuwei: "无为",
		diy_xmfw_wuwei_info:
			"出牌阶段无次数限制，你可以将一种花色的所有手牌当【无中生有】使用；若如此做，本回合所有角色无法使用或打出此花色的手牌，你因此获得的牌不计入手牌上限。",
		diy_xmfw_daozhuan: "道转",
		diy_xmfw_daozhuan_info:
			"每回合限一次（每种牌名每回合限一次），当你需要使用牌时，你可以选择一张本回合进入弃牌堆的牌，视为使用一张同名牌；若该牌名你本回合此前未使用过，则将弃牌堆中那张实体牌置于牌堆顶或牌堆底，且【道转】视为未发动过。",
	},
};
