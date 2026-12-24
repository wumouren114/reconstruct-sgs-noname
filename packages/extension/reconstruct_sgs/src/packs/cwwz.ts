import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const cwwzPack: PackBundle = {
	sortKey: "reconstruct_sgs_cwwz",
	sortName: "曹魏望族",
	character: {
		diy_cwwz_zhongyao: {
			sex: "male",
			group: "wei",
			hp: 3,
			skills: ["diy_cwwz_huihao", "diy_cwwz_danyi"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_zhongyao.webp",
		},
		diy_cwwz_xunxu: {
			sex: "male",
			group: "wei",
			hp: 3,
			skills: ["diy_cwwz_zhenglv", "diy_cwwz_yajie"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_xunxu.webp",
		},
	},
	characterTitle: {
		diy_cwwz_zhongyao: "泼墨恢宏",
		diy_cwwz_xunxu: "轻音雅律",
	},
	skill: {
		// ================= 钟繇 =================
		diy_cwwz_huihao: {
			audio: "huomo",
			mark: true,
			zhuanhuanji: true,
			marktext: "☯",
			derivation: ["diy_cwwz_xingmo"],
			intro: {
				content(storage) {
					if (storage) {
						return "阴：当你使用与全场上一张牌牌名或类型相同的牌时，你可以弃置X张牌并自选失去一个技能直至本回合结束（X为此牌牌名字数）。";
					}
					return "阳：当你使用与全场上一张牌牌名或类型相同的牌时，你可以摸X张牌并获得【行墨】直至你下回合开始（X为此牌牌名字数）。";
				},
			},
			trigger: {
				player: "useCard",
			},
			filter(event, player) {
				const last = player.storage.diy_cwwz_lastCard;
				if (!last) {
					return false;
				}
				return event.card.name === last.name || get.type2(event.card) === last.type;
			},
			check(event, player) {
				if (!player.storage.diy_cwwz_huihao) {
					return true;
				}
				return false;
			},
			group: ["diy_cwwz_huihao_record"],
			async content(event, trigger, player) {
				const x = get.translation(trigger.card.name).length;
				const isYin = Boolean(player.storage.diy_cwwz_huihao);
				player.changeZhuanhuanji("diy_cwwz_huihao");
				player.storage.diy_cwwz_huihao_lastNum = x;
				if (!isYin) {
					await player.draw(x);
					player.addTempSkill("diy_cwwz_xingmo", { player: "phaseBegin" });
				} else {
					if (player.hasCards("he")) {
						await player.chooseToDiscard({
							prompt: `挥毫：弃置${x}张牌`,
							position: "he",
							selectCard: Math.min(x, player.countDiscardableCards(player, "he")),
							forced: true,
							ai(card) {
								return 6 - get.value(card);
							},
						});
					}
					const skills = player.getSkills(null, false, false).filter(s => !lib.skill[s]?.charlotte);
					if (skills.length) {
						const { control } = await player
							.chooseControl(skills)
							.set("prompt", "挥毫：选择失去一个技能直至本回合结束")
							.set("ai", () => skills[skills.length - 1])
							.forResult();
						if (control) {
							player.addTempSkill("diy_cwwz_huihao_ban");
							player.disableSkill("diy_cwwz_huihao_ban", [control]);
						}
					}
				}
			},
			subSkill: {
				record: {
					trigger: {
						global: "useCard",
					},
					silent: true,
					lastDo: true,
					async content(event, trigger, player) {
						player.storage.diy_cwwz_lastCard = {
							name: trigger.card.name,
							type: get.type2(trigger.card),
						};
					},
				},
				ban: {
					charlotte: true,
					onremove(player) {
						player.enableSkill("diy_cwwz_huihao_ban");
					},
				},
			},
			ai: {
				threaten: 1.6,
			},
		},
		diy_cwwz_danyi: {
			audio: "zuoding",
			trigger: {
				global: "useCard",
			},
			filter(event, player) {
				const lastNum = player.storage.diy_cwwz_huihao_lastNum;
				if (!lastNum || event.player === player || !event.player.isIn()) {
					return false;
				}
				return get.translation(event.card.name).length === lastNum;
			},
			logTarget: "player",
			check(event, player) {
				const isYin = Boolean(player.storage.diy_cwwz_huihao);
				const att = get.attitude(player, event.player);
				return isYin ? att < 0 : att > 0;
			},
			prompt2(event, player) {
				const isYin = Boolean(player.storage.diy_cwwz_huihao);
				return isYin
					? `令${get.translation(event.player)}执行【挥毫】（阴）：弃置牌并临时失去一个技能`
					: `令${get.translation(event.player)}执行【挥毫】（阳）：摸牌并获得【行墨】`;
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				const x = get.translation(trigger.card.name).length;
				const isYin = Boolean(player.storage.diy_cwwz_huihao);
				player.changeZhuanhuanji("diy_cwwz_huihao");
				player.storage.diy_cwwz_huihao_lastNum = x;
				if (!isYin) {
					await target.draw(x);
					target.addTempSkill("diy_cwwz_xingmo", { player: "phaseBegin" });
				} else {
					if (target.hasCards("he")) {
						await target.chooseToDiscard({
							prompt: `丹意：弃置${x}张牌`,
							position: "he",
							selectCard: Math.min(x, target.countDiscardableCards(target, "he")),
							forced: true,
							ai(card) {
								return 6 - get.value(card);
							},
						});
					}
					const skills = target.getSkills(null, false, false).filter(s => !lib.skill[s]?.charlotte);
					if (skills.length) {
						const { control } = await target
							.chooseControl(skills)
							.set("prompt", "丹意：选择失去一个技能直至本回合结束")
							.set("ai", () => skills[skills.length - 1])
							.forResult();
						if (control) {
							target.addTempSkill("diy_cwwz_huihao_ban");
							target.disableSkill("diy_cwwz_huihao_ban", [control]);
						}
					}
				}
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_cwwz_xingmo: {
			audio: "huomo",
			enable: "chooseToUse",
			filter(event, player) {
				const discardCards = Array.from(ui.discardPile.childNodes) as Card[];
				const seen = new Set<string>();
				for (const c of discardCards) {
					const t = get.type(c);
					if ((t !== "basic" && t !== "trick") || seen.has(c.name)) {
						continue;
					}
					seen.add(c.name);
					if (event.filterCard({ name: c.name, isCard: true }, player, event)) {
						return true;
					}
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const discardCards = Array.from(ui.discardPile.childNodes) as Card[];
					const list: [string, string, string][] = [];
					const seen = new Set<string>();
					for (const c of discardCards) {
						const t = get.type(c);
						if ((t !== "basic" && t !== "trick") || seen.has(c.name)) {
							continue;
						}
						seen.add(c.name);
						if (event.filterCard({ name: c.name, isCard: true }, player, event)) {
							list.push([t, "", c.name]);
						}
					}
					return ui.create.dialog("行墨：选择弃牌堆中一种基本牌或锦囊牌洗入牌堆并视为使用", [list, "vcard"]);
				},
				check(button) {
					const player = get.player();
					const card = { name: button.link[2], isCard: true };
					return player.getUseValue(card);
				},
				backup(links) {
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: links[0][2], isCard: true },
						onuse(result, player) {
							const cardName: string = links[0][2];
							const sameCards = (Array.from(ui.discardPile.childNodes) as Card[]).filter(c => c.name === cardName);
							if (sameCards.length) {
								sameCards.randomSort();
								for (const c of sameCards) {
									const idx = Math.floor(Math.random() * (ui.cardPile.childNodes.length + 1));
									ui.cardPile.insertBefore(c, ui.cardPile.childNodes[idx] || null);
								}
								game.updateRoundNumber();
								game.log(player, "将弃牌堆中所有", `#y${get.translation(cardName)}`, `（共${sameCards.length}张）洗入牌堆`);
							}
							player.storage.diy_cwwz_xingmo_x = get.translation(cardName).length;
							player.addTempSkill("diy_cwwz_xingmo_after");
						},
					};
				},
				prompt(links) {
					return `行墨：视为使用【${get.translation(links[0][2])}】（结算后须将区域内字数和恰好为${get.translation(links[0][2]).length}的牌置入弃牌堆）`;
				},
			},
			subSkill: {
				after: {
					charlotte: true,
					trigger: {
						player: "useCardAfter",
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						const x: number = player.storage.diy_cwwz_xingmo_x ?? 0;
						delete player.storage.diy_cwwz_xingmo_x;
						player.removeSkill("diy_cwwz_xingmo_after");
						const allCards = player.getCards("hej");
						if (!allCards.length || x <= 0) {
							return;
						}
						// 子集和动态规划：判断是否存在子集其牌名字数和恰好等于 x
						const weights = allCards.map(c => get.translation(c.name).length);
						const dp = new Array<boolean>(x + 1).fill(false);
						dp[0] = true;
						for (const w of weights) {
							if (w > x) {
								continue;
							}
							for (let s = x; s >= w; s--) {
								if (dp[s - w]) {
									dp[s] = true;
								}
							}
						}
						if (!dp[x]) {
							await player.loseToDiscardpile({ cards: allCards });
							return;
						}
						const { bool, cards } = await player
							.chooseCard({
								prompt: `行墨：将你区域内牌名字数和恰好为 ${x} 的牌置入弃牌堆`,
								position: "hej",
								selectCard: [1, allCards.length],
								complexCard: true,
								forced: true,
								filterCard(card) {
									const curSum = ui.selected.cards.reduce((acc, c) => acc + get.translation(c.name).length, 0);
									const w = get.translation(card.name).length;
									return curSum + w <= x;
								},
								filterOk() {
									const curSum = ui.selected.cards.reduce((acc, c) => acc + get.translation(c.name).length, 0);
									return curSum === x;
								},
								ai(card) {
									const curSum = ui.selected.cards.reduce((acc, c) => acc + get.translation(c.name).length, 0);
									const w = get.translation(card.name).length;
									if (curSum + w === x) {
										return 15 - get.value(card);
									}
									return 6 - get.value(card);
								},
							})
							.forResult();
						if (bool && cards?.length && cards.reduce((acc, c) => acc + get.translation(c.name).length, 0) === x) {
							await player.loseToDiscardpile({ cards });
						} else {
							await player.loseToDiscardpile({ cards: allCards });
						}
					},
				},
			},
			ai: {
				order: 6,
				save: true,
				respondSha: true,
				respondShan: true,
				result: {
					player: 1,
				},
			},
		},

		// ================= 荀勖 =================
		diy_cwwz_zhenglv: {
			audio: "jizhi",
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
			ai: {
				threaten: 1.8,
			},
		},
		diy_cwwz_yajie: {
			audio: "jizhi",
			trigger: {
				player: "useCard",
			},
			filter(event, player) {
				if (player.hasSkill("diy_cwwz_yajie_invalid")) {
					return false;
				}
				if (!event.cards?.length) {
					return false;
				}
				return event.cards.some(c => {
					const suit = get.suit(c);
					return c.original === "h" && Boolean(suit) && !player.hasCards("h", hc => get.suit(hc) === suit);
				});
			},
			check() {
				return true;
			},
			async content(event, trigger, player) {
				await player.draw(1);
				const x = new Set(player.getCards("h").map(c => get.suit(c)).filter(Boolean)).size;
				const shown = get.cards(x + 1);
				if (!shown.length) {
					return;
				}
				await game.cardsGotoOrdering(shown);
				await player.showCards(shown, `${get.translation(player)}发动【雅节】亮出的牌`);
				const opt1 = "1.令角色按座次强制使用亮出牌";
				const opt2 = "2.将任意张亮出牌置底并重铸区域牌";
				const opt3 = "3.令一名角色失1体力并立即正律（本回合雅节失效）";
				const { control } = await player
					.chooseControl([opt1, opt2, opt3])
					.set("prompt", "雅节：选择一项执行")
					.set("ai", () => {
						if (game.hasPlayer(p => get.attitude(player, p) < 0 && p.hp <= 1)) {
							return opt3;
						}
						if (shown.length >= 2) {
							return opt1;
						}
						return opt2;
					})
					.forResult();
				if (control === opt1) {
					const { bool, targets } = await player
						.chooseTarget({
							prompt: `雅节：选择 1~${shown.length} 名角色依次强制使用亮出牌`,
							selectTarget: [1, shown.length],
							forced: true,
							ai(target) {
								return get.attitude(player, target);
							},
						})
						.forResult();
					const chosenTargets: Player[] = bool && targets?.length ? targets.slice() : [player];
					chosenTargets.sortBySeat(player);
					const pool = shown.slice();
					let turnIdx = 0;
					while (pool.length > 0 && chosenTargets.some(t => t.isIn())) {
						const actor = chosenTargets[turnIdx % chosenTargets.length];
						turnIdx++;
						if (!actor.isIn()) {
							continue;
						}
						const usable = pool.filter(c => actor.hasUseTarget(c, false));
						if (!usable.length) {
							// 仅当无任何合法目标时，弃置一张亮出牌（全部角色皆不可用时清空）
							const anyUsable = chosenTargets.some(t => t.isIn() && pool.some(c => t.hasUseTarget(c, false)));
							if (!anyUsable) {
								await game.cardsDiscard(pool);
								pool.length = 0;
								break;
							}
							continue;
						}
						let picked = usable[0];
						if (usable.length > 1) {
							const res = await actor
								.chooseCardButton({
									prompt: "雅节：选择一张亮出牌强制使用",
									cards: usable,
									selectButton: 1,
									forced: true,
									ai(button) {
										return actor.getUseValue(button.link);
									},
								})
								.forResult();
							if (res.bool && res.links?.length) {
								picked = res.links[0];
							}
						}
						pool.remove(picked);
						await actor.chooseUseTarget({
							card: picked,
							cards: [picked],
							addCount: false,
							forced: true,
						});
					}
					const leftover = shown.filter(c => get.position(c, true) === "o");
					if (leftover.length) {
						await game.cardsDiscard(leftover);
					}
				} else if (control === opt2) {
					const { bool, links } = await player
						.chooseCardButton({
							prompt: "雅节：选择任意张亮出牌置于牌堆底（其余置入弃牌堆）",
							cards: shown,
							selectButton: [0, shown.length],
							ai(button) {
								return get.value(button.link, player) > 5 ? 1 : 0;
							},
						})
						.forResult();
					const toBottom: Card[] = bool && links?.length ? links : [];
					for (const c of toBottom) {
						ui.cardPile.appendChild(c);
					}
					const toDiscard = shown.filter(c => !toBottom.includes(c));
					if (toDiscard.length) {
						await game.cardsDiscard(toDiscard);
					}
					if (player.hasCards("hej")) {
						const res = await player
							.chooseCard({
								prompt: "雅节：你可以重铸自己区域内任意张牌",
								position: "hej",
								selectCard: [1, Infinity],
								ai(card) {
									if (get.position(card) === "j") {
										return 10;
									}
									return 5 - get.value(card);
								},
							})
							.forResult();
						if (res.bool && res.cards?.length) {
							await player.recast(res.cards);
						}
					}
				} else if (control === opt3) {
					await game.cardsDiscard(shown);
					const { bool, targets } = await player
						.chooseTarget({
							prompt: "雅节：选择任意一名角色令其失去1点体力",
							forced: true,
							ai(target) {
								return -get.attitude(player, target);
							},
						})
						.forResult();
					if (bool && targets?.length) {
						await targets[0].loseHp(1);
					}
					// 立即发动一次【正律】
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
					player.addTempSkill("diy_cwwz_yajie_invalid");
				}
			},
			subSkill: {
				invalid: {
					charlotte: true,
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
	},
	translate: {
		diy_cwwz_zhongyao: "钟繇",
		diy_cwwz_huihao: "挥毫",
		diy_cwwz_huihao_info:
			"转换技，你使用牌时，若与全场上一张被使用的牌牌名或类型相同，你可以：阳，摸X张牌并获得【行墨】直至你的下回合开始；阴，弃置X张牌并自选失去一个技能直至本回合结束（X为此牌牌名字数）。",
		diy_cwwz_danyi: "丹意",
		diy_cwwz_danyi_info:
			"其他角色使用牌的牌名字数等于你上次因【挥毫】摸牌或弃牌的数量时，你可以令其发动一次对应状态的【挥毫】，视为你发动之（同步推进转换状态）。",
		diy_cwwz_xingmo: "行墨",
		diy_cwwz_xingmo_info:
			"出牌阶段或你需要使用牌时，你可以将弃牌堆中一种基本牌或锦囊牌牌名的全部牌随机洗入牌堆，视为使用此牌（记字数为X）。结算后，将你区域内牌名字数和恰好为X的牌置入弃牌堆；若无法凑出恰好为X，则将你区域内的牌全部置入弃牌堆。",
		diy_cwwz_xunxu: "荀勖",
		diy_cwwz_zhenglv: "正律",
		diy_cwwz_zhenglv_info:
			"锁定技，每回合结束时，从牌堆底依次检索你手牌中缺少花色的牌并获得，将你的手牌花色数补齐至四（牌堆无对应花色则跳过）。",
		diy_cwwz_yajie: "雅节",
		diy_cwwz_yajie_info:
			"你使用一种花色的最后一张手牌时，你可以摸一张牌，然后亮出牌堆顶X+1张牌（X为你当前手牌花色数）并选择一项：1.选择1~亮出牌数名角色从你开始按座次依次强制使用亮出牌直至用完；2.将任意张亮出牌置于牌堆底，然后重铸自己区域任意张牌；3.令任意一名角色失去1点体力，你立即发动一次【正律】且【雅节】本回合失效。",
	},
};
