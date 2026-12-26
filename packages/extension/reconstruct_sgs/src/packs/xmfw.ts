import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

function ensureGongqiaoCard(): void {
	if (!lib.card.diy_xmfw_gongqiao_card) {
		lib.card.diy_xmfw_gongqiao_card = {
			type: "equip",
			subtype: "equip1",
			enable: false,
			fullskin: false,
			ai: {
				equipValue: 6,
			},
			cardPrompt(card) {
				const subtypes = get.subtypes(card);
				const slotStr = subtypes?.length ? subtypes.map((s: string) => `${get.translation(s)}栏`).join("、") : "装备栏";
				return `“工巧”牌，被置入了${slotStr}。离开马钧的区域后置入弃牌堆。`;
			},
		};
		lib.translate.diy_xmfw_gongqiao_card = "工巧";
		lib.translate.diy_xmfw_gongqiao_card_info = "“工巧”牌，离开马钧的区域后置入弃牌堆。";
		game.finishCard("diy_xmfw_gongqiao_card");
	}
}

function getEmptyEquipSlots(player: Player): string[] {
	const slots: string[] = [];
	for (let i = 1; i <= 5; i++) {
		const slot = `equip${i}`;
		if (player.hasEmptySlot(slot)) {
			slots.push(slot);
		}
	}
	return slots;
}

