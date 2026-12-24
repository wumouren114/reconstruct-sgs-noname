import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const jhbfPack: PackBundle = {
	sortKey: "reconstruct_sgs_jhbf",
	sortName: "季汉北伐",
	character: {
		diy_jhbf_mou_zhugeliang: {
			sex: "male",
			group: "shu",
			hp: 3,
			skills: ["diy_jhbf_xianji", "diy_jhbf_daoli", "diy_jhbf_weicheng"],
			img: "extension/reconstruct_sgs/image/character/diy_jhbf_mou_zhugeliang.webp",
		},
		diy_jhbf_feiyi: {
			sex: "male",
			group: "shu",
			hp: 3,
			skills: ["diy_jhbf_huawei", "diy_jhbf_xingbang", "diy_jhbf_guzheng"],
			img: "extension/reconstruct_sgs/image/character/diy_jhbf_feiyi.webp",
		},
	},
	characterTitle: {
		diy_jhbf_mou_zhugeliang: "鞠躬尽瘁",
		diy_jhbf_feiyi: "宽济清和",
	},
	skill: {
		// ================= 谋诸葛亮 =================
		diy_jhbf_xianji: {
			audio: "guanxing",
			round: 1,
			trigger: {
				global: "phaseJudgeBegin",
			},
			filter(event) {
				return event.player.countCards("j") > 0;
			},
			check(event, player) {
				return event.player === player || get.attitude(player, event.player) !== 0;
			},
			logTarget: "player",
			prompt2(event, player) {
				const x = Math.max(1, player.countCards("j"));
				return `观看牌堆顶${x}张牌，并可用手牌替换其中任意张牌`;
			},
			async content(event, trigger, player) {
				const x = Math.max(1, player.countCards("j"));
				const topCards = get.cards(x);
				if (!topCards.length) {
					return;
				}
				await game.cardsGotoOrdering(topCards);
				if (player.hasCards("h")) {
					const { bool, links } = await player
						.chooseCardButton({
							prompt: `先机：选择至多${Math.min(topCards.length, player.countCards("h"))}张牌堆顶牌用手牌替换`,
							cards: topCards,
							selectButton: [1, Math.min(topCards.length, player.countCards("h"))],
							ai(button) {
								return get.value(button.link, player) - 4;
							},
						})
						.forResult();
					if (bool && links?.length) {
						const toTake: Card[] = links.slice();
						const handRes = await player
							.chooseCard({
								prompt: `先机：选择${toTake.length}张手牌替换所选的牌堆顶牌`,
								position: "h",
								selectCard: toTake.length,
								forced: true,
								ai(card) {
									return 7 - get.value(card);
								},
							})
							.forResult();
						if (handRes.bool && handRes.cards?.length === toTake.length) {
							const handCards: Card[] = handRes.cards.slice();
							await player.lose({
								cards: handCards,
								position: ui.ordering,
							});
							await player.gain({
								cards: toTake,
								animate: "gain2",
							});
							for (let i = 0; i < toTake.length; i++) {
								const idx = topCards.indexOf(toTake[i]);
								if (idx >= 0) {
									topCards[idx] = handCards[i];
								}
							}
						}
					}
				}
				for (let i = topCards.length - 1; i >= 0; i--) {
					if (get.position(topCards[i], true) === "o") {
						ui.cardPile.insertBefore(topCards[i], ui.cardPile.firstChild);
					}
				}
				game.updateRoundNumber();
				if (trigger.player === player) {
					const stat = player.getStat("skill");
					if (stat && stat.diy_jhbf_xianji) {
						delete stat.diy_jhbf_xianji;
					}
				}
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_jhbf_daoli: {
			audio: "guanxing",
			forced: true,
			group: ["diy_jhbf_daoli_use", "diy_jhbf_daoli_end", "diy_jhbf_daoli_clear"],
			subSkill: {
				use: {
					audio: "guanxing",
					trigger: {
						player: "useCardAfter",
					},
					forced: true,
					filter(event, player) {
						if (player.isDisabledJudge()) {
							return false;
						}
						const t = get.type2(event.card);
						if (!["basic", "trick", "equip"].includes(t)) {
							return false;
						}
						const usedTypes: string[] = player.storage.diy_jhbf_daoli_types ?? [];
						if (usedTypes.includes(t)) {
							return false;
						}
						const suit = get.suit(event.card);
						if (!suit || player.getCards("j").some(c => get.suit(c) === suit)) {
							return false;
						}
						const availableDelays = ["lebu", "bingliang", "shandian"].filter(name => !player.hasJudge(name));
						if (!availableDelays.length) {
							return false;
						}
						const entityCard = event.cards?.find(c => ["o", "d"].includes(get.position(c, true)));
						return Boolean(entityCard);
					},
					async content(event, trigger, player) {
						const t = get.type2(trigger.card);
						if (!Array.isArray(player.storage.diy_jhbf_daoli_types)) {
							player.storage.diy_jhbf_daoli_types = [];
						}
						player.storage.diy_jhbf_daoli_types.add(t);
						const entityCard = trigger.cards?.find(c => ["o", "d"].includes(get.position(c, true)));
						const availableDelays = ["lebu", "bingliang", "shandian"].filter(name => !player.hasJudge(name));
						if (!entityCard || !availableDelays.length) {
							return;
						}
						let delayName = availableDelays[0];
						if (availableDelays.length > 1) {
							const { control } = await player
								.chooseControl(availableDelays)
								.set("prompt", "蹈厉：选择一种判定区尚没有的延时锦囊牌对自己使用")
								.set("ai", () => (availableDelays.includes("shandian") ? "shandian" : availableDelays[0]))
								.forResult();
							if (control) {
								delayName = control;
							}
						}
						await player.addJudge({ name: delayName }, [entityCard]);
						const x = new Set(player.getCards("j").map(c => get.suit(c)).filter(Boolean)).size;
						if (x <= 0) {
							return;
						}
						const topCards = get.cards(2 * x);
						if (!topCards.length) {
							return;
						}
						await game.cardsGotoOrdering(topCards);
						const { bool, links } = await player
							.chooseCardButton({
								prompt: `蹈厉：可获得其中至多${x}张花色各不相同的牌`,
								cards: topCards,
								selectButton: [1, x],
								filterButton(button) {
									const suit = get.suit(button.link);
									for (const selected of ui.selected.buttons) {
										if (get.suit(selected.link) === suit) {
											return false;
										}
									}
									return true;
								},
								ai(button) {
									return get.value(button.link, player);
								},
							})
							.forResult();
						const gained: Card[] = bool && links?.length ? links.slice() : [];
						if (gained.length) {
							await player.gain({
								cards: gained,
								animate: "gain2",
							});
						}
						const rest = topCards.filter(c => !gained.includes(c) && get.position(c, true) === "o");
						if (rest.length) {
							const { bool: gBool, moved } = await player
								.chooseToGuanxing(rest)
								.set("prompt", "蹈厉：将剩余牌以任意顺序置于牌堆顶或牌堆底")
								.forResult();
							if (gBool && moved) {
								for (let i = moved[0].length - 1; i >= 0; i--) {
									ui.cardPile.insertBefore(moved[0][i], ui.cardPile.firstChild);
								}
								for (const c of moved[1]) {
									ui.cardPile.appendChild(c);
								}
							} else {
								for (let i = rest.length - 1; i >= 0; i--) {
									ui.cardPile.insertBefore(rest[i], ui.cardPile.firstChild);
								}
							}
							game.updateRoundNumber();
						}
					},
				},
				end: {
					audio: "guanxing",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					filter(event, player) {
						const suits = new Set(player.getCards("h").map(c => get.suit(c)).filter(Boolean));
						return suits.size < 4;
					},
					async content(event, trigger, player) {
						const allSuits = ["spade", "heart", "club", "diamond"];
						const owned = new Set(player.getCards("h").map(c => get.suit(c)).filter(Boolean));
						const missing = allSuits.filter(s => !owned.has(s));
						const pile = Array.from(ui.cardPile.childNodes) as Card[];
						const toGain: Card[] = [];
						for (const suit of missing) {
							for (let i = pile.length - 1; i >= 0; i--) {
								const c = pile[i];
								if (!toGain.includes(c) && get.suit(c) === suit) {
									toGain.push(c);
									break;
								}
							}
						}
						if (toGain.length) {
							await player.gain({
								cards: toGain,
								animate: "draw",
							});
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_jhbf_daoli_types = [];
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_jhbf_weicheng: {
			audio: "guanxing",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			trigger: {
				player: "phaseJieshuBegin",
			},
			filter(event, player) {
				return game.hasPlayer(target => target !== player && get.distance(player, target) === 1);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({
						prompt: "围城（限定技）：选择一名距离为1的角色，亮出牌堆顶四张牌并对其依次使用其中的【杀】",
						filterTarget(card, player, target) {
							return target !== player && get.distance(player, target) === 1;
						},
						ai(target) {
							return -get.attitude(player, target);
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				const target = event.targets[0];
				const shown = get.cards(4);
				if (!shown.length) {
					return;
				}
				await game.cardsGotoOrdering(shown);
				await player.showCards(shown, `${get.translation(player)}发动【围城】亮出的牌`);
				player.storage.diy_jhbf_weicheng_target = target;
				player.storage.diy_jhbf_weicheng_stop = false;
				player.addTempSkill("diy_jhbf_weicheng_guard", "phaseAfter");
				for (const c of shown) {
					if (!player.isIn() || !target.isIn() || player.storage.diy_jhbf_weicheng_stop) {
						break;
					}
					if (c.name === "sha" && get.position(c, true) === "o" && player.canUse(c, target, false)) {
						await player.useCard({
							card: c,
							cards: [c],
							targets: [target],
							addCount: false,
						});
					}
				}
				player.removeSkill("diy_jhbf_weicheng_guard");
				delete player.storage.diy_jhbf_weicheng_target;
				delete player.storage.diy_jhbf_weicheng_stop;
				const leftover = shown.filter(c => get.position(c, true) === "o");
				if (leftover.length) {
					await game.cardsDiscard(leftover);
				}
			},
			subSkill: {
				guard: {
					charlotte: true,
					trigger: {
						global: "damageBegin4",
					},
					forced: true,
					filter(event, player) {
						const target = player.storage.diy_jhbf_weicheng_target;
						if (!target || event.player !== target) {
							return false;
						}
						return event.getParent("diy_jhbf_weicheng")?.name === "diy_jhbf_weicheng" && event.num >= target.hp + target.hujia;
					},
					async content(event, trigger, player) {
						trigger.cancel();
						player.storage.diy_jhbf_weicheng_stop = true;
						game.log(player, "防止了使", trigger.player, "进入濒死的伤害，【围城】提前结束");
					},
				},
			},
			ai: {
				threaten: 1.4,
			},
		},

		// ================= 费祎 =================
		diy_jhbf_huawei: {
			audio: "jizhi",
			usable: 2,
			trigger: {
				player: ["chooseToUseBefore", "chooseToRespondBefore"],
			},
			filter(event, player) {
				if (event.responded || !player.hasCards("he")) {
					return false;
				}
				return !player.hasCards("hs", c => event.filterCard(c, player, event));
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseCard({
						prompt: "化危：你手中没有可使用或打出的牌，可以重铸任意张牌",
						position: "he",
						selectCard: [1, Infinity],
						ai(card) {
							return 5.5 - get.value(card);
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				await player.recast(event.cards);
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_jhbf_xingbang: {
			audio: "rende",
			enable: "phaseUse",
			filter(event, player) {
				return player.hasCards("h", c => !c.hasGaintag("diy_jhbf_xingye"));
			},
			filterCard(card) {
				return !card.hasGaintag("diy_jhbf_xingye");
			},
			position: "h",
			selectCard: 1,
			discard: false,
			lose: false,
			delay: false,
			prompt: "展示一张手牌并为其添加“兴业”标记",
			check(card) {
				const player = get.player();
				const existingSuits = new Set(player.getCards("h", c => c.hasGaintag("diy_jhbf_xingye")).map(c => get.suit(c)));
				if (existingSuits.has(get.suit(card))) {
					return 0;
				}
				return existingSuits.size < 2 ? 7 - get.value(card) : 0;
			},
			async content(event, trigger, player) {
				await player.showCards(event.cards, `${get.translation(player)}发动【兴邦】展示了牌`);
				player.addGaintag(event.cards, "diy_jhbf_xingye");
			},
			group: ["diy_jhbf_xingbang_lose"],
			subSkill: {
				lose: {
					audio: "rende",
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					filter(event, player) {
						const evt = event.getl(player);
						if (!evt?.hs?.length) {
							return false;
						}
						const xingyeCards = player.getCards("h", c => c.hasGaintag("diy_jhbf_xingye"));
						const xingyeSuits = new Set(xingyeCards.map(c => get.suit(c)).filter(Boolean));
						if (xingyeSuits.size === 0) {
							return false;
						}
						return evt.hs.some(c => {
							const suit = get.suit(c);
							return Boolean(suit) && !xingyeSuits.has(suit) && !player.hasCards("h", hc => get.suit(hc) === suit);
						});
					},
					async cost(event, trigger, player) {
						const x = new Set(player.getCards("h", c => c.hasGaintag("diy_jhbf_xingye")).map(c => get.suit(c)).filter(Boolean)).size;
						if (x <= 0) {
							return;
						}
						event.result = await player
							.chooseTarget({
								prompt: `兴邦：选择至多${x}名其他角色，你与这些角色各摸一张牌（随后不能使用“兴业”牌直至失去之）`,
								selectTarget: [1, x],
								filterTarget: lib.filter.notMe,
								ai(target) {
									return get.attitude(player, target);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const list = [player, ...event.targets].sortBySeat();
						await game.asyncDraw(list);
						if (player.hasCards("h", c => c.hasGaintag("diy_jhbf_xingye"))) {
							player.addSkill("diy_jhbf_xingbang_lock");
						}
					},
				},
				lock: {
					charlotte: true,
					mod: {
						cardEnabled(card) {
							if (card.hasGaintag("diy_jhbf_xingye")) {
								return false;
							}
						},
					},
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					silent: true,
					filter(event, player) {
						return !player.hasCards("h", c => c.hasGaintag("diy_jhbf_xingye"));
					},
					async content(event, trigger, player) {
						player.removeSkill("diy_jhbf_xingbang_lock");
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player(player) {
						const shownSuits = new Set(player.getCards("h", c => c.hasGaintag("diy_jhbf_xingye")).map(c => get.suit(c))).size;
						return shownSuits < 2 && player.countCards("h") >= 3 ? 1 : 0;
					},
				},
				threaten: 1.6,
			},
		},
		diy_jhbf_guzheng: {
			audio: "guzheng",
			forced: true,
			trigger: {
				global: ["loseAfter", "cardsDiscardAfter", "loseAsyncAfter"],
			},
			group: ["diy_jhbf_guzheng_clear"],
			filter(event, player) {
				if (event.getParent("diy_jhbf_guzheng")?.name === "diy_jhbf_guzheng") {
					return false;
				}
				const cards: Card[] = (event.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
				if (!cards.length) {
					return false;
				}
				const prev = player.storage.diy_jhbf_guzheng_count ?? 0;
				const next = prev + cards.length;
				player.storage.diy_jhbf_guzheng_count = next;
				const times = Math.floor(next / 3) - Math.floor(prev / 3);
				if (times > 0) {
					event.diy_guzheng_times = times;
					return true;
				}
				return false;
			},
			async content(event, trigger, player) {
				const times = trigger.diy_guzheng_times || 1;
				for (let t = 0; t < times; t++) {
					if (!player.isIn()) {
						break;
					}
					const { control } = await player
						.chooseControl(["摸牌", "弃牌", "跳过"])
						.set("prompt", "固政：你可以摸或弃置至多两张牌")
						.set("ai", () => (player.countCards("h") <= 3 ? "摸牌" : "跳过"))
						.forResult();
					if (control === "摸牌") {
						const numRes = await player
							.chooseControl(["1", "2"])
							.set("prompt", "固政：选择摸牌数")
							.set("ai", () => "2")
							.forResult();
						await player.draw(Number(numRes.control || "1"));
					} else if (control === "弃牌" && player.hasCards("he")) {
						await player.chooseToDiscard({
							prompt: "固政：弃置至多两张牌",
							position: "he",
							selectCard: [1, 2],
							ai(card) {
								return 6 - get.value(card);
							},
						});
					}
					const { bool, targets } = await player
						.chooseTarget({
							prompt: "固政：令一名角色将手牌数调整至与你相同（多弃少摸）",
							forced: true,
							ai(target) {
								const diff = player.countCards("h") - target.countCards("h");
								return diff * get.attitude(player, target);
							},
						})
						.forResult();
					if (!bool || !targets?.length) {
						continue;
					}
					const target = targets[0];
					const diff = target.countCards("h") - player.countCards("h");
					const discardedByGuzheng: Card[] = [];
					if (diff > 0) {
						const dRes = await target
							.chooseToDiscard({
								prompt: `固政：弃置${diff}张手牌使手牌数与${get.translation(player)}相同`,
								position: "h",
								selectCard: diff,
								forced: true,
								ai(card) {
									return 6 - get.value(card);
								},
							})
							.forResult();
						if (dRes.bool && dRes.cards?.length) {
							discardedByGuzheng.addArray(dRes.cards);
						}
					} else if (diff < 0) {
						await target.draw(-diff);
					}
					const x = new Set(player.getCards("h", c => c.hasGaintag("diy_jhbf_xingye")).map(c => get.suit(c)).filter(Boolean)).size;
					let used = 0;
					while (used < x && player.isIn()) {
						const usable = discardedByGuzheng.filter(c => get.position(c, true) === "d" && player.hasUseTarget(c, false));
						if (!usable.length) {
							break;
						}
						const uRes = await player
							.chooseCardButton({
								prompt: `固政：你可以使用因【固政】弃置的牌（还可使 ${x - used} 张）`,
								cards: usable,
								selectButton: 1,
								ai(button) {
									return player.getUseValue(button.link);
								},
							})
							.forResult();
						if (!uRes.bool || !uRes.links?.length) {
							break;
						}
						const picked: Card = uRes.links[0];
						used++;
						await player.chooseUseTarget({
							card: picked,
							cards: [picked],
							addCount: false,
						});
					}
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_jhbf_guzheng_count = 0;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
	},
	translate: {
		diy_jhbf_mou_zhugeliang: "谋诸葛亮",
		diy_jhbf_xianji: "先机",
		diy_jhbf_xianji_info:
			"每轮限一次，一名角色的判定阶段开始时，若其判定区有牌，你可以观看牌堆顶X张牌，并可用手牌替换其中任意张牌（X为你判定区的牌数，至少为1）。若该角色为你，你重置此技能。",
		diy_jhbf_daoli: "蹈厉",
		diy_jhbf_daoli_info:
			"锁定技，每回合你使用每种类型（基本/锦囊/装备）的一张牌结算完成后，若你判定区没有此花色的牌，你将此牌当一张判定区尚没有的延时锦囊牌对自己使用，然后观看牌堆顶2X张牌，获得其中X种花色不同的牌各一张，其余以任意顺序置于牌堆顶或牌堆底（X为你判定区的花色数）。每回合结束时，你从牌堆底检索缺失花色将手牌花色数补齐至四。",
		diy_jhbf_weicheng: "围城",
		diy_jhbf_weicheng_info:
			"限定技，结束阶段，你可以亮出牌堆顶四张牌并选择一名距离为1的角色，对其依次使用其中的【杀】；若其因此进入濒死状态，你防止使其进入濒死的伤害并终止本技能剩余【杀】的结算。",
		diy_jhbf_feiyi: "费祎",
		diy_jhbf_huawei: "化危",
		diy_jhbf_huawei_info: "每回合限两次，当你需要使用或打出牌时，若你手中没有能使用或打出的牌，你可以重铸自己任意张牌。",
		diy_jhbf_xingbang: "兴邦",
		diy_jhbf_xingbang_info:
			"出牌阶段，你可以展示一张手牌并为其添加“兴业”标记。你失去一种花色的最后一张手牌时，若此花色未添加“兴业”标记，你可与至多X名其他角色各摸一张牌，然后你不能使用持有“兴业”标记的牌直至失去这些牌（X为你当前手牌中展示的花色数）。",
		diy_jhbf_guzheng: "固政",
		diy_jhbf_guzheng_info:
			"锁定技，每回合进入弃牌堆的牌数每达到3的倍数时，你可以摸或弃置至多两张牌，令一名角色将手牌数调整至与你相同（多弃少摸），然后你可以使用至多X张因【固政】弃置的牌（X为你当前手牌中展示的花色数）。",
		diy_jhbf_xingye: "兴业",
	},
};
