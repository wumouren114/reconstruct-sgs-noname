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
		diy_jhbf_jiangwei: {
			sex: "male",
			group: "shu",
			hp: 4,
			maxHp: 5,
			skills: ["diy_jhbf_tiaoxin", "diy_jhbf_nilin", "diy_jhbf_huitian"],
			img: "extension/reconstruct_sgs/image/character/diy_jhbf_jiangwei.webp",
		},
		diy_jhbf_masu: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_jhbf_tanbing", "diy_jhbf_tongkuo"],
			img: "extension/reconstruct_sgs/image/character/diy_jhbf_masu.webp",
		},
		diy_jhbf_mouweiyan: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_jhbf_juming", "diy_jhbf_mouduan"],
			img: "extension/reconstruct_sgs/image/character/diy_jhbf_mouweiyan.webp",
		},
	},
	characterTitle: {
		diy_jhbf_mou_zhugeliang: "鞠躬尽瘁",
		diy_jhbf_feiyi: "宽济清和",
		diy_jhbf_jiangwei: "麟志回天",
		diy_jhbf_masu: "好论军计",
		diy_jhbf_mouweiyan: "焚道孤锋",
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
					const judgeCards = trigger.player.getCards("j");
					const isFriend = trigger.player === player || get.attitude(player, trigger.player) > 0;
					const isSafe = (c: Card, jName: string): boolean => {
						const suit = get.suit(c);
						const num = get.number(c);
						if (jName === "lebu") {
							return suit === "heart";
						}
						if (jName === "bingliang") {
							return suit === "club";
						}
						if (jName === "shandian") {
							return !(suit === "spade" && num >= 2 && num <= 9);
						}
						return true;
					};
					// 按判定顺序（LIFO：队尾先判）计算每张牌堆顶牌是否需要替换及目标安全/不安全条件
					const handCardsAll = player.getCards("h");
					const slotNeeds = topCards.map((tc, idx) => {
						const jc = judgeCards[judgeCards.length - 1 - idx];
						if (!jc) {
							return { jcName: "", needSwap: false, wantSafe: true };
						}
						const jName = jc.viewAs || jc.name;
						const currentlyGood = isFriend ? isSafe(tc, jName) : !isSafe(tc, jName);
						const hasFix = handCardsAll.some(hc => (isFriend ? isSafe(hc, jName) : !isSafe(hc, jName)));
						return {
							jcName: jName,
							needSwap: !currentlyGood && hasFix,
							keepFixed: currentlyGood,
							wantSafe: isFriend,
						};
					});

					const { bool, links } = (await player
						.chooseCardButton({
							prompt: `先机：选择至多${Math.min(topCards.length, player.countCards("h"))}张牌堆顶牌用手牌替换`,
							cards: topCards,
							select: [1, Math.min(topCards.length, player.countCards("h"))],
							ai(button) {
								const idx = topCards.indexOf(button.link);
								const slot = slotNeeds[idx];
								if (slot?.needSwap) {
									return 50;
								}
								if (slot?.keepFixed) {
									return -50;
								}
								return get.value(button.link, player) - 6;
							},
						})
						.forResult()) ?? {};
					if (bool && links?.length) {
						const toTake: Card[] = links.slice();
						const targetSlots = toTake.map(c => slotNeeds[topCards.indexOf(c)]);
						const handRes = await player
							.chooseCard({
								prompt: `先机：选择${toTake.length}张手牌替换所选的牌堆顶牌`,
								position: "h",
								selectCard: toTake.length,
								forced: true,
								ai(card) {
									const pickIdx = ui.selected.cards.length;
									const slot = targetSlots[pickIdx] || targetSlots[0];
									if (slot?.jcName) {
										const good = slot.wantSafe ? isSafe(card, slot.jcName) : !isSafe(card, slot.jcName);
										if (good) {
											return 50 - get.value(card);
										}
										return -20 - get.value(card);
									}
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
							const { control } = (await player
								.chooseControl(availableDelays)
								.set("prompt", "蹈厉：选择一种判定区尚没有的延时锦囊牌对自己使用")
								.set("ai", () => {
									// 优先贴闪电（85%安全），次选兵粮寸断（回合末能补四花色不怕跳过摸牌），最后才贴乐不思蜀
									if (availableDelays.includes("shandian")) {
										return "shandian";
									}
									if (availableDelays.includes("bingliang")) {
										return "bingliang";
									}
									return availableDelays[0];
								})
								.forResult()) ?? {};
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
						const { bool, links } = (await player
							.chooseCardButton({
								prompt: `蹈厉：可获得其中至多${x}张花色各不相同的牌`,
								cards: topCards,
								select: [1, x],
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
									const c: Card = button.link;
									const suit = get.suit(c);
									let bonus = 0;
									if (player.hasJudge("lebu") && suit === "heart" && !player.hasCards("h", { suit: "heart" })) {
										bonus += 8;
									}
									if (player.hasJudge("bingliang") && suit === "club" && !player.hasCards("h", { suit: "club" })) {
										bonus += 6;
									}
									return get.value(c, player) + bonus;
								},
							})
							.forResult()) ?? {};
						const gained: Card[] = bool && links?.length ? links.slice() : [];
						if (gained.length) {
							await player.gain({
								cards: gained,
								animate: "gain2",
							});
						}
						const rest = topCards.filter(c => !gained.includes(c) && get.position(c, true) === "o");
						if (rest.length) {
							const { bool: gBool, moved } = (await player
								.chooseToGuanxing(rest)
								.set("prompt", "蹈厉：将剩余牌以任意顺序置于牌堆顶或牌堆底")
								.forResult()) ?? {};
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
						if (!missing.length) {
							return;
						}
						const pile = Array.from(ui.cardPile.childNodes) as Card[];
						const candidates = pile.filter(c => missing.includes(get.suit(c)));
						if (!candidates.length) {
							return;
						}
						const picked = candidates[Math.floor(Math.random() * candidates.length)];
						await player.gain({
							cards: [picked],
							animate: "draw",
						});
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
				// 判断本批次进入弃牌堆的牌中是否包含费祎自己的牌
				const ownLost =
					event.player === player ||
					(typeof event.getl === "function" && Boolean(event.getl(player)?.cards?.length));
				if (ownLost) {
					player.storage.diy_jhbf_guzheng_has_own = true;
				}
				const prev = player.storage.diy_jhbf_guzheng_count ?? 0;
				const next = prev + cards.length;
				player.storage.diy_jhbf_guzheng_count = next;
				const times = Math.floor(next / 7) - Math.floor(prev / 7);
				if (times > 0 && player.storage.diy_jhbf_guzheng_has_own) {
					player.storage.diy_jhbf_guzheng_has_own = false;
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
					const { control } = (await player
						.chooseControl(["摸牌", "弃牌", "跳过"])
						.set("prompt", "固政：你可以摸或弃置至多两张牌")
						.set("ai", () => (player.countCards("h") <= 3 ? "摸牌" : "跳过"))
						.forResult()) ?? {};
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
					const { bool, targets } = (await player
						.chooseTarget({
							prompt: "固政：令一名角色将手牌数调整至与你相同（多弃少摸）",
							forced: true,
							ai(target) {
								const diff = player.countCards("h") - target.countCards("h");
								return diff * get.attitude(player, target);
							},
						})
						.forResult()) ?? {};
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
								select: 1,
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
						player.storage.diy_jhbf_guzheng_has_own = false;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 姜维 =================
		diy_jhbf_tiaoxin: {
			audio: "tiaoxin",
			enable: "phaseUse",
			usable: 1,
			multitarget: true,
			multiline: true,
			filterTarget: lib.filter.notMe,
			selectTarget() {
				return [1, Math.max(1, get.player().getDamagedHp())];
			},
			async content(event, trigger, player) {
				const targets: Player[] = event.targets.slice().sortBySeat(player);
				for (const target of targets) {
					if (!player.isAlive() || !player.isIn() || !target.isAlive() || !target.isIn()) {
						continue;
					}
					const beforeDmg = player.getHistory("damage").length;
					let usedSha = false;
					if (target.inRange(player)) {
						const useRes = await target
							.chooseToUse({
								prompt: `挑衅：你可以对${get.translation(player)}使用一张【杀】，否则其摸一张牌且可弃置你一张牌`,
								filterCard: { name: "sha" },
								filterTarget(card, p, t) {
									return t === player && p.canUse(card, t, false);
								},
								addCount: false,
								targetRequired: true,
							})
							.forResult();
						usedSha = Boolean(useRes?.bool);
					}
					if (!player.isAlive() || !player.isIn()) {
						return;
					}
					if (!usedSha) {
						await player.draw(1);
					}
					const dealtDamage = player.getHistory("damage").length > beforeDmg;
					if (!dealtDamage && player.isAlive() && target.isAlive() && target.countCards("he") > 0) {
						await player.discardPlayerCard({
							target,
							position: "he",
							forced: false,
							prompt: `挑衅：你可以弃置${get.translation(target)}一张牌（可取消）`,
						});
					}
				}
			},
			ai: {
				order: 4,
				result: {
					target(player, target) {
						const att = get.attitude(player, target);
						if (att < 0) {
							return -2;
						}
						// 攻击范围够不到姜维的队友可安全白嫖摸1牌且取消弃牌
						if (att > 0 && !target.inRange(player)) {
							return 1;
						}
						return 0;
					},
				},
				threaten: 1.8,
			},
		},
		diy_jhbf_nilin: {
			audio: "guanxing",
			forced: true,
			group: ["diy_jhbf_nilin_begin", "diy_jhbf_nilin_end"],
			subSkill: {
				begin: {
					audio: "guanxing",
					trigger: {
						player: "phaseZhunbeiBegin",
					},
					forced: true,
					async content(event, trigger, player) {
						await player.loseHp(1);
						if (!player.isAlive() || !player.isIn()) {
							return;
						}
						const x = Math.max(1, player.getDamagedHp());
						const topCards = get.cards(2 * x);
						if (!topCards.length) {
							return;
						}
						await game.cardsGotoOrdering(topCards);
						const gRes = await player
							.chooseToGuanxing(topCards)
							.set("prompt", `逆鳞：观看牌堆顶${topCards.length}张牌，将任意张置于牌堆顶或牌堆底`)
							.forResult();
						if (gRes?.bool && gRes.moved) {
							for (let i = gRes.moved[0].length - 1; i >= 0; i--) {
								ui.cardPile.insertBefore(gRes.moved[0][i], ui.cardPile.firstChild);
							}
							for (const c of gRes.moved[1]) {
								ui.cardPile.appendChild(c);
							}
						} else {
							for (let i = topCards.length - 1; i >= 0; i--) {
								ui.cardPile.insertBefore(topCards[i], ui.cardPile.firstChild);
							}
						}
						game.updateRoundNumber();
					},
				},
				end: {
					audio: "guanxing",
					trigger: {
						player: "phaseJieshuBegin",
					},
					forced: true,
					filter(event, player) {
						return !player.storage.diy_jhbf_huitian_used;
					},
					async content(event, trigger, player) {
						const bottom = get.bottomCards(2);
						if (bottom.length) {
							await player.gain({
								cards: bottom,
								animate: "gain2",
							});
						}
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_jhbf_nilin_ex: {
			audio: "guanxing",
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			check(event, player) {
				// 修改后 1 血绝不自杀；仅在体力 >= 2 且需要控牌时才发动
				return player.hp >= 2 && player.countCards("h") <= 3;
			},
			prompt2(event, player) {
				const nextX = Math.max(1, player.getDamagedHp() + 1);
				return `失去1点体力，然后观看牌堆顶${2 * nextX}张牌并置于牌堆顶或牌堆底`;
			},
			async content(event, trigger, player) {
				await player.loseHp(1);
				if (!player.isAlive() || !player.isIn()) {
					return;
				}
				const x = Math.max(1, player.getDamagedHp());
				const topCards = get.cards(2 * x);
				if (!topCards.length) {
					return;
				}
				await game.cardsGotoOrdering(topCards);
				const gRes = await player
					.chooseToGuanxing(topCards)
					.set("prompt", `逆鳞：观看牌堆顶${topCards.length}张牌，将任意张置于牌堆顶或牌堆底`)
					.forResult();
				if (gRes?.bool && gRes.moved) {
					for (let i = gRes.moved[0].length - 1; i >= 0; i--) {
						ui.cardPile.insertBefore(gRes.moved[0][i], ui.cardPile.firstChild);
					}
					for (const c of gRes.moved[1]) {
						ui.cardPile.appendChild(c);
					}
				} else {
					for (let i = topCards.length - 1; i >= 0; i--) {
						ui.cardPile.insertBefore(topCards[i], ui.cardPile.firstChild);
					}
				}
				game.updateRoundNumber();
			},
			ai: {
				threaten: 1.6,
			},
		},
		diy_jhbf_huitian: {
			audio: "zhiji",
			limited: true,
			skillAnimation: true,
			animationColor: "wood",
			derivation: ["diy_jhbf_nilin_ex"],
			trigger: {
				player: "dying",
			},
			check() {
				return true;
			},
			prompt2: "限定技：减1点体力上限并回复2点体力，然后修改【逆鳞】",
			async content(event, trigger, player) {
				player.awakenSkill("diy_jhbf_huitian");
				await player.loseMaxHp(1);
				await player.recover(2);
				player.storage.diy_jhbf_huitian_used = true;
				if (player.hasSkill("diy_jhbf_nilin")) {
					await player.removeSkills(["diy_jhbf_nilin"]);
					await player.addSkills(["diy_jhbf_nilin_ex"]);
				}
			},
			ai: {
				threaten: 1.8,
			},
		},
		// ================= 马谡 =================
		diy_jhbf_tanbing: {
			audio: "sanyao",
			enable: "phaseUse",
			position: "h",
			selectCard: [1, Infinity],
			filterCard(card) {
				return Boolean(get.tag(card, "damage"));
			},
			filter(event, player) {
				return player.hasCards("h", c => Boolean(get.tag(c, "damage")));
			},
			discard: false,
			lose: false,
			delay: false,
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
			},
			check(card) {
				const player = get.player();
				// 每次放 1 张，精准依次踩奇偶节点（0->1摸2，1->2白嫖杀，2->3攒够觉醒）
				if (ui.selected.cards.length >= 1) {
					return 0;
				}
				const count = player.getExpansions("diy_jhbf_tanbing").length;
				const oddUsed = Boolean(player.storage.diy_jhbf_tanbing_odd_used);
				const evenUsed = Boolean(player.storage.diy_jhbf_tanbing_even_used);
				const nextCount = count + 1;
				const willTriggerOdd = nextCount % 2 === 1 && !oddUsed;
				const willTriggerEven = nextCount % 2 === 0 && !evenUsed;
				const needAwaken = !player.storage.diy_jhbf_tongkuo_awakened && count < 3;
				if (willTriggerOdd) {
					return 10 - get.value(card, player);
				}
				if (willTriggerEven) {
					return 8.5 - get.value(card, player);
				}
				if (needAwaken) {
					return 7.5 - get.value(card, player);
				}
				// 觉醒后若兵论偏少（<2），适度补充弹药
				if (player.storage.diy_jhbf_tongkuo_awakened && count < 2) {
					return 6.5 - get.value(card, player);
				}
				return 0;
			},
			async content(event, trigger, player) {
				const next = player.addToExpansion(event.cards, player, "give");
				next.gaintag.add("diy_jhbf_tanbing");
				await next;
			},
			group: ["diy_jhbf_tanbing_change", "diy_jhbf_tanbing_clear"],
			subSkill: {
				change: {
					trigger: {
						player: ["addToExpansionAfter", "loseAfter"],
						global: ["loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						let touched = false;
						if (event.name === "addToExpansion") {
							touched = Boolean(event.gaintag?.includes("diy_jhbf_tanbing") && event.cards?.length);
						} else {
							const evt = event.getl(player);
							if (evt?.xs?.length) {
								const map = evt.gaintag_map ?? {};
								touched = evt.xs.some((c: Card) => map[c.cardid]?.includes("diy_jhbf_tanbing"));
							}
						}
						if (!touched) {
							return false;
						}
						const count = player.getExpansions("diy_jhbf_tanbing").length;
						if (count % 2 === 1) {
							return !player.storage.diy_jhbf_tanbing_odd_used;
						}
						return !player.storage.diy_jhbf_tanbing_even_used;
					},
					async content(event, trigger, player) {
						const count = player.getExpansions("diy_jhbf_tanbing").length;
						if (count % 2 === 1) {
							if (player.storage.diy_jhbf_tanbing_odd_used) {
								return;
							}
							player.storage.diy_jhbf_tanbing_odd_used = true;
							await player.draw(2);
						} else {
							if (player.storage.diy_jhbf_tanbing_even_used) {
								return;
							}
							player.storage.diy_jhbf_tanbing_even_used = true;
							const shaCard = { name: "sha", isCard: true };
							if (player.hasUseTarget(shaCard, false, false)) {
								await player.chooseUseTarget({
									card: shaCard,
									addCount: false,
									nodistance: true,
									forced: false,
									prompt: "谈兵：你可以视为使用一张无距离和次数限制的【杀】",
								});
							}
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_jhbf_tanbing_odd_used;
						delete player.storage.diy_jhbf_tanbing_even_used;
					},
				},
			},
			ai: {
				order: 7.5,
				result: {
					player: 1,
				},
			},
		},
		diy_jhbf_tongkuo: {
			audio: "zhiman",
			juexingji: true,
			skillAnimation: true,
			animationColor: "wood",
			derivation: "diy_jhbf_mouce",
			trigger: {
				player: "phaseJieshuBegin",
			},
			filter(event, player) {
				return player.getExpansions("diy_jhbf_tanbing").length >= 3;
			},
			async content(event, trigger, player) {
				player.awakenSkill("diy_jhbf_tongkuo");
				player.storage.diy_jhbf_tongkuo_awakened = true;
				await player.loseMaxHp(1);
				await player.draw(2);
				await player.recover(1);
				await player.addSkills(["diy_jhbf_mouce"]);
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_jhbf_mouce: {
			audio: "xinzhan",
			enable: ["chooseToUse"],
			filter(event, player) {
				if (!player.getExpansions("diy_jhbf_tanbing").length) {
					return false;
				}
				const basicUsed = Boolean(player.storage.diy_jhbf_mouce_basic_used);
				const trickUsed = Boolean(player.storage.diy_jhbf_mouce_trick_used);
				if (basicUsed && trickUsed) {
					return false;
				}
				for (const name of lib.inpile) {
					const t = get.type(name);
					if (t === "basic" && !basicUsed && event.filterCard({ name, isCard: true }, player, event)) {
						return true;
					}
					if (t === "trick" && !trickUsed && event.filterCard({ name, isCard: true }, player, event)) {
						return true;
					}
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const basicUsed = Boolean(player.storage.diy_jhbf_mouce_basic_used);
					const trickUsed = Boolean(player.storage.diy_jhbf_mouce_trick_used);
					const list: [string, string, string][] = [];
					for (const name of lib.inpile) {
						const t = get.type(name);
						if (t === "basic" && !basicUsed && event.filterCard({ name, isCard: true }, player, event)) {
							list.push(["basic", "", name]);
						} else if (t === "trick" && !trickUsed && event.filterCard({ name, isCard: true }, player, event)) {
							list.push(["trick", "", name]);
						}
					}
					return ui.create.dialog("谋策：移去一张“兵论”，视为使用一张基本牌或普通锦囊牌", [list, "vcard"]);
				},
				check(button) {
					const player = get.player();
					const name: string = button.link[2];
					const val = player.getUseValue({ name, isCard: true });
					if (val <= 0) {
						return 0;
					}
					let bonus = 0;
					if (["wuzhong", "shunshou", "guohe", "tao", "shan", "wuxie", "nanman", "wanjian"].includes(name)) {
						bonus += 3;
					}
					return val + bonus;
				},
				backup(links) {
					const cardType: string = links[0][0];
					const cardName: string = links[0][2];
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: cardName, isCard: true },
						async precontent(event, trigger, player) {
							if (cardType === "basic") {
								player.storage.diy_jhbf_mouce_basic_used = true;
							} else {
								player.storage.diy_jhbf_mouce_trick_used = true;
							}
							const expansions = player.getExpansions("diy_jhbf_tanbing");
							if (!expansions.length) {
								return;
							}
							let picked: Card = expansions[0];
							if (expansions.length > 1) {
								const res = await player
									.chooseCardButton({
										prompt: `谋策：选择移去一张“兵论”，视为使用【${get.translation(cardName)}】`,
										cards: expansions,
										forced: true,
										ai(button) {
											return 10 - get.value(button.link, player);
										},
									})
									.forResult();
								if (res?.bool && res.links?.length) {
									picked = res.links[0];
								}
							}
							await player.loseToDiscardpile(picked);
							if (
								player.storage.diy_jhbf_mouce_basic_used &&
								player.storage.diy_jhbf_mouce_trick_used &&
								!player.storage.diy_jhbf_mouce_recast_used
							) {
								player.storage.diy_jhbf_mouce_recast_pending = true;
							}
						},
					};
				},
				prompt(links) {
					return `谋策：选择【${get.translation(links[0][2])}】的目标`;
				},
			},
			hiddenCard(player, name) {
				if (!player.getExpansions("diy_jhbf_tanbing").length) {
					return false;
				}
				const t = get.type(name);
				if (t === "basic") {
					return !player.storage.diy_jhbf_mouce_basic_used && lib.inpile.includes(name);
				}
				if (t === "trick") {
					return !player.storage.diy_jhbf_mouce_trick_used && lib.inpile.includes(name);
				}
				return false;
			},
			group: ["diy_jhbf_mouce_recast", "diy_jhbf_mouce_clear"],
			subSkill: {
				recast: {
					trigger: {
						player: "useCardAfter",
					},
					direct: true,
					filter(event, player) {
						return (
							Boolean(player.storage.diy_jhbf_mouce_recast_pending) &&
							!player.storage.diy_jhbf_mouce_recast_used &&
							player.countCards("he") > 0
						);
					},
					async content(event, trigger, player) {
						delete player.storage.diy_jhbf_mouce_recast_pending;
						player.storage.diy_jhbf_mouce_recast_used = true;
						const res = await player
							.chooseCard({
								prompt: "谋策：本回合两项均已发动，你可以重铸任意张牌",
								position: "he",
								selectCard: [1, Infinity],
								ai(card) {
									if (get.position(card) === "e") {
										return 0;
									}
									return 6 - get.value(card, player);
								},
							})
							.forResult();
						if (res?.bool && res.cards?.length) {
							player.logSkill("diy_jhbf_mouce");
							await player.recast(res.cards);
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_jhbf_mouce_basic_used;
						delete player.storage.diy_jhbf_mouce_trick_used;
						delete player.storage.diy_jhbf_mouce_recast_used;
						delete player.storage.diy_jhbf_mouce_recast_pending;
					},
				},
			},
			ai: {
				order: 6,
				save: true,
				respondShan: true,
				result: {
					player: 1,
				},
				threaten: 1.9,
			},
		},
		// ================= 谋魏延 =================
		diy_jhbf_juming: {
			audio: "kuanggu",
			trigger: {
				target: "useCardToTargeted",
			},
			direct: true,
			filter(event, player) {
				if (!event.player || event.player === player) {
					return false;
				}
				if (!event.targets || event.targets.length !== 1) {
					return false;
				}
				if (player.hasSkill("diy_jhbf_juming_disabled")) {
					return false;
				}
				const usedCount = player.storage.diy_jhbf_juming_count ?? 0;
				return usedCount < player.hp;
			},
			async content(event, trigger, player) {
				const source: Player = trigger.player;
				const nextCount = (player.storage.diy_jhbf_juming_count ?? 0) + 1;
				const canOpt2 = player.countCards("he") > 0 && get.type(trigger.card) !== "equip";
				const isEnemy = get.attitude(player, source) < 0;
				const isThreat =
					get.tag(trigger.card, "damage") > 0 ||
					["guohe", "shunshou", "juedou", "huogong", "lebu", "bingliang"].includes(trigger.card.name);

				let choice = "";
				if (!canOpt2) {
					const res =
						(await player
							.chooseBool(`拒命：是否摸${nextCount}张牌？`)
							.set("ai", () => true)
							.forResult()) ?? {};
					if (res.bool) {
						choice = "opt1";
					}
				} else {
					const opt1 = `1.摸${nextCount}张牌`;
					const opt2 = `2.弃1张牌，结算后反手视为使用【${get.translation(trigger.card.name)}】`;
					const opt3 = "3.失去1点体力，两项均选择";
					const res =
						(await player
							.chooseControl([opt1, opt2, opt3, "cancel2"])
							.set("prompt", `拒命（本回合第${nextCount}次）：选择一项执行`)
							.set("ai", () => {
								// 队友良性单指牌只选①摸牌，绝不反手打队友
								if (!isEnemy) {
									return opt1;
								}
								if (isThreat) {
									if (player.hp >= 3 && nextCount <= player.hp - 1) {
										return opt3;
									}
									if (player.countCards("he") >= 2 && (source.hp <= 2 || nextCount === 1)) {
										return opt2;
									}
								}
								return opt1;
							})
							.forResult()) ?? {};
					if (res.control === opt1) {
						choice = "opt1";
					} else if (res.control === opt2) {
						choice = "opt2";
					} else if (res.control === opt3) {
						choice = "opt3";
					}
				}

				if (!choice) {
					return;
				}
				player.logSkill("diy_jhbf_juming", source);
				player.storage.diy_jhbf_juming_count = nextCount;

				if (choice === "opt3") {
					await player.loseHp(1);
				}
				if ((choice === "opt1" || choice === "opt3") && player.isIn()) {
					await player.draw(nextCount);
				}
				if ((choice === "opt2" || choice === "opt3") && player.isIn() && player.countDiscardableCards(player, "he") > 0) {
					const dRes =
						(await player
							.chooseToDiscard({
								prompt: `拒命：弃置一张牌，此牌结算完毕后视为对${get.translation(source)}使用【${get.translation(trigger.card.name)}】`,
								position: "he",
								selectCard: 1,
								forced: true,
								ai(card) {
									return 6.5 - get.value(card, player);
								},
							})
							.forResult()) ?? {};
					if (dRes.bool && player.isIn()) {
						const parentUse = trigger.getParent("useCard", true, true);
						if (parentUse) {
							if (!Array.isArray(player.storage.diy_jhbf_juming_pending)) {
								player.storage.diy_jhbf_juming_pending = [];
							}
							player.storage.diy_jhbf_juming_pending.push({
								parentUse,
								source,
								cardName: trigger.card.name,
								cardNature: trigger.card.nature,
							});
						}
					}
				}
				if (player.isIn() && (player.storage.diy_jhbf_juming_count ?? 0) > player.hp) {
					player.addTempSkill("diy_jhbf_juming_disabled");
				}
			},
			group: ["diy_jhbf_juming_retaliate", "diy_jhbf_juming_clear"],
			subSkill: {
				retaliate: {
					trigger: {
						global: "useCardAfter",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						const list: any[] = player.storage.diy_jhbf_juming_pending ?? [];
						return list.some(item => item.parentUse === event);
					},
					async content(event, trigger, player) {
						const list: any[] = player.storage.diy_jhbf_juming_pending ?? [];
						const matched = list.filter(item => item.parentUse === trigger);
						player.storage.diy_jhbf_juming_pending = list.filter(item => item.parentUse !== trigger);
						for (const item of matched) {
							if (!player.isIn() || !item.source?.isIn()) {
								continue;
							}
							const vcard = {
								name: item.cardName,
								nature: item.cardNature,
								isCard: true,
							};
							if (player.canUse(vcard, item.source, false, false)) {
								await player.useCard(vcard, item.source, false);
							}
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_jhbf_juming_count = 0;
						player.storage.diy_jhbf_juming_pending = [];
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_jhbf_juming_disabled: {
			charlotte: true,
			mark: true,
			marktext: "拒",
			intro: {
				content: "本回合【拒命】已失效",
			},
		},
		diy_jhbf_mouduan: {
			audio: "qimou",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return game.hasPlayer(t => t !== player && t.countCards("h") > 0);
			},
			filterTarget(card, player, target) {
				return target !== player && target.countCards("h") > 0;
			},
			async content(event, trigger, player) {
				const target: Player = event.target;
				await player.draw(1);
				let weiyanLose = 0;
				let targetLose = 0;
				for (let i = 0; i < 3; i++) {
					if (!player.isIn() || !target.isIn() || !player.canCompare(target)) {
						break;
					}
					if (i > 0) {
						const cont =
							(await player
								.chooseBool(
									`谋断：是否继续与${get.translation(target)}拼点？（当前没赢次数：你 ${weiyanLose} 次 / 对方 ${targetLose} 次）`
								)
								.set("ai", () => {
									const hs = player.getCards("h");
									const maxNum = Math.max(...hs.map(c => get.number(c, player) || 0), 0);
									if (targetLose > weiyanLose) {
										// 已领先：仅手里还有 >= 10 大点才追击扩围，否则见好就收防翻盘
										return maxNum >= 10;
									}
									if (weiyanLose > targetLose) {
										// 落后：有 >= 9 点牌拼一次尝试扳平止损
										return maxNum >= 9;
									}
									return maxNum >= 9;
								})
								.forResult()) ?? {};
						if (!cont.bool) {
							break;
						}
					}
					const res = (await player.chooseToCompare(target).forResult()) ?? {};
					if (res.cancelled) {
						break;
					}
					if (res.winner === player) {
						targetLose++;
					} else if (res.winner === target) {
						weiyanLose++;
					} else {
						weiyanLose++;
						targetLose++;
					}
				}
				if (weiyanLose === targetLose) {
					return;
				}
				const victim: Player = targetLose > weiyanLose ? target : player;
				const x = Math.max(weiyanLose, targetLose);
				if (!victim.isIn() || x <= 0) {
					return;
				}
				const attackers: Player[] = [];
				let cur = victim.getNext();
				while (cur && cur !== victim && attackers.length < x) {
					if (cur.isIn()) {
						attackers.push(cur);
					}
					cur = cur.getNext();
				}
				for (const attacker of attackers) {
					if (!attacker.isIn() || !victim.isIn()) {
						break;
					}
					attacker.addTempSkill("diy_jhbf_mouduan_unequip", "useCardAfter");
					const vcard = { name: "sha", isCard: true };
					if (attacker.canUse(vcard, victim, false, false)) {
						await attacker.useCard(vcard, victim, false);
					}
					attacker.removeSkill("diy_jhbf_mouduan_unequip");
				}
			},
			ai: {
				order: 7,
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						const maxNum = Math.max(...player.getCards("h").map(c => get.number(c, player) || 0), 0);
						if (maxNum < 9) {
							return 0;
						}
						return -2.5 - (target.hp <= 2 ? 1.5 : 0);
					},
				},
				threaten: 1.9,
			},
		},
		diy_jhbf_mouduan_unequip: {
			charlotte: true,
			ai: {
				unequip: true,
				skillTagFilter(player, tag, arg) {
					if (arg?.name !== "sha") {
						return false;
					}
				},
			},
		},
	},
	translate: {
		diy_jhbf_mou_zhugeliang: "谋诸葛亮",
		diy_jhbf_jiangwei: "姜维",
		diy_jhbf_masu: "马谡",
		diy_jhbf_mouweiyan: "谋魏延",
		diy_jhbf_juming: "拒命",
		diy_jhbf_juming_disabled: "拒命（失效）",
		diy_jhbf_juming_info:
			"当你成为其他角色使用牌的唯一目标后，你可以选择一项：①摸此技能本回合发动次数张牌；②弃置一张牌，此牌结算完毕后你视为对其使用一张同名牌；③失去1点体力，两项均选择。当本回合此技能发动次数超过你的当前体力值时，此技能本回合失效。",
		diy_jhbf_mouduan: "谋断",
		diy_jhbf_mouduan_info:
			"出牌阶段限一次，你可以选择一名其他角色并摸一张牌，然后与其进行至多三次拼点。拼点结束后，按座次从没赢次数较多角色的周围（下家起）开始，至多X名其他角色依次视为对其使用一张无视防具且无距离限制的【杀】（X为该角色本回合因“谋断”拼点没赢的次数；若双方没赢次数相同，则不触发出杀）。",
		diy_jhbf_tanbing: "谈兵",
		diy_jhbf_tanbing_info:
			"出牌阶段，你可以将任意张伤害牌置于武将牌上，称为“兵论”；每回合各限一次，当你的“兵论”数量变化后：若为奇数，你摸两张牌；若为偶数，你可以视为使用一张无距离和次数限制的【杀】。",
		diy_jhbf_tongkuo: "统括",
		diy_jhbf_tongkuo_info:
			"觉醒技，结束阶段，若你的“兵论”数不少于3，你减1点体力上限，摸两张牌并回复1点体力，然后获得技能【谋策】。",
		diy_jhbf_mouce: "谋策",
		diy_jhbf_mouce_info:
			"每回合各限一次，当你需要使用牌时，你可以移去一张“兵论”，视为使用一张基本牌或普通锦囊牌；若本回合此技能的两项均已发动，你可以重铸任意张牌。",
		diy_jhbf_tiaoxin: "挑衅",
		diy_jhbf_tiaoxin_info:
			"出牌阶段限一次，你可以令至多X名其他角色依次对你使用一张【杀】：每有一名角色未使用【杀】，你摸一张牌；若其未对你造成伤害，你可以弃置其一张牌。（X为你已损体力值，且至少为1）",
		diy_jhbf_nilin: "逆鳞",
		diy_jhbf_nilin_info:
			"锁定技，准备阶段，你失去1点体力，然后观看牌堆顶2X张牌并将其中任意张置于牌堆顶或牌堆底（X为你已损体力值，且至少为1）；结束阶段，你获得牌堆底两张牌。",
		diy_jhbf_nilin_ex: "逆鳞",
		diy_jhbf_nilin_ex_info:
			"准备阶段，你可以失去1点体力，然后观看牌堆顶2X张牌并将其中任意张置于牌堆顶或牌堆底（X为你已损体力值，且至少为1）。",
		diy_jhbf_huitian: "回天",
		diy_jhbf_huitian_info:
			"限定技，当你进入濒死状态时，你可以减1点体力上限并回复2点体力，然后修改【逆鳞】（不再为锁定技，且删去结束阶段获得牌堆底牌的效果）。",
		diy_jhbf_xianji: "先机",
		diy_jhbf_xianji_info:
			"每轮限一次，一名角色的判定阶段开始时，若其判定区有牌，你可以观看牌堆顶X张牌，并可用手牌替换其中任意张牌（X为你判定区的牌数，至少为1）。若该角色为你，你重置此技能。",
		diy_jhbf_daoli: "蹈厉",
		diy_jhbf_daoli_info:
			"锁定技，每回合你使用每种类型（基本/锦囊/装备）的一张牌结算完成后，若你判定区没有此花色的牌，你将此牌当一张判定区尚没有的延时锦囊牌对自己使用，然后观看牌堆顶2X张牌，获得其中X种花色不同的牌各一张，其余以任意顺序置于牌堆顶或牌堆底（X为你判定区的花色数）。每回合结束时，若你手牌花色不足四种，你从牌堆随机获得一张你手牌中没有的花色的牌。",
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
			"锁定技，每回合进入弃牌堆的牌数每达到7的倍数时，若其中包含你的牌，你可以摸或弃置至多两张牌，令一名角色将手牌数调整至与你相同（多弃少摸），然后你可以使用至多X张因【固政】弃置的牌（X为你当前手牌中展示的花色数）。",
		diy_jhbf_xingye: "兴业",
	},
};