function hasGongqiaoInSlot(player: Player, slot: string): boolean {
	return player.getEquips(slot).some((c: Card) => c.storage?.diy_xmfw_gongqiao?.owner === player);
}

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
		diy_xmfw_zuoci: {
			sex: "male",
			group: "qun",
			hp: 2,
			skills: ["diy_huashen", "diy_xinsheng"],
			img: "extension/reconstruct_sgs/image/character/diy_xmfw_zuoci.webp",
		},
		diy_xmfw_majun: {
			sex: "male",
			group: "wei",
			hp: 3,
			skills: ["diy_xmfw_gongqiao", "diy_xmfw_jingyi", "diy_xmfw_jujiang"],
			img: "extension/reconstruct_sgs/image/character/diy_xmfw_majun.webp",
		},
	},
	characterTitle: {
		diy_xmfw_zhangling: "天师",
		diy_xmfw_zuoci: "玄化仙踪",
		diy_xmfw_majun: "巨巧天下",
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
				const { control } = (await player
					.chooseControl(controls)
					.set("prompt", "无为：选择一种花色，将该花色所有手牌当【无中生有】使用")
					.set("ai", () => {
						// 高手策略：先把能打出的红牌用完，再优先封掉手里只剩废牌的红桃/方片（封死敌方回合外闪/桃打伤害）或低价值花色
						let best = controls[0];
						let bestScore = -Infinity;
						for (const s of suits) {
							const sCards = handCards.filter(c => get.suit(c) === s);
							const spentVal = sCards.reduce((acc, c) => acc + get.value(c, player), 0);
							const usableLeft = sCards.filter(c => player.hasUseTarget(c) && player.getUseValue(c) > 0).length;
							let score = 13 - spentVal - usableLeft * 4;
							// 若红牌手里已无可用输出牌，封方片（禁闪）/红桃（禁桃）可配合后续摸牌与道转强杀敌方
							if (usableLeft === 0 && (s === "diamond" || s === "heart")) {
								score += 4;
							}
							if (score > bestScore) {
								bestScore = score;
								best = `${s}2`;
							}
						}
						return best;
					})
					.forResult()) ?? {};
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
				order: 2.5,
				result: {
					player(player) {
						const lockedSuits: string[] = player.storage.diy_xmfw_wuwei_suits ?? [];
						const handCards = player.getCards("h");
						const suits = Array.from(new Set(handCards.map(c => get.suit(c)).filter(s => Boolean(s) && !lockedSuits.includes(s))));
						if (!suits.length) {
							return 0;
						}
						let bestScore = -Infinity;
						for (const s of suits) {
							const sCards = handCards.filter(c => get.suit(c) === s);
							const spentVal = sCards.reduce((acc, c) => acc + get.value(c, player), 0);
							const usableLeft = sCards.filter(c => player.hasUseTarget(c) && player.getUseValue(c) > 0).length;
							let score = 13 - spentVal - usableLeft * 4;
							if (usableLeft === 0 && (s === "diamond" || s === "heart")) {
								score += 4;
							}
							if (score > bestScore) {
								bestScore = score;
							}
						}
						return bestScore > 0 ? 2 : 0;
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
					const base = player.getUseValue({ name: card.name, nature: card.nature, isCard: true });
					if (base <= 0) {
						return 0;
					}
					// 优先印本回合未用过的牌名，触发免费刷新【道转】连招
					const neverUsed = !player.hasHistory("useCard", evt => evt.card.name === card.name);
					return base + (neverUsed ? 4 : 0);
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
						const { control } = (await player
							.chooseControl(["置于牌堆顶", "置于牌堆底"])
							.set("prompt", `道转：将弃牌堆中的${get.translation(card)}置于牌堆顶或牌堆底（本次道转视为未发动过）`)
							.set("ai", () => (get.value(card, player) >= 6 ? "置于牌堆顶" : "置于牌堆底"))
							.forResult()) ?? {};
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

		// ================= 左慈 =================
		diy_huashen: {
			audio: "huashen",
			global: "diy_huashen_other",
			enable: "chooseToUse",
			marktext: "化",
			intro: {
				content(storage, player) {
					const cards: Card[] = player.storage.diy_huashen_cards ?? [];
					const wait = player.getExpansions("diy_huashen_wait");
					return `当前追踪化身牌：${cards.length}张${wait.length ? `（武将牌前暂存${wait.length}张，回合末收回）` : ""}`;
				},
			},
			mod: {
				ignoredHandcard(card, player) {
					if (card.storage?.diy_huashen?.owner === player) {
						return true;
					}
				},
			},
			filter(event, player) {
				const hsCards = player.getCards("h", c => c.storage?.diy_huashen?.owner === player);
				if (!hsCards.length) {
					return false;
				}
				const colors = new Set<string>(hsCards.map(c => c.storage.diy_huashen.color));
				const usedNames: string[] = player.storage.diy_huashen_used_names ?? [];
				const seen = new Set<string>();
				for (const entry of lib.card.list ?? []) {
					const [suit, , name, nature] = entry;
					const cColor = suit === "heart" || suit === "diamond" ? "red" : suit === "spade" || suit === "club" ? "black" : "";
					if (!cColor || !colors.has(cColor)) {
						continue;
					}
					if (cColor === "red" && (name === "jiu" || name === "nanman" || name === "jiedao" || nature === "thunder")) {
						continue;
					}
					if (cColor === "black" && (name === "tao" || name === "shan" || name === "wuzhong" || name === "huogong" || name === "taoyuan" || name === "wugu" || name === "wanjian" || nature === "fire")) {
						continue;
					}
					if (!lib.inpile.includes(name) || usedNames.includes(name)) {
						continue;
					}
					const info = lib.card[name];
					if (!info || (info.type !== "basic" && info.type !== "trick")) {
						continue;
					}
					const key = nature ? `${name}:${nature}` : name;
					if (seen.has(key)) {
						continue;
					}
					seen.add(key);
					const vcard = nature ? { name, nature, isCard: true } : { name, isCard: true };
					if (event.filterCard(vcard, player, event)) {
						return true;
					}
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const hsCards = player.getCards("h", c => c.storage?.diy_huashen?.owner === player);
					const colors = new Set<string>(hsCards.map(c => c.storage.diy_huashen.color));
					const usedNames: string[] = player.storage.diy_huashen_used_names ?? [];
					const list: [string, string, string, string?][] = [];
					const seen = new Set<string>();
					for (const entry of lib.card.list ?? []) {
						const [suit, , name, nature] = entry;
						const cColor = suit === "heart" || suit === "diamond" ? "red" : suit === "spade" || suit === "club" ? "black" : "";
						if (!cColor || !colors.has(cColor)) {
							continue;
						}
						if (!lib.inpile.includes(name) || usedNames.includes(name)) {
							continue;
						}
						const info = lib.card[name];
						if (!info || (info.type !== "basic" && info.type !== "trick")) {
							continue;
						}
						const key = nature ? `${name}:${nature}` : name;
						if (seen.has(key)) {
							continue;
						}
						seen.add(key);
						const vcard = nature ? { name, nature, isCard: true } : { name, isCard: true };
						if (event.filterCard(vcard, player, event)) {
							list.push(nature ? [info.type, "", name, nature] : [info.type, "", name]);
						}
					}
					return ui.create.dialog("化身：选择要将同颜色“化身”牌当作使用的牌", [list, "vcard"]);
				},
				check(button) {
					const player = get.player();
					const [, , name, nature] = button.link;
					const vcard = nature ? { name, nature, isCard: true } : { name, isCard: true };
					return player.getUseValue(vcard);
				},
				backup(links) {
					const [, , name, nature] = links[0];
					const allowRed =
						name !== "jiu" &&
						name !== "nanman" &&
						name !== "jiedao" &&
						nature !== "thunder" &&
						(lib.card.list ?? []).some(
							e => (e[0] === "heart" || e[0] === "diamond") && e[2] === name && (nature ? e[3] === nature : !e[3])
						);
					const allowBlack =
						name !== "tao" &&
						name !== "shan" &&
						name !== "wuzhong" &&
						name !== "huogong" &&
						name !== "taoyuan" &&
						name !== "wugu" &&
						name !== "wanjian" &&
						nature !== "fire" &&
						(lib.card.list ?? []).some(
							e => (e[0] === "spade" || e[0] === "club") && e[2] === name && (nature ? e[3] === nature : !e[3])
						);
					return {
						audio: "huashen",
						position: "h",
						selectCard: 1,
						filterCard(card, player) {
							if (card.storage?.diy_huashen?.owner !== player) {
								return false;
							}
							const col = card.storage.diy_huashen.color;
							return (col === "red" && allowRed) || (col === "black" && allowBlack);
						},
						viewAs: nature ? { name, nature, isCard: true } : { name, isCard: true },
						onuse(result, player) {
							if (!Array.isArray(player.storage.diy_huashen_used_names)) {
								player.storage.diy_huashen_used_names = [];
							}
							player.storage.diy_huashen_used_names.add(name);
						},
					};
				},
				prompt(links) {
					const [, , name] = links[0];
					return `化身：选择一张同颜色的“化身”牌当作【${get.translation(name)}】使用`;
				},
			},
			group: ["diy_huashen_init", "diy_huashen_flow", "diy_huashen_end", "diy_huashen_clear"],
			subSkill: {
				init: {
					audio: "huashen",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					filter(event, player) {
						return (event.name !== "phase" || game.phaseNumber === 0) && !player.storage.diy_huashen_cards?.length;
					},
					async content(event, trigger, player) {
						const pile = Array.from(ui.cardPile.childNodes) as Card[];
						const redCard = pile.find(c => get.color(c) === "red");
						const blackCard = pile.find(c => get.color(c) === "black");
						const toGain: Card[] = [];
						if (redCard) {
							redCard.storage = redCard.storage || {};
							redCard.storage.diy_huashen = { owner: player, color: "red" };
							redCard.storage.diy_huashen_turn_holders = [];
							toGain.push(redCard);
						}
						if (blackCard) {
							blackCard.storage = blackCard.storage || {};
							blackCard.storage.diy_huashen = { owner: player, color: "black" };
							blackCard.storage.diy_huashen_turn_holders = [];
							toGain.push(blackCard);
						}
						player.storage.diy_huashen_cards = toGain.slice();
						if (toGain.length) {
							await player.gain({
								cards: toGain,
								animate: "gain2",
							});
							if (redCard && player.getCards("h").includes(redCard)) {
								player.addGaintag([redCard], "diy_huashen_red");
							}
							if (blackCard && player.getCards("h").includes(blackCard)) {
								player.addGaintag([blackCard], "diy_huashen_black");
							}
							player.markSkill("diy_huashen");
						}
					},
				},
				flow: {
					audio: "huashen",
					trigger: {
						global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						const tracked: Card[] = player.storage.diy_huashen_cards ?? [];
						return tracked.some(
							c =>
								c.storage?.diy_huashen?.owner === player &&
								!c.storage.diy_huashen_processing &&
								get.position(c, true) === "d"
						);
					},
					async content(event, trigger, player) {
						const tracked: Card[] = player.storage.diy_huashen_cards ?? [];
						const inDiscard = tracked.filter(
							c =>
								c.storage?.diy_huashen?.owner === player &&
								!c.storage.diy_huashen_processing &&
								get.position(c, true) === "d"
						);
						for (const card of inDiscard) {
							if (!player.isIn() || get.position(card, true) !== "d" || card.storage?.diy_huashen?.owner !== player) {
								continue;
							}
							card.storage.diy_huashen_processing = true;
							delete card.storage.diy_huashen_designated;
							try {
								const holders: Player[] = Array.isArray(card.storage.diy_huashen_turn_holders)
									? card.storage.diy_huashen_turn_holders
									: (card.storage.diy_huashen_turn_holders = []);
								const candidates = game.filterPlayer(p => p.isIn() && !holders.includes(p));
								if (!candidates.length) {
									await player.addToExpansion({
										cards: [card],
										source: player,
										animate: "give",
										gaintag: ["diy_huashen_wait"],
									});
									game.log(player, "将", card, "置于了武将牌前（本回合结束时收回）");
									continue;
								}
								let target = candidates[0];
								if (candidates.length > 1) {
									const tRes = await player
										.chooseTarget({
											prompt: `化身：选择一名本回合未获得过此${card.storage.diy_huashen.color === "red" ? "红" : "黑"}色“化身”牌的角色获得之`,
											filterTarget(c, p, t) {
												return candidates.includes(t);
											},
											forced: true,
											ai(t) {
												if (t === player) {
													return 10;
												}
												const att = get.attitude(player, t);
												return att > 0 ? att + 3 : att;
											},
										})
										.forResult();
									if (tRes?.bool && tRes.targets?.length) {
										target = tRes.targets[0];
									}
								}
								holders.add(target);
								await target.gain({
									cards: [card],
									animate: "gain2",
								});
								if (!target.isIn() || !target.getCards("h").includes(card)) {
									continue;
								}
								if (target === player) {
									player.addGaintag([card], card.storage.diy_huashen.color === "red" ? "diy_huashen_red" : "diy_huashen_black");
								} else {
									const col: string = card.storage.diy_huashen.color;
									const pool: [string, string, string, string?][] = [];
									const seen = new Set<string>();
									for (const entry of lib.card.list ?? []) {
										const [suit, , name, nature] = entry;
										const cColor =
											suit === "heart" || suit === "diamond" ? "red" : suit === "spade" || suit === "club" ? "black" : "";
										if (cColor !== col || !lib.inpile.includes(name)) {
											continue;
										}
										if (col === "red" && (name === "jiu" || name === "nanman" || name === "jiedao" || nature === "thunder")) {
											continue;
										}
										if (col === "black" && (name === "tao" || name === "shan" || name === "wuzhong" || name === "huogong" || name === "taoyuan" || name === "wugu" || name === "wanjian" || nature === "fire")) {
											continue;
										}
										const info = lib.card[name];
										if (!info || (info.type !== "basic" && info.type !== "trick")) {
											continue;
										}
										const key = nature ? `${name}:${nature}` : name;
										if (seen.has(key)) {
											continue;
										}
										seen.add(key);
										pool.push(nature ? [info.type, "", name, nature] : [info.type, "", name]);
									}
									if (pool.length) {
										const isAlly = get.attitude(player, target) > 0;
										const allyRedPref = ["tao", "wuzhong", "shunshou", "guohe", "sha", "shan"];
										const allyBlackPref = ["shunshou", "guohe", "jiu", "sha", "nanman", "wuxie"];
										const enemyPref = ["wuxie", "shan", "tiesuo", "jiedao", "taoyuan", "wugu"];
										const bRes = await player
											.chooseButton({
												prompt: `化身：为${get.translation(target)}指定一个${col === "red" ? "红" : "黑"}色合法牌名`,
												dialog: ui.create.dialog(`化身：为${get.translation(target)}指定牌名`, [pool, "vcard"]),
												forced: true,
												ai(button) {
													const [, , bName] = button.link;
													const pref = isAlly ? (col === "red" ? allyRedPref : allyBlackPref) : enemyPref;
													const idx = pref.indexOf(bName);
													return idx >= 0 ? 20 - idx : 1;
												},
											})
											.forResult();
										const picked = bRes?.bool && bRes.links?.length ? bRes.links[0] : pool[0];
										const [, , dName, dNature] = picked;
										card.storage.diy_huashen_designated = { name: dName, nature: dNature };
										target.addGaintag([card], "diy_huashen_designated");
										game.log(player, "为", target, "的“化身”牌指定了牌名【", get.translation(dName), "】");
									}
								}
							} finally {
								delete card.storage.diy_huashen_processing;
							}
						}
					},
				},
				end: {
					audio: "huashen",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					filter(event, player) {
						return player.getExpansions("diy_huashen_wait").length > 0;
					},
					async content(event, trigger, player) {
						const waitCards = player.getExpansions("diy_huashen_wait");
						if (!waitCards.length) {
							return;
						}
						await player.gain({
							cards: waitCards,
							animate: "gain2",
						});
						for (const c of waitCards) {
							if (player.getCards("h").includes(c) && c.storage?.diy_huashen?.owner === player) {
								player.addGaintag([c], c.storage.diy_huashen.color === "red" ? "diy_huashen_red" : "diy_huashen_black");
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
						player.storage.diy_huashen_used_names = [];
						const tracked: Card[] = player.storage.diy_huashen_cards ?? [];
						for (const c of tracked) {
							if (c.storage) {
								c.storage.diy_huashen_turn_holders = [];
							}
						}
					},
				},
			},
			ai: {
				order: 7,
				save: true,
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag) {
					const hsCards = player.getCards("h", c => c.storage?.diy_huashen?.owner === player);
					const usedNames: string[] = player.storage.diy_huashen_used_names ?? [];
					const hasRed = hsCards.some(c => c.storage.diy_huashen.color === "red");
					const hasBlack = hsCards.some(c => c.storage.diy_huashen.color === "black");
					if (tag === "save") {
						return (hasRed && !usedNames.includes("tao")) || (hasBlack && !usedNames.includes("jiu"));
					}
					if (tag === "respondShan") {
						return hasRed && !usedNames.includes("shan");
					}
					if (tag === "respondSha") {
						return (hasRed || hasBlack) && !usedNames.includes("sha");
					}
					return hsCards.length > 0;
				},
				threaten: 2,
			},
		},
		diy_huashen_other: {
			audio: "huashen",
			enable: "chooseToUse",
			position: "h",
			selectCard: 1,
			filter(event, player) {
				return player.hasCards("h", card => {
					const hs = card.storage?.diy_huashen;
					const d = card.storage?.diy_huashen_designated;
					if (!hs?.owner || hs.owner === player || !d?.name) {
						return false;
					}
					const usedNames: string[] = hs.owner.storage?.diy_huashen_used_names ?? [];
					if (usedNames.includes(d.name)) {
						return false;
					}
					const vcard = d.nature ? { name: d.name, nature: d.nature, isCard: true } : { name: d.name, isCard: true };
					return event.filterCard(vcard, player, event);
				});
			},
			filterCard(card, player) {
				const hs = card.storage?.diy_huashen;
				const d = card.storage?.diy_huashen_designated;
				if (!hs?.owner || hs.owner === player || !d?.name) {
					return false;
				}
				const usedNames: string[] = hs.owner.storage?.diy_huashen_used_names ?? [];
				if (usedNames.includes(d.name)) {
					return false;
				}
				const vcard = d.nature ? { name: d.name, nature: d.nature, isCard: true } : { name: d.name, isCard: true };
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
				const d = cards[0].storage?.diy_huashen_designated;
				if (!d?.name) {
					return null;
				}
				return d.nature ? { name: d.name, nature: d.nature, isCard: true } : { name: d.name, isCard: true };
			},
			onuse(result) {
				const card = result.cards?.[0];
				const hs = card?.storage?.diy_huashen;
				const d = card?.storage?.diy_huashen_designated;
				if (hs?.owner && d?.name) {
					if (!Array.isArray(hs.owner.storage.diy_huashen_used_names)) {
						hs.owner.storage.diy_huashen_used_names = [];
					}
					hs.owner.storage.diy_huashen_used_names.add(d.name);
				}
				if (card?.storage) {
					delete card.storage.diy_huashen_designated;
				}
			},
			prompt: "化身：将左慈交给你的“化身”牌当作指定牌名使用",
			check(card) {
				const d = card.storage?.diy_huashen_designated;
				if (!d?.name) {
					return 0;
				}
				return 8 - get.value(card);
			},
			ai: {
				order: 7,
				save: true,
				respondSha: true,
				respondShan: true,
			},
		},
		diy_xinsheng: {
			audio: "xinsheng",
			limited: true,
			skillAnimation: true,
			animationColor: "water",
			marktext: "生",
			intro: {
				content(storage, player) {
					return `本局脱离濒死次数：${player.storage.diy_xinsheng_dying_count ?? 0}（复活上限至多为4）`;
				},
			},
			trigger: {
				player: "dieBefore",
			},
			check() {
				return true;
			},
			prompt2(event, player) {
				const cap = Math.max(1, Math.min(4, player.storage.diy_xinsheng_dying_count ?? 0));
				return `限定技：走完死亡弃牌后从随机三名非场上武将中选一名复活（体力上限变为${cap}，回复2点体力）`;
			},
			async content(event, trigger, player) {
				player.awakenSkill("diy_xinsheng");
				// 1. 清理化身牌追踪标记，并走完死亡弃牌结算（弃置 hej 与暂存区）
				const tracked: Card[] = player.storage.diy_huashen_cards ?? [];
				for (const c of tracked) {
					if (c.storage) {
						delete c.storage.diy_huashen;
						delete c.storage.diy_huashen_designated;
						delete c.storage.diy_huashen_turn_holders;
					}
				}
				player.storage.diy_huashen_cards = [];
				const allCards = player.getCards("hej");
				if (allCards.length) {
					await player.discard({
						cards: allCards,
						discarder: player,
					});
				}
				const waitCards = player.getExpansions("diy_huashen_wait");
				if (waitCards.length) {
					await player.loseToDiscardpile({ cards: waitCards });
				}

				// 2. 从当前已启用的 DIY 武将池中随机抽取三名非场上武将供扮演
				const inField = new Set<string>(
					[...game.players, ...game.dead].flatMap(p => [p.name, p.name1, p.name2].filter(Boolean) as string[])
				);
				const diyPool = Object.keys(lib.character).filter(name => {
					if (!name.startsWith("diy_") || inField.has(name) || name === "diy_xmfw_zuoci" || name === "diy_swyl_shen_zhangjiao") {
						return false;
					}
					const info = lib.character[name];
					if (!info || info.isUnseen || info.isAiForbidden) {
						return false;
					}
					return Array.isArray(info.skills) && info.skills.length > 0;
				});
				const pool = diyPool.length
					? diyPool
					: Object.keys(lib.character).filter(name => {
							if (inField.has(name) || name === "diy_xmfw_zuoci") {
								return false;
							}
							const info = lib.character[name];
							return Boolean(info && !info.isUnseen && Array.isArray(info.skills) && info.skills.length > 0);
						});
				const choices = pool.slice().sort(() => Math.random() - 0.5).slice(0, 3);
				let chosen = choices[0];
				if (choices.length > 1) {
					const res =
						(await player
							.chooseButton({
								createDialog: ["新生：选择复活扮演的新武将（获得其技能与势力）", [choices, "character"]],
								selectButton: 1,
								forced: true,
								ai(button) {
									const cName: string = button.link;
									const info = lib.character[cName];
									return (info?.skills?.length ?? 1) * 3 + (info?.hp ?? 3);
								},
							})
							.forResult()) ?? {};
					if (res.bool && res.links?.length) {
						chosen = res.links[0];
					}
				}

				// 3. 取消死亡、失去原所有技能并切换立绘/势力/技能复活
				trigger.cancel();
				const newMaxHp = Math.max(1, Math.min(4, player.storage.diy_xinsheng_dying_count ?? 0));
				const oldSkills = player.getSkills(null, false, false).filter((s: string) => !lib.skill[s]?.charlotte);
				if (oldSkills.length) {
					await player.removeSkills(oldSkills);
				}
				player.unmarkSkill("diy_huashen");
				player.unmarkSkill("diy_xinsheng");
				if (chosen && lib.character[chosen]) {
					player.reinit(player.name, chosen);
					player.group = lib.character[chosen].group || player.group;
					player.node.name.dataset.nature = get.groupnature(player.group);
				}
				player.maxHp = newMaxHp;
				player.hp = 0;
				player.update();
				await player.recover(2);
			},
			group: ["diy_xinsheng_count"],
			subSkill: {
				count: {
					trigger: {
						player: "dyingAfter",
					},
					silent: true,
					filter(event, player) {
						return player.isAlive() && player.hp > 0;
					},
					async content(event, trigger, player) {
						player.storage.diy_xinsheng_dying_count = (player.storage.diy_xinsheng_dying_count ?? 0) + 1;
						player.markSkill("diy_xinsheng");
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		// ================= 马钧 =================
		diy_xmfw_gongqiao: {
			audio: "qiaosi",
			enable: "phaseUse",
			init() {
				ensureGongqiaoCard();
			},
			filter(event, player) {
				if (!getEmptyEquipSlots(player).length) {
					return false;
				}
				const equipNames = new Set(player.getCards("e").map(c => c.name));
				return player.hasCards("h", c => get.type(c) !== "equip" && !equipNames.has(c.name));
			},
			position: "h",
			selectCard: 1,
			filterCard(card, player) {
				if (get.type(card) === "equip") {
					return false;
				}
				return !player.getCards("e").some(c => c.name === card.name);
			},
			discard: false,
			lose: false,
			delay: false,
			check(card) {
				const player = get.player();
				const emptyCount = getEmptyEquipSlots(player).length;
				const isYang = !player.storage.diy_xmfw_jingyi;
				const canJingyi = !player.storage.diy_xmfw_jingyi_disabled;
				const isDamageCard = get.tag(card, "damage") > 0 || card.name === "sha" || card.name === "juedou";
				const isKeyTrick = ["shunshou", "guohe", "wuzhong", "lebu", "bingliang"].includes(card.name);
				const isSaveCard = (card.name === "tao" || card.name === "jiu") && player.isDamaged();
				const isWuxie = card.name === "wuxie";

				// 只差最后 1 格且可触发 X=0 全收回时，放任何非濒危救命牌进去都会立刻全收回并触发宝物栏离区摸 2！
				if (canJingyi && emptyCount === 1) {
					if (player.hp <= 1 && isSaveCard) {
						return 0;
					}
					return 13 - get.value(card, player);
				}

				// 严禁把急需打伤害的【杀】、顺手、过拆、决斗、无中、无懈及残血救命桃酒塞进工巧槽
				if (isDamageCard || isSaveCard || isWuxie) {
					return 0;
				}
				if (isKeyTrick && player.getUseValue(card) > 1.5) {
					return 0;
				}

				// 优先塞入：多余【闪】、满血多余【桃】、卡手低价值单牌
				let bonus = 0;
				if (card.name === "shan") {
					if (player.countCards("h", "shan") >= 2) {
						bonus += 6.5;
					} else if (player.hp <= 2) {
						return 0;
					} else {
						bonus += 1.5;
					}
				} else if (card.name === "tao" && !player.isDamaged()) {
					bonus += 5.5;
				} else if (card.name === "jiu" && !player.hasCards("h", "sha")) {
					bonus += 4;
				} else {
					const useVal = player.getUseValue(card);
					if (useVal <= 2.5) {
						bonus += 5.5;
					} else if (useVal >= 5.0) {
						return 0;
					}
				}

				// 阳状态且能发动精益白嫖摸牌（X >= 1）积极铺非核心牌
				if (canJingyi && isYang && emptyCount >= 2) {
					return 8.5 + bonus - get.value(card, player);
				}
				// 阴状态绝不自残弃牌，仅用非核心余牌继续填满装备栏冲 X=0 全收回
				if (canJingyi && !isYang) {
					return 6.5 + bonus - get.value(card, player);
				}
				// 精益失效后：仅手牌超上限或可补关键栏位时塞多余非核心牌防弃牌
				if (!canJingyi && (player.countCards("h") > player.getHandcardLimit() || bonus >= 4)) {
					return 5 + bonus - get.value(card, player);
				}
				return 0;
			},
			async content(event, trigger, player) {
				ensureGongqiaoCard();
				const card = event.cards[0];
				if (!card) {
					return;
				}
				const slots = getEmptyEquipSlots(player);
				if (!slots.length) {
					return;
				}
				let chosenSlot = slots[0];
				if (slots.length > 1) {
					const usedJingyi: string[] = player.storage.diy_xmfw_jingyi_used ?? [];
					const hasAttackInHand = player.hasCards("h", c => c !== card && get.tag(c, "damage") > 0);
					const res =
						(await player
							.chooseControl(slots)
							.set("prompt", `工巧：选择将${get.translation(card)}置入哪个空置装备栏`)
							.set("ai", () => {
								// 优先占武器栏（杀上限+1）、进攻马栏（用牌无距）、宝物栏（离区摸2）
								let priority: string[];
								if (player.hp <= 1) {
									priority = ["equip2", "equip5", "equip1", "equip4", "equip3"];
								} else if (hasAttackInHand) {
									priority = ["equip1", "equip4", "equip5", "equip2", "equip3"];
								} else {
									priority = ["equip5", "equip1", "equip4", "equip2", "equip3"];
								}
								for (const s of priority) {
									if (slots.includes(s) && !usedJingyi.includes(s)) {
										return s;
									}
								}
								for (const s of priority) {
									if (slots.includes(s)) {
										return s;
									}
								}
								return slots[0];
							})
							.forResult()) ?? {};
					if (res.control && slots.includes(res.control)) {
						chosenSlot = res.control;
					}
				}
				card.storage = card.storage ?? {};
				card.storage.diy_xmfw_gongqiao = { owner: player, slot: chosenSlot };
				const vcard = get.autoViewAs({ name: "diy_xmfw_gongqiao_card" }, [card]);
				vcard.subtypes = [chosenSlot];
				await player.equip(vcard);
			},
			group: ["diy_xmfw_gongqiao_clean"],
			subSkill: {
				clean: {
					trigger: {
						global: ["loseAfter", "loseAsyncAfter", "equipAfter", "addJudgeAfter", "gainAfter", "addToExpansionAfter"],
					},
					forced: true,
					silent: true,
					priority: 4,
					filter(event, player) {
						const evt = event.getl(player);
						if (!evt) {
							return false;
						}
						const moved: Card[] = [...(evt.hs ?? []), ...(evt.es ?? []), ...(evt.js ?? [])];
						return moved.some(c => c.storage?.diy_xmfw_gongqiao?.owner === player);
					},
					async content(event, trigger, player) {
						const evt = trigger.getl(player);
						if (!evt) {
							return;
						}
						const moved: Card[] = [...(evt.hs ?? []), ...(evt.es ?? []), ...(evt.js ?? [])];
						const gqCards = moved.filter(c => c.storage?.diy_xmfw_gongqiao?.owner === player);
						for (const c of gqCards) {
							const curOwner = get.owner(c);
							const curPos = get.position(c);
							// 若仍在马钧自己的区域（手牌区/装备区/判定区），例如被【精益】收回手牌，不销毁，仅清除工巧标记
							if (curOwner === player && (curPos === "h" || curPos === "e" || curPos === "j")) {
								if (curPos !== "e") {
									delete c.storage.diy_xmfw_gongqiao;
								}
								continue;
							}
							// 已离开马钧的区域：清除标记并置入弃牌堆
							delete c.storage.diy_xmfw_gongqiao;
							if (curPos !== "d") {
								if (curOwner && curOwner.isIn()) {
									await curOwner.loseToDiscardpile(c);
								} else {
									await game.cardsDiscard(c);
								}
							}
						}
					},
				},
			},
			ai: {
				order(item, player) {
					const emptyCount = getEmptyEquipSlots(player).length;
					const isYang = !player.storage.diy_xmfw_jingyi;
					const canJingyi = !player.storage.diy_xmfw_jingyi_disabled;
					const hasWeaponOrHorse = hasGongqiaoInSlot(player, "equip1") || hasGongqiaoInSlot(player, "equip4");
					const hasAttackReady = player.hasCards("h", c => c.name === "sha" || get.tag(c, "damage") > 0);
					// 满栏前最后 1 格准备立刻全收回摸 2：若已无急需输出牌或还没过牌，积极触发；阳面空位 >= 2 且尚未触发过牌时先白嫖摸牌
					if (canJingyi && isYang && emptyCount >= 2 && !(hasWeaponOrHorse && hasAttackReady)) {
						return 7.5;
					}
					if (canJingyi && emptyCount === 1 && !hasAttackReady) {
						return 7.2;
					}
					// 武器栏/进攻马栏就位或阴面：降到 1.5（低于出杀与输出锦囊），先打完所有输出压血线，再铺余牌冲 X=0 全收回
					return 1.5;
				},
				result: {
					player: 1,
				},
			},
		},
		diy_xmfw_jingyi: {
			audio: "gongqiao",
			zhuanhuanji: true,
			mark: true,
			marktext: "☯",
			intro: {
				content(storage) {
					return storage
						? "阴：有牌进入你的装备区后，你可以弃置X张牌（X为空置装备栏数）；若X为0，你可令此技能本回合失效并获得装备区所有牌。"
						: "阳：有牌进入你的装备区后，你可以摸X张牌（X为空置装备栏数）；若X为0，你可令此技能本回合失效并获得装备区所有牌。";
				},
			},
			trigger: {
				player: "equipAfter",
			},
			direct: true,
			filter(event, player) {
				if (player.storage.diy_xmfw_jingyi_disabled) {
					return false;
				}
				const used: string[] = player.storage.diy_xmfw_jingyi_used ?? [];
				const slots = get.subtypes(event.card).filter((s: string) => /^equip[1-5]$/.test(s));
				return slots.some(s => !used.includes(s));
			},
			async content(event, trigger, player) {
				const used: string[] = Array.isArray(player.storage.diy_xmfw_jingyi_used) ? player.storage.diy_xmfw_jingyi_used : [];
				const slots = get.subtypes(trigger.card).filter((s: string) => /^equip[1-5]$/.test(s));
				const slot = slots.find(s => !used.includes(s));
				if (!slot) {
					return;
				}
				const x = getEmptyEquipSlots(player).length;
				const isYin = Boolean(player.storage.diy_xmfw_jingyi);
				const prompt =
					x > 0
						? isYin
							? `精益（阴）：是否弃置${x}张牌并转为阳？`
							: `精益（阳）：是否摸${x}张牌并转为阴？`
						: `精益（${isYin ? "阴" : "阳"}）：当前空置装备栏为0，是否发动并转换阴阳状态？`;
					const res =
					(await player
						.chooseBool(prompt)
						.set("ai", () => {
							if (!isYin) {
								// 阳面：X > 0 必发动白嫖过牌；X === 0 也可转换并顺势全收回
								return x > 0 || player.countCards("e") >= 1;
							}
							// 阴面：X > 0 绝不发动，严防白白弃牌自残！仅 X === 0（5 格全满）时发动转阳并全收回
							return x === 0;
						})
						.forResult()) ?? {};
				if (res.bool) {
					player.logSkill("diy_xmfw_jingyi");
					used.add(slot);
					player.storage.diy_xmfw_jingyi_used = used;
					player.changeZhuanhuanji("diy_xmfw_jingyi");
					if (!isYin && x > 0) {
						await player.draw(x);
					} else if (isYin && x > 0 && player.countDiscardableCards(player, "he") > 0) {
						await player.chooseToDiscard("he", x, true);
					}
				}
				// 满栏（X=0）分支：无论刚才是阳/阴还是未转换，均可令此技能本回合失效并收回装备区所有牌
				if (x === 0 && player.countCards("e") > 0 && !player.storage.diy_xmfw_jingyi_disabled) {
					const hasTreasureGongqiao = hasGongqiaoInSlot(player, "equip5");
					const recRes =
						(await player
							.chooseBool("精益：当前空置装备栏为0，是否令【精益】本回合失效并获得你装备区里的所有牌？")
							.set("ai", () => hasTreasureGongqiao || player.countCards("e") >= 1)
							.forResult()) ?? {};
					if (recRes.bool) {
						player.logSkill("diy_xmfw_jingyi");
						if (!used.includes(slot)) {
							used.add(slot);
							player.storage.diy_xmfw_jingyi_used = used;
						}
						player.storage.diy_xmfw_jingyi_disabled = true;
						const equips = player.getCards("e");
						if (equips.length) {
							await player.gain(equips, "gain2");
						}
					}
				}
			},
			group: ["diy_xmfw_jingyi_clear"],
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_xmfw_jingyi_used;
						delete player.storage.diy_xmfw_jingyi_disabled;
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_xmfw_jujiang: {
			audio: "jingxie",
			locked: true,
			mod: {
				cardUsable(card, player, num) {
					if (card.name === "sha" && hasGongqiaoInSlot(player, "equip1")) {
						return num + 1;
					}
				},
				targetInRange(card, player) {
					// 进攻马栏（-1马，Noname 中为 equip4）
					if (hasGongqiaoInSlot(player, "equip4")) {
						return true;
					}
				},
				maxHandcard(player, num) {
					if (hasGongqiaoInSlot(player, "equip5")) {
						return num + 2;
					}
				},
			},
			group: ["diy_xmfw_jujiang_equip2", "diy_xmfw_jujiang_equip3", "diy_xmfw_jujiang_equip5"],
			subSkill: {
				equip2: {
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					filter(event, player) {
						return hasGongqiaoInSlot(player, "equip2");
					},
					async content(event, trigger, player) {
						await player.draw(1);
					},
				},
				equip3: {
					// 防御马栏（+1马，Noname 中为 equip3）
					enable: "phaseUse",
					filter(event, player) {
						return (
							hasGongqiaoInSlot(player, "equip3") &&
							player.hasCards("he", c => get.type(c) === "equip" && !c.storage?.diy_xmfw_gongqiao)
						);
					},
					position: "he",
					selectCard: [1, Infinity],
					filterCard(card) {
						return get.type(card) === "equip" && !card.storage?.diy_xmfw_gongqiao;
					},
					discard: false,
					lose: false,
					delay: false,
					check(card) {
						const player = get.player();
						// 手牌中无用的重复装备优先重铸；装备区里的好装备尽量保留
						if (get.position(card) === "e") {
							return 0;
						}
						return 6 - get.value(card, player);
					},
					async content(event, trigger, player) {
						await player.recast(event.cards);
					},
					ai: {
						order: 4,
						result: {
							player: 1,
						},
					},
				},
				equip5: {
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					forced: true,
					priority: 6,
					filter(event, player) {
						const evt = event.getl(player);
						if (!evt?.es?.length) {
							return false;
						}
						return evt.es.some(
							(c: Card) => c.storage?.diy_xmfw_gongqiao?.owner === player && c.storage?.diy_xmfw_gongqiao?.slot === "equip5"
						);
					},
					async content(event, trigger, player) {
						const evt = trigger.getl(player);
						const count = (evt?.es ?? []).filter(
							(c: Card) => c.storage?.diy_xmfw_gongqiao?.owner === player && c.storage?.diy_xmfw_gongqiao?.slot === "equip5"
						).length;
						if (count > 0) {
							await player.draw(2 * count);
						}
					},
				},
			},
			ai: {
				threaten: 1.6,
			},
		},
	},
	translate: {
		diy_xmfw_zhangling: "张陵",
		diy_xmfw_zuoci: "左慈",
		diy_xmfw_majun: "马钧",
		diy_xmfw_gongqiao: "工巧",
		diy_xmfw_gongqiao_info:
			"出牌阶段，你可以将手牌中一张与你装备区所有牌牌名均不同的非装备牌置入一个空置的装备栏，称为“工巧”牌；这些牌离开你的区域后，将之置入弃牌堆。",
		diy_xmfw_jingyi: "精益",
		diy_xmfw_jingyi_info:
			"转换技，每回合每个装备栏各限一次，有牌进入你的装备区后，你可以：阳，摸X张牌；阴，弃置X张牌（X为此时你装备区的空置装备栏数）；若此时X为0，你可以令此技能本回合失效并获得你装备区里的所有牌。",
		diy_xmfw_jujiang: "巨匠",
		diy_xmfw_jujiang_equip3: "巨匠",
		diy_xmfw_jujiang_info:
			"锁定技，你装备区有“工巧”牌时，按其所在装备栏获得以下效果：武器栏，你使用【杀】的次数上限+1；防具栏，你受到伤害时摸一张牌；进攻马栏，你使用牌无距离限制；防御马栏，出牌阶段，你可以重铸任意张装备牌；宝物栏，你的手牌上限+2，且此牌离开你的装备区后，你摸两张牌。",
		diy_huashen_red: "红化身",
		diy_huashen_black: "黑化身",
		diy_huashen_wait: "化身",
		diy_huashen_designated: "化身指定",
		diy_huashen: "化身",
		diy_huashen_other: "化身",
		diy_huashen_info:
			"游戏开始时，你从牌堆获得红色和黑色牌各一张（不计入手牌上限），称为“化身”。“化身”牌按阴阳分工可当任意同颜色（牌堆中存在该颜色的）基本牌或普通锦囊牌使用（每种牌名每回合限一次）。当“化身”牌进入弃牌堆时，你可以选择一名本回合未获得过此牌的角色获得；若交给其他角色，由你为其指定一个合法的同颜色牌名，该角色可将此牌当作该牌使用。若场上所有存活角色本回合均获得过此牌，则将其置于你武将牌前，当前回合结束时你获得之。",
		diy_xinsheng: "新生",
		diy_xinsheng_info:
			"限定技，你死亡后，可从随机三张非场上武将牌中选择一张扮演（走完死亡弃牌结算后复活，失去原本所有技能），你将体力上限改为本局游戏你脱离濒死的次数（至多为4），并回复2点体力。",
		diy_xmfw_wuwei: "无为",
		diy_xmfw_wuwei_info:
			"出牌阶段无次数限制，你可以将一种花色的所有手牌当【无中生有】使用；若如此做，本回合所有角色无法使用或打出此花色的手牌，你因此获得的牌不计入手牌上限。",
		diy_xmfw_daozhuan: "道转",
		diy_xmfw_daozhuan_info:
			"每回合限一次（每种牌名每回合限一次），当你需要使用牌时，你可以选择一张本回合进入弃牌堆的牌，视为使用一张同名牌；若该牌名你本回合此前未使用过，则将弃牌堆中那张实体牌置于牌堆顶或牌堆底，且【道转】视为未发动过。",
	},
};
