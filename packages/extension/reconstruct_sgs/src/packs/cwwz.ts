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
		diy_cwwz_dongzhao: {
			sex: "male",
			group: "wei",
			hp: 3,
			skills: ["diy_cwwz_zhulan", "diy_cwwz_zuoce"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_dongzhao.webp",
		},
		diy_cwwz_zhonghui: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_cwwz_quanji", "diy_cwwz_zili"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_zhonghui.webp",
		},
		diy_cwwz_xunyu: {
			sex: "male",
			group: "wei",
			hp: 3,
			skills: ["diy_cwwz_yishi", "diy_cwwz_juxian"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_xunyu.webp",
		},
		diy_cwwz_wanglang: {
			sex: "male",
			group: "wei",
			hp: 3,
			skills: ["diy_gushe", "diy_jici"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_wanglang.webp",
		},
	},
	characterTitle: {
		diy_cwwz_zhongyao: "泼墨恢宏",
		diy_cwwz_xunxu: "轻音雅律",
		diy_cwwz_dongzhao: "定策佐魏",
		diy_cwwz_zhonghui: "诡权独断",
		diy_cwwz_xunyu: "王佐之才",
		diy_cwwz_wanglang: "兰陵舌辩",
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
						const { control } = (await player
							.chooseControl(skills)
							.set("prompt", "挥毫：选择失去一个技能直至本回合结束")
							.set("ai", () => skills[skills.length - 1])
							.forResult()) ?? {};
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
						const { control } = (await target
							.chooseControl(skills)
							.set("prompt", "丹意：选择失去一个技能直至本回合结束")
							.set("ai", () => skills[skills.length - 1])
							.forResult()) ?? {};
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
					const name: string = button.link[2];
					const x = get.translation(name).length;
					const card = { name, isCard: true };
					const useVal = player.getUseValue(card);
					if (useVal <= 0) {
						return 0;
					}
					const allCards = player.getCards("hej");
					if (!allCards.length) {
						return useVal;
					}
					// 0/1 背包最小代价 DP：检查是否存在字数和恰好为 x 的子集及其最低弃牌价值
					const INF = 1e9;
					const dp = new Array<number>(x + 1).fill(INF);
					dp[0] = 0;
					for (const c of allCards) {
						const w = get.translation(c.name).length;
						if (w > x) {
							continue;
						}
						const cost = get.position(c) === "j" ? -6 : get.value(c, player);
						for (let s = x; s >= w; s--) {
							if (dp[s - w] + cost < dp[s]) {
								dp[s] = dp[s - w] + cost;
							}
						}
					}
					if (dp[x] >= INF / 2) {
						// 无法凑出字数和为 x 会清空全部区域：除非只剩<=1张牌或是救命桃/酒，否则绝不自爆
						if (allCards.length <= 1 || name === "tao" || name === "jiu") {
							return useVal * 0.6;
						}
						return 0;
					}
					return useVal - dp[x] * 0.4;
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
						// 0/1 背包最小代价 DP：不仅判断是否存在字数和恰好为 x 的子集，还回溯最优低价值子集供 AI 精准选择
						const INF = 1e9;
						const n = allCards.length;
						const dp: number[] = new Array<number>(x + 1).fill(INF);
						const pick: (number[] | null)[] = new Array<number[] | null>(x + 1).fill(null);
						dp[0] = 0;
						pick[0] = [];
						for (let i = 0; i < n; i++) {
							const c = allCards[i];
							const w = get.translation(c.name).length;
							if (w > x) {
								continue;
							}
							const cost = get.position(c) === "j" ? -6 : get.value(c, player);
							for (let s = x; s >= w; s--) {
								if (dp[s - w] + cost < dp[s]) {
									dp[s] = dp[s - w] + cost;
									pick[s] = [...(pick[s - w] ?? []), i];
								}
							}
						}
						if (!pick[x]) {
							await player.loseToDiscardpile({ cards: allCards });
							return;
						}
						const optimalSet = new Set<Card>(pick[x].map(idx => allCards[idx]));
						const { bool, cards } = (await player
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
									if (optimalSet.has(card)) {
										return 50 - get.value(card);
									}
									return -10;
								},
							})
							.forResult()) ?? {};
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
				player: ["phaseBegin", "phaseEnd"],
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
				const { control } = (await player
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
					.forResult()) ?? {};
				if (control === opt1) {
					const { bool, targets } = (await player
						.chooseTarget({
							prompt: `雅节：选择 1~${shown.length} 名角色依次强制使用亮出牌`,
							selectTarget: [1, shown.length],
							forced: true,
							ai(target) {
								return get.attitude(player, target);
							},
						})
						.forResult()) ?? {};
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
									select: 1,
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
					const { bool, links } = (await player
						.chooseCardButton({
							prompt: "雅节：选择任意张亮出牌置于牌堆底（其余置入弃牌堆）",
							cards: shown,
							select: [0, shown.length],
							ai(button) {
								return get.value(button.link, player) > 5 ? 1 : 0;
							},
						})
						.forResult()) ?? {};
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
					const { bool, targets } = (await player
						.chooseTarget({
							prompt: "雅节：选择任意一名角色令其失去1点体力",
							forced: true,
							ai(target) {
								return -get.attitude(player, target);
							},
						})
						.forResult()) ?? {};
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

		// ================= 董昭 =================
		diy_cwwz_zhulan: {
			audio: "jizhi",
			marktext: "澜",
			intro: {
				content(storage, player) {
					return `永久手牌上限加成：+${player.storage.diy_cwwz_zhulan_bonus ?? 0}（动态封顶至全场最高体力上限）`;
				},
			},
			mod: {
				maxHandcard(player, num) {
					const bonus: number = player.storage.diy_cwwz_zhulan_bonus ?? 0;
					if (bonus <= 0) {
						return num;
					}
					const fieldMax = Math.max(...game.players.map(p => p.maxHp), 0);
					return Math.min(num + bonus, Math.max(num, fieldMax));
				},
			},
			trigger: {
				global: "useCardAfter",
			},
			filter(event, player) {
				if (player.storage.diy_cwwz_zhulan_invalid) {
					return false;
				}
				// 严禁套娃：由【助澜】自身视为使用的牌不可再次触发【助澜】
				if (event.diy_zhulan_card || event.card?.diy_zhulan_card) {
					return false;
				}
				if (get.type(event.card) !== "trick") {
					return false;
				}
				if (!Array.isArray(event.targets) || !event.targets.some((t: Player) => t !== event.player)) {
					return false;
				}
				const x = (player.storage.diy_cwwz_zhulan_times ?? 0) + 1;
				if (player.countDiscardableCards(player, "he") < x) {
					return false;
				}
				const vcard = { name: event.card.name, isCard: true, diy_zhulan_card: true };
				return player.hasUseTarget(vcard, false);
			},
			async cost(event, trigger, player) {
				const x = (player.storage.diy_cwwz_zhulan_times ?? 0) + 1;
				const cardName: string = trigger.card.name;
				const useVal = player.getUseValue({ name: cardName, isCard: true }, false);
				const sourceInPhase = trigger.player === _status.currentPhase;
				const shaCount = player.countCards("h", "sha");
				event.result = await player
					.chooseToDiscard({
						prompt: `助澜：你可以弃置${x}张牌，无距离限制视为使用一张【${get.translation(cardName)}】`,
						position: "he",
						selectCard: x,
						chooseonly: true,
						ai(card) {
							// 屏蔽低收益锦囊（铁索/桃园/五谷等），避免烧好牌换废锦囊
							if (useVal < 4.5) {
								return 0;
							}
							// 复制决斗时严禁弃掉手里唯一的【杀】
							if (cardName === "juedou" && card.name === "sha" && shaCount <= 1) {
								return 0;
							}
							const equipPenalty = get.position(card) === "e" ? 1.5 : 0;
							const val = get.value(card, player) + equipPenalty;
							if (x === 1) {
								const bonus = sourceInPhase && player.countCards("h") < player.maxHp ? 1.5 : 0.5;
								return useVal + bonus - val - 1.0;
							}
							if (x === 2 && player.countCards("he") >= 4 && useVal >= 7.5) {
								return 5.5 - val;
							}
							return 0;
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				player.storage.diy_cwwz_zhulan_times = (player.storage.diy_cwwz_zhulan_times ?? 0) + 1;
				await player.discard({
					cards: event.cards,
					discarder: player,
				});
				if (!player.isIn()) {
					return;
				}
				const vcard = { name: trigger.card.name, isCard: true, diy_zhulan_card: true };
				player.addTempSkill("diy_cwwz_zhulan_dist", "useCardAfter");
				const useEvt = player.chooseUseTarget({
					card: vcard,
					addCount: false,
					forced: false,
					prompt: `助澜：无距离限制视为使用【${get.translation(trigger.card.name)}】`,
				});
				await useEvt;
				player.removeSkill("diy_cwwz_zhulan_dist");

				// 追踪原使用者本回合下一次使用牌是否造成伤害
				const source: Player = trigger.player;
				if (source && source.isIn()) {
					if (!Array.isArray(player.storage.diy_cwwz_zhulan_watch)) {
						player.storage.diy_cwwz_zhulan_watch = [];
					}
					player.storage.diy_cwwz_zhulan_watch.push(source);
				}
			},
			group: ["diy_cwwz_zhulan_watch", "diy_cwwz_zhulan_watchEnd", "diy_cwwz_zhulan_clear"],
			subSkill: {
				dist: {
					charlotte: true,
					mod: {
						targetInRange(card) {
							if (card?.diy_zhulan_card) {
								return true;
							}
						},
					},
				},
				watch: {
					trigger: {
						global: "useCardAfter",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						if (event.diy_zhulan_card || event.card?.diy_zhulan_card) {
							return false;
						}
						const list: Player[] = player.storage.diy_cwwz_zhulan_watch ?? [];
						return list.includes(event.player);
					},
					async content(event, trigger, player) {
						const list: Player[] = player.storage.diy_cwwz_zhulan_watch ?? [];
						const matchedCount = list.filter(p => p === trigger.player).length;
						player.storage.diy_cwwz_zhulan_watch = list.filter(p => p !== trigger.player);
						if (matchedCount <= 0 || !player.isIn()) {
							return;
						}
						const dealtDamage = game.hasPlayer(
							p => p.getHistory("damage", evt => evt.getParent("useCard") === trigger).length > 0
						);
						if (dealtDamage) {
							if (player.countCards("h") < player.maxHp) {
								await player.drawTo(player.maxHp);
							}
							player.storage.diy_cwwz_zhulan_invalid = true;
							player.storage.diy_cwwz_zhulan_watch = [];
							game.log(player, "将手牌补至体力上限，【助澜】本回合失效");
						} else {
							const fieldMax = Math.max(...game.players.map(p => p.maxHp), 0);
							for (let i = 0; i < matchedCount; i++) {
								if (player.getHandcardLimit() < fieldMax) {
									player.storage.diy_cwwz_zhulan_bonus = (player.storage.diy_cwwz_zhulan_bonus ?? 0) + 1;
									player.markSkill("diy_cwwz_zhulan");
									game.log(player, "的手牌上限永久+1");
								}
							}
						}
					},
				},
				watchEnd: {
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						const list: Player[] = player.storage.diy_cwwz_zhulan_watch ?? [];
						return list.length > 0;
					},
					async content(event, trigger, player) {
						const list: Player[] = player.storage.diy_cwwz_zhulan_watch ?? [];
						player.storage.diy_cwwz_zhulan_watch = [];
						if (!player.isIn() || !list.length) {
							return;
						}
						const fieldMax = Math.max(...game.players.map(p => p.maxHp), 0);
						for (let i = 0; i < list.length; i++) {
							if (player.getHandcardLimit() < fieldMax) {
								player.storage.diy_cwwz_zhulan_bonus = (player.storage.diy_cwwz_zhulan_bonus ?? 0) + 1;
								player.markSkill("diy_cwwz_zhulan");
								game.log(player, "的手牌上限永久+1");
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
						player.storage.diy_cwwz_zhulan_times = 0;
						player.storage.diy_cwwz_zhulan_invalid = false;
						player.storage.diy_cwwz_zhulan_watch = [];
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_cwwz_zuoce: {
			audio: "jizhi",
			enable: "phaseUse",
			group: ["diy_cwwz_zuoce_record", "diy_cwwz_zuoce_clearPhase", "diy_cwwz_zuoce_clearRound"],
			filter(event, player) {
				const x = (player.storage.diy_cwwz_zuoce_times ?? 0) + 1;
				if (player.countDiscardableCards(player, "he") < x) {
					return false;
				}
				const roundTricks: string[] = player.storage.diy_cwwz_zuoce_round_tricks ?? [];
				const usedNames: string[] = player.storage.diy_cwwz_zuoce_used_names ?? [];
				return roundTricks.some(name => !usedNames.includes(name) && player.hasUseTarget({ name, isCard: true }));
			},
			async content(event, trigger, player) {
				const x = (player.storage.diy_cwwz_zuoce_times ?? 0) + 1;
				const roundTricks: string[] = player.storage.diy_cwwz_zuoce_round_tricks ?? [];
				const usedNames: string[] = player.storage.diy_cwwz_zuoce_used_names ?? [];
				const list: [string, string, string][] = [];
				for (const name of roundTricks) {
					if (usedNames.includes(name)) {
						continue;
					}
					const info = lib.card[name];
					if (!info || (info.type !== "trick" && info.type !== "delay")) {
						continue;
					}
					if (player.hasUseTarget({ name, isCard: true })) {
						list.push([info.type, "", name]);
					}
				}
				if (!list.length) {
					return;
				}
				const bRes = await player
					.chooseButton({
						prompt: `佐策：选择一张本轮使用过的锦囊牌（须弃置${x}张牌，每种牌名每回合限一次）`,
						dialog: ui.create.dialog("佐策：选择视为使用的锦囊牌", [list, "vcard"]),
						ai(button) {
							const [, , name] = button.link;
							return player.getUseValue({ name, isCard: true });
						},
					})
					.forResult();
				if (!bRes?.bool || !bRes.links?.length) {
					return;
				}
				const cardName: string = bRes.links[0][2];
				const dRes = await player
					.chooseToDiscard({
						prompt: `佐策：弃置${x}张牌，视为使用【${get.translation(cardName)}】`,
						position: "he",
						selectCard: x,
						ai(card) {
							return 6.5 - get.value(card, player);
						},
					})
					.forResult();
				if (!dRes?.bool || !dRes.cards?.length) {
					return;
				}
				player.storage.diy_cwwz_zuoce_times = x;
				if (!Array.isArray(player.storage.diy_cwwz_zuoce_used_names)) {
					player.storage.diy_cwwz_zuoce_used_names = [];
				}
				player.storage.diy_cwwz_zuoce_used_names.add(cardName);
				await player.chooseUseTarget({
					card: { name: cardName, isCard: true },
					addCount: false,
					forced: false,
					prompt: `佐策：选择目标视为使用【${get.translation(cardName)}】`,
				});
			},
			subSkill: {
				record: {
					trigger: {
						player: "useCard",
					},
					silent: true,
					filter(event) {
						const t = get.type(event.card);
						return t === "trick" || t === "delay";
					},
					async content(event, trigger, player) {
						if (!Array.isArray(player.storage.diy_cwwz_zuoce_round_tricks)) {
							player.storage.diy_cwwz_zuoce_round_tricks = [];
						}
						player.storage.diy_cwwz_zuoce_round_tricks.add(trigger.card.name);
					},
				},
				clearPhase: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_cwwz_zuoce_times = 0;
						player.storage.diy_cwwz_zuoce_used_names = [];
					},
				},
				clearRound: {
					trigger: {
						global: "roundStart",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_cwwz_zuoce_round_tricks = [];
					},
				},
			},
			ai: {
				order(item, player) {
					const roundTricks: string[] = player.storage.diy_cwwz_zuoce_round_tricks ?? [];
					const usedNames: string[] = player.storage.diy_cwwz_zuoce_used_names ?? [];
					for (const name of roundTricks) {
						if (!usedNames.includes(name) && player.hasUseTarget({ name, isCard: true })) {
							if (player.getUseValue({ name, isCard: true }) >= 8) {
								return 8.5;
							}
						}
					}
					return 2.5;
				},
				result: {
					player(player) {
						const x = (player.storage.diy_cwwz_zuoce_times ?? 0) + 1;
						if (x > 2) {
							return 0;
						}
						const roundTricks: string[] = player.storage.diy_cwwz_zuoce_round_tricks ?? [];
						const usedNames: string[] = player.storage.diy_cwwz_zuoce_used_names ?? [];
						let bestVal = 0;
						for (const name of roundTricks) {
							if (usedNames.includes(name) || !player.hasUseTarget({ name, isCard: true })) {
								continue;
							}
							const v = player.getUseValue({ name, isCard: true });
							if (v > bestVal) {
								bestVal = v;
							}
						}
						if (bestVal < 5) {
							return 0;
						}
						// 严格校验净收益：手牌中必须存在价值低于目标锦囊的 x 张可弃牌
						const discardVals = player
							.getCards("he", c => lib.filter.cardDiscardable(c, player))
							.map(c => get.value(c, player) + (get.position(c) === "e" ? 1.5 : 0))
							.sort((a, b) => a - b);
						if (discardVals.length < x) {
							return 0;
						}
						const costSum = discardVals.slice(0, x).reduce((a, b) => a + b, 0);
						if (x === 1 && costSum < bestVal - 0.5) {
							return 2;
						}
						if (x === 2 && bestVal >= 7 && costSum < bestVal - 0.5) {
							return 1;
						}
						return 0;
					},
				},
				threaten: 1.8,
			},
		},

		// ================= 钟会 =================
		diy_cwwz_quanji: {
			audio: "quanji",
			enable: "phaseUse",
			usable: 1,
			marktext: "权",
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
				maxHandcard(player, num) {
					return num + player.getExpansions("diy_cwwz_quanji").length;
				},
			},
			prompt: "权计：摸一张牌，然后将一张手牌置于武将牌上，称为“权”",
			async content(event, trigger, player) {
				await player.draw(1);
				if (!player.isIn() || !player.hasCards("h")) {
					return;
				}
				const res = await player
					.chooseCard({
						prompt: "权计：将一张手牌置于武将牌上，称为“权”",
						position: "h",
						selectCard: 1,
						forced: true,
						ai(card) {
							// 保留进攻【杀】与救命【桃】【酒】，优先把低价值/多余手牌置为“权”
							if (card.name === "sha" || card.name === "tao" || card.name === "jiu") {
								return 4 - get.value(card, player);
							}
							return 9 - get.value(card, player);
						},
					})
					.forResult();
				const toPut = res?.bool && res.cards?.length ? res.cards : [player.getCards("h")[0]];
				if (toPut.length) {
					await player.addToExpansion({
						cards: toPut,
						source: player,
						animate: "giveAuto",
						gaintag: ["diy_cwwz_quanji"],
					});
				}
			},
			group: ["diy_cwwz_quanji_damage"],
			subSkill: {
				damage: {
					audio: "quanji",
					trigger: {
						player: "damageEnd",
					},
					getIndex(event) {
						return event.num;
					},
					check() {
						return true;
					},
					prompt2: "摸一张牌并将一张手牌置于武将牌上，称为“权”",
					async content(event, trigger, player) {
						await player.draw(1);
						if (!player.isIn() || !player.hasCards("h")) {
							return;
						}
						const res = await player
							.chooseCard({
								prompt: "权计：将一张手牌置于武将牌上，称为“权”",
								position: "h",
								selectCard: 1,
								forced: true,
								ai(card) {
									return 8 - get.value(card, player);
								},
							})
							.forResult();
						const toPut = res?.bool && res.cards?.length ? res.cards : [player.getCards("h")[0]];
						if (toPut.length) {
							await player.addToExpansion({
								cards: toPut,
								source: player,
								animate: "giveAuto",
								gaintag: ["diy_cwwz_quanji"],
							});
						}
					},
				},
			},
			ai: {
				order: 8,
				maixie: true,
				maixie_hp: true,
				result: {
					player: 2,
				},
				threaten: 1.8,
			},
		},
		diy_cwwz_zili: {
			audio: "zili",
			juexingji: true,
			forced: true,
			skillAnimation: true,
			animationColor: "wood",
			unique: true,
			derivation: ["diy_cwwz_paiyi"],
			trigger: {
				global: ["phaseBegin", "phaseEnd"],
			},
			filter(event, player) {
				return player.getExpansions("diy_cwwz_quanji").length >= 3;
			},
			async content(event, trigger, player) {
				player.awakenSkill("diy_cwwz_zili");
				await player.loseMaxHp(1);
				await player.draw(2);
				await player.recover(1);
				await player.addSkills(["diy_cwwz_paiyi"]);
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_cwwz_paiyi: {
			audio: "paiyi",
			enable: "phaseUse",
			group: ["diy_cwwz_paiyi_clear"],
			filter(event, player) {
				if (player.getExpansions("diy_cwwz_quanji").length === 0) {
					return false;
				}
				return !player.storage.diy_cwwz_paiyi_used1 || !player.storage.diy_cwwz_paiyi_used2;
			},
			async content(event, trigger, player) {
				const quanCards = player.getExpansions("diy_cwwz_quanji");
				if (!quanCards.length) {
					return;
				}
				const bRes = await player
					.chooseCardButton({
						prompt: "排异：选择移去一张“权”",
						cards: quanCards,
						select: 1,
						ai(button) {
							return 10 - get.value(button.link, player);
						},
					})
					.forResult();
				if (!bRes?.bool || !bRes.links?.length) {
					return;
				}
				const picked: Card = bRes.links[0];
				const opt1 = "1.摸X张牌";
				const opt2 = "2.令至多X名角色各受到1点伤害";
				const controls: string[] = [];
				if (!player.storage.diy_cwwz_paiyi_used1) {
					controls.push(opt1);
				}
				if (!player.storage.diy_cwwz_paiyi_used2) {
					controls.push(opt2);
				}
				if (!controls.length) {
					return;
				}
				let chosen = controls[0];
				if (controls.length > 1) {
					const remAfter = quanCards.length - 1;
					const hasEnemy = game.hasPlayer(p => p !== player && get.attitude(player, p) < 0);
					const cRes = await player
						.chooseControl(controls)
						.set("prompt", `排异（移去后剩余 X=${remAfter}）：选择一项执行`)
						.set("ai", () => {
							if (hasEnemy && remAfter >= 1) {
								return opt2;
							}
							return opt1;
						})
						.forResult();
					if (cRes?.control) {
						chosen = cRes.control;
					}
				}
				await player.loseToDiscardpile({ cards: [picked] });
				const x = player.getExpansions("diy_cwwz_quanji").length;
				if (chosen === opt1) {
					player.storage.diy_cwwz_paiyi_used1 = true;
					if (x > 0 && player.isIn()) {
						await player.draw(x);
					}
				} else if (chosen === opt2) {
					player.storage.diy_cwwz_paiyi_used2 = true;
					if (x > 0 && player.isIn()) {
						const tRes = await player
							.chooseTarget({
								prompt: `排异：选择至多${x}名角色，令其各受到1点伤害`,
								selectTarget: [1, x],
								ai(target) {
									if (target === player || get.attitude(player, target) >= 0) {
										return 0;
									}
									return get.damageEffect(target, player, player);
								},
							})
							.forResult();
						if (tRes?.bool && tRes.targets?.length) {
							const sorted = tRes.targets.slice().sortBySeat(player);
							for (const t of sorted) {
								if (t.isIn()) {
									await t.damage(1, player);
								}
							}
						}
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
						player.storage.diy_cwwz_paiyi_used1 = false;
						player.storage.diy_cwwz_paiyi_used2 = false;
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player(player) {
						// 至少有 2 张“权”（移去后 X >= 1）才发动，避免空移最后 1 张“权”
						return player.getExpansions("diy_cwwz_quanji").length >= 2 ? 2 : 0;
					},
				},
				threaten: 2.1,
			},
		},

		// ================= 荀彧 =================
		diy_cwwz_yishi: {
			audio: "quhu",
			enable: "phaseUse",
			usable: 3,
			filter(event, player) {
				return player.countCards("h") > 0 && game.hasPlayer(t => t !== player && player.canCompare(t));
			},
			filterTarget(card, player, target) {
				return target !== player && player.canCompare(target);
			},
			async content(event, trigger, player) {
				const target = event.target;
				const wantLose = !player.isDamaged() && (player.hp >= 2 || player.hasCards("h", "tao"));
				const res = await player
					.chooseToCompare(target, (card: Card) => {
						const owner = get.owner(card);
						const num = get.number(card) || 7;
						const val = get.value(card) || 5;
						const highValPenalty = val >= 8 && get.type(card) !== "equip" ? 6 : 0;
						if (owner === player) {
							// 满血想卖血触发【举贤】时故意出最小点废牌稳输；掉血想回血时出大点牌稳赢
							return (wantLose ? -num : num) - val / 4 - highValPenalty;
						}
						const isAlly = get.attitude(owner, player) > 0;
						return isAlly ? -num : num;
					})
					.forResult();
				if (!res || res.cancelled || !player.isIn()) {
					return;
				}
				if (res.bool) {
					if (player.isDamaged()) {
						await player.recover(1);
					}
				} else {
					await player.damage(1, "nosource");
				}
			},
			ai: {
				order: 7,
				result: {
					target(player, target) {
						const att = get.attitude(player, target);
						const nums = player.getCards("h").map((c: Card) => get.number(c) || 0);
						const maxNum = Math.max(...nums, 0);
						const minNum = Math.min(...nums, 13);
						// 掉血回血模式：大点牌或对方手牌少时拼赢回血
						if (player.isDamaged() && (maxNum >= 9 || (maxNum >= 7 && target.countCards("h") <= 2))) {
							return att < 0 ? -2.5 : target.countCards("h") >= 2 ? -0.8 : 0;
						}
						// 满血卖血模式：优先拼敌方（敌方出大牌，荀彧出小牌稳输触发【举贤】并消耗敌牌）
						const wantLose = !player.isDamaged() && (player.hp >= 2 || player.hasCards("h", "tao"));
						if (wantLose && minNum <= 7 && player.countCards("h") >= 2) {
							return att < 0 ? -2.2 : target.countCards("h") >= 3 ? 0.6 : 0;
						}
						return 0;
					},
				},
				threaten: 1.9,
			},
		},
		diy_cwwz_juxian: {
			audio: "jieming",
			group: ["diy_cwwz_juxian_damage", "diy_cwwz_juxian_track", "diy_cwwz_juxian_pick", "diy_cwwz_juxian_clear"],
			subSkill: {
				damage: {
					audio: "jieming",
					trigger: {
						player: "damageEnd",
					},
					getIndex(event) {
						return event.num;
					},
					async cost(event, trigger, player) {
						event.result = await player
							.chooseTarget({
								prompt: "举贤：你可以令一名角色摸X张牌，然后其将手牌弃置至X张（X为其体力上限）",
								ai(target) {
									const att = get.attitude(player, target);
									if (att <= 0) {
										return 0;
									}
									const x = target.maxHp;
									const curH = target.countCards("h");
									// 核心修正：按真实净补牌量（maxHp - curH）排序，绝不给满手牌队友做无效补牌而忽略缺牌的自己
									const netGain = Math.max(0, x - curH);
									const filterBonus = Math.min(x, curH) * 0.22;
									const selfBonus = target === player ? (player.hp <= 2 ? 2.0 : 0.9) : 0;
									return att * (netGain * 2.5 + filterBonus + selfBonus);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						if (!target || !target.isIn()) {
							return;
						}
						const x = target.maxHp;
						if (x > 0) {
							await target.draw(x);
						}
						if (!target.isIn()) {
							return;
						}
						const excess = target.countCards("h") - x;
						if (excess > 0) {
							await target.chooseToDiscard({
								prompt: `举贤：弃置${excess}张手牌，使手牌数降至${x}张`,
								position: "h",
								selectCard: excess,
								forced: true,
								ai(card) {
									return 7 - get.value(card, target);
								},
							});
						}
					},
				},
				track: {
					trigger: {
						global: ["loseAfter", "loseAsyncAfter"],
					},
					silent: true,
					filter(event, player) {
						return player === _status.currentPhase;
					},
					async content(event, trigger, player) {
						for (const p of game.filterPlayer(cur => cur !== player)) {
							const evt = trigger.getl?.(p);
							const lost: Card[] = evt?.cards2 ?? [];
							for (const c of lost) {
								c.storage = c.storage || {};
								c.storage.diy_cwwz_juxian_other = player;
							}
						}
					},
				},
				pick: {
					audio: "jieming",
					trigger: {
						global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
					},
					forced: true,
					popup: false,
					filter(event, player) {
						if (player !== _status.currentPhase) {
							return false;
						}
						const usedSuits: string[] = player.storage.diy_cwwz_juxian_suits ?? [];
						if (usedSuits.length >= 4) {
							return false;
						}
						const pool: Card[] = player.storage.diy_cwwz_juxian_pool ?? [];
						const rawCards: Card[] = [];
						if (Array.isArray(event.cards)) {
							rawCards.push(...event.cards);
						}
						for (const p of game.filterPlayer(cur => cur !== player)) {
							const lCards: Card[] = event.getl?.(p)?.cards2 ?? [];
							rawCards.push(...lCards);
						}
						return rawCards.some(
							c =>
								c.storage?.diy_cwwz_juxian_other === player &&
								get.position(c, true) === "d" &&
								!pool.includes(c)
						);
					},
					async content(event, trigger, player) {
						if (!Array.isArray(player.storage.diy_cwwz_juxian_pool)) {
							player.storage.diy_cwwz_juxian_pool = [];
						}
						if (!Array.isArray(player.storage.diy_cwwz_juxian_suits)) {
							player.storage.diy_cwwz_juxian_suits = [];
						}
						const pool: Card[] = player.storage.diy_cwwz_juxian_pool;
						const usedSuits: string[] = player.storage.diy_cwwz_juxian_suits;

						const rawCards: Card[] = [];
						if (Array.isArray(trigger.cards)) {
							rawCards.push(...trigger.cards);
						}
						for (const p of game.filterPlayer(cur => cur !== player)) {
							const lCards: Card[] = trigger.getl?.(p)?.cards2 ?? [];
							rawCards.push(...lCards);
						}
						for (const c of rawCards) {
							if (c.storage?.diy_cwwz_juxian_other === player && get.position(c, true) === "d") {
								delete c.storage.diy_cwwz_juxian_other;
								pool.add(c);
							}
						}
						const candidates = pool.filter(c => {
							const suit = get.suit(c);
							return get.position(c, true) === "d" && Boolean(suit) && !usedSuits.includes(suit);
						});
						const maxPick = 4 - usedSuits.length;
						if (!candidates.length || maxPick <= 0) {
							return;
						}
						const res = await player
							.chooseCardButton({
								prompt: "举贤：可选择获得本回合其他角色失去的牌（每种花色限一张，可点取消暂不拿）",
								cards: candidates,
								select: [1, maxPick],
								filterButton(button) {
									const s = get.suit(button.link);
									for (const sel of ui.selected.buttons) {
										if (get.suit(sel.link) === s) {
											return false;
										}
									}
									return true;
								},
								ai(button) {
									const c: Card = button.link;
									let val = get.value(c, player);
									if (["tao", "jiu", "wuzhong", "shunshou", "guohe", "sha"].includes(c.name)) {
										val += 3;
									}
									if ((get.number(c) || 0) >= 11) {
										val += 2;
									}
									return val - 4;
								},
							})
							.forResult();
						if (res?.bool && res.links?.length) {
							const chosen: Card[] = res.links.slice();
							for (const c of chosen) {
								const s = get.suit(c);
								if (s) {
									usedSuits.add(s);
								}
							}
							player.logSkill("diy_cwwz_juxian");
							await player.gain({
								cards: chosen,
								animate: "gain2",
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
						player.storage.diy_cwwz_juxian_pool = [];
						player.storage.diy_cwwz_juxian_suits = [];
					},
				},
			},
			ai: {
				maixie: true,
				maixie_hp: true,
				threaten: 1.9,
			},
		},
		// ================= 王朗 =================
		diy_raoshe: {
			marktext: "饶",
			intro: {
				name: "饶舌",
				content: "mark",
			},
		},
		diy_gushe: {
			audio: "gushe",
			enable: "phaseUse",
			selectTarget: [1, 3],
			multitarget: true,
			multiline: true,
			filter(event, player) {
				const maxWins = Math.max(0, 7 - player.countMark("diy_raoshe"));
				const curWins = player.storage.diy_gushe_wins ?? 0;
				if (curWins >= maxWins) {
					return false;
				}
				return player.countCards("h") > 0 && game.hasPlayer(t => player.canCompare(t));
			},
			filterTarget(card, player, target) {
				return player.canCompare(target);
			},
			async content(event, trigger, player) {
				const targets: Player[] = event.targets.slice().sortBySeat(player);
				const state = { anyNotWin: false };
				const xMark = player.countMark("diy_raoshe");
				const next = player.chooseToCompare(targets, card => {
					const origNum = get.number(card) || 0;
					const isJici = xMark > 0 && origNum <= xMark;
					const effNum = isJici ? origNum + xMark : origNum;
					if (isJici && effNum >= 8) {
						return effNum * 3 + 20 - get.value(card, player) * 0.5;
					}
					return effNum * 2 - get.value(card, player) * 0.8;
				});
				next._diyGusheState = state;
				next.callback = async (cbEvent: any, cbTrigger: any, cbPlayer: Player) => {
					const target: Player = cbEvent.target;
					if (cbEvent.winner === cbPlayer) {
						cbPlayer.storage.diy_gushe_wins = (cbPlayer.storage.diy_gushe_wins ?? 0) + 1;
					} else {
						state.anyNotWin = true;
					}
					if (cbEvent.winner !== target && target.isIn() && cbPlayer.isIn()) {
						if (target.countDiscardableCards(target, "he") > 0) {
							const { bool } =
								(await target
									.chooseToDiscard({
										position: "he",
										prompt: `鼓舌：弃置一张牌，或点击取消令${get.translation(cbPlayer)}摸一张牌`,
										ai(card) {
											if (get.attitude(target, cbPlayer) >= 0) {
												return 0;
											}
											if (target.countCards("h") <= 1 && get.value(card, target) >= 7.5) {
												return 0;
											}
											return 6.5 - get.value(card, target);
										},
									})
									.forResult()) ?? {};
							if (!bool && cbPlayer.isIn()) {
								await cbPlayer.draw(1);
							}
						} else {
							await cbPlayer.draw(1);
						}
					}
				};
				await next;
				if (state.anyNotWin && player.isIn()) {
					player.addMark("diy_raoshe", 1);
					if (player.countMark("diy_raoshe") >= 7) {
						await player.die();
					}
				}
			},
			group: ["diy_gushe_clear"],
			subSkill: {
				clear: {
					trigger: {
						global: ["phaseBegin", "phaseAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_gushe_wins = 0;
					},
				},
			},
			ai: {
				order(item, player) {
					const x = player.countMark("diy_raoshe");
					const hs = player.getCards("h");
					const maxEff = Math.max(
						...hs.map(c => {
							const n = get.number(c) || 0;
							return x > 0 && n <= x ? n + x : n;
						}),
						0
					);
					if (maxEff >= 10 && x <= 4) {
						return 7.2;
					}
					return 2.8;
				},
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						const x = player.countMark("diy_raoshe");
						const hs = player.getCards("h");
						if (!hs.length) {
							return 0;
						}
						const effNums = hs.map(c => {
							const n = get.number(c) || 0;
							return x > 0 && n <= x ? n + x : n;
						});
						const maxEff = Math.max(...effNums, 0);
						const bestJici = Math.max(
							...hs.map(c => {
								const n = get.number(c) || 0;
								return x > 0 && n <= x ? n + x : 0;
							}),
							0
						);
						const selectedCount = ui.selected.targets.length;
						// 饶舌 >= 5 且无必胜高点牌时收手，防止拼输叠到 7 标记暴毙
						if (x >= 6) {
							return selectedCount === 0 && maxEff >= 13 && target.countCards("h") <= 1 ? -1.8 : 0;
						}
						if (x === 5 && maxEff < 12) {
							return 0;
						}
						if (maxEff < 7) {
							return 0;
						}
						// 优先同时选 2~3 名敌方角色一起拼点（尤其地主 1v2 同时拆双农民手牌最大化牌差）
						const maxTargets = maxEff >= 10 || bestJici >= 9 ? 3 : maxEff >= 8 ? 2 : 1;
						if (selectedCount >= maxTargets) {
							return 0;
						}
						return -2.8 - Math.max(0, 3 - target.countCards("h")) * 0.45;
					},
				},
				threaten: 1.8,
			},
		},
		diy_jici: {
			audio: "jici",
			locked: true,
			group: ["diy_jici_compare", "diy_jici_grab", "diy_jici_save"],
			subSkill: {
				compare: {
					audio: "jici",
					trigger: {
						player: "compare",
						target: "compare",
					},
					forced: true,
					filter(event, player) {
						const x = player.countMark("diy_raoshe");
						if (x <= 0) {
							return false;
						}
						const isP1 = event.player === player;
						const myCard: Card | undefined = isP1 ? event.card1 : event.card2;
						if (!myCard) {
							return false;
						}
						const origNum = get.number(myCard) || 0;
						return origNum <= x;
					},
					async content(event, trigger, player) {
						const x = player.countMark("diy_raoshe");
						const isP1 = trigger.player === player;
						const myCard: Card | undefined = isP1 ? trigger.card1 : trigger.card2;
						if (!myCard || x <= 0) {
							return;
						}
						const origNum = get.number(myCard) || 0;
						if (isP1 && trigger.num1 === origNum) {
							trigger.num1 += x;
							game.log(player, "发动【激词】，拼点牌点数+", x);
						} else if (!isP1 && trigger.num2 === origNum) {
							trigger.num2 += x;
							game.log(player, "发动【激词】，拼点牌点数+", x);
						}
						const parent = trigger.getParent("chooseToCompare") || trigger;
						parent._diyJiciGrabPlayer = player;
						parent._diyJiciCards ??= [];
						if (trigger.card1) {
							parent._diyJiciCards.add(trigger.card1);
						}
						if (trigger.card2) {
							parent._diyJiciCards.add(trigger.card2);
						}
					},
				},
				grab: {
					trigger: {
						player: "chooseToCompareAfter",
						target: "chooseToCompareAfter",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						return event._diyJiciGrabPlayer === player && Array.isArray(event._diyJiciCards) && event._diyJiciCards.length > 0;
					},
					async content(event, trigger, player) {
						const pool: Card[] = (trigger._diyJiciCards as Card[]).filter(
							c => c && ["o", "d"].includes(get.position(c, true))
						);
						if (!pool.length) {
							return;
						}
						const maxNum = Math.max(...pool.map(c => get.number(c) || 0));
						const topCards = pool.filter(c => (get.number(c) || 0) === maxNum);
						let picked = topCards[0];
						if (topCards.length > 1) {
							const { bool, links } =
								(await player
									.chooseCardButton({
										prompt: "激词：选择获得本次拼点中点数最大的一张牌",
										cards: topCards,
										select: 1,
										forced: true,
										ai(button) {
											return get.value(button.link, player);
										},
									})
									.forResult()) ?? {};
							if (bool && links?.length) {
								picked = links[0];
							}
						}
						if (picked && player.isIn()) {
							await player.gain(picked, "gain2");
						}
					},
				},
				save: {
					audio: "jici",
					trigger: {
						player: "dieBefore",
					},
					forced: true,
					filter(event, player) {
						return player.hp <= 0 && player.countMark("diy_raoshe") < 6;
					},
					async content(event, trigger, player) {
						trigger.cancel();
						player.addMark("diy_raoshe", 1);
						player.hp = 1;
						player.update();
						game.log(player, "发动【激词】，获得1枚“饶舌”并将体力值调整至1");
					},
				},
			},
			ai: {
				combo: "diy_gushe",
				threaten: 1.5,
			},
		},
	},
	translate: {
		diy_cwwz_zhongyao: "钟繇",
		diy_cwwz_xunyu: "荀彧",
		diy_cwwz_wanglang: "王朗",
		diy_raoshe: "饶舌",
		diy_gushe: "鼓舌",
		diy_gushe_info:
			"出牌阶段，你可以用一张手牌与至多三名角色同时拼点，没赢的角色选择一项：1.弃置一张牌；2.令你摸一张牌。若你没赢，获得1个“饶舌”标记。当你一回合内累计七次拼点赢时，本回合此技能失效。每有一个“饶舌”标记，这个累计次数减1。你有7个“饶舌”标记时，你死亡。",
		diy_jici: "激词",
		diy_jici_compare: "激词",
		diy_jici_save: "激词",
		diy_jici_info:
			"锁定技，当你的拼点牌亮出后，若此牌点数小于等于X，则点数+X，且你获得本次拼点中点数最大的牌。你濒死失救时，你获得一枚“饶舌”标记，然后将体力值调整至1。（X为你的“饶舌”标记数）",
		diy_cwwz_yishi: "议事",
		diy_cwwz_yishi_info:
			"出牌阶段限三次，你可以与一名角色拼点：若你赢，你回复1点体力；若你没赢，你受到1点无来源伤害。",
		diy_cwwz_juxian: "举贤",
		diy_cwwz_juxian_info:
			"当你受到1点伤害后，你可以令一名角色摸X张牌，然后其将手牌弃置至X张（X为其体力上限）；你的回合内，当其他角色的牌失去并进入弃牌堆后，你可以查看本回合所有其他角色失去且仍在弃牌堆中的牌，并获得其中至多每种花色各一张（每种花色每回合限获得一张）。",
		diy_cwwz_zhonghui: "钟会",
		diy_cwwz_quanji: "权计",
		diy_cwwz_quanji_info:
			"你可以通过以下方式将一张手牌置于武将牌上，称为“权”：①出牌阶段限一次，你可以摸一张牌并将一张手牌置为“权”；②当你受到1点伤害后，你可以摸一张牌并将一张手牌置为“权”。你的手牌上限+X（X为“权”的数量）。",
		diy_cwwz_zili: "自立",
		diy_cwwz_zili_info:
			"觉醒技，任意角色的回合开始或回合结束时，若你的“权”数量不小于3，你减1点体力上限，摸两张牌并回复1点体力，然后获得技能【排异】。",
		diy_cwwz_paiyi: "排异",
		diy_cwwz_paiyi_info:
			"出牌阶段每项各限一次，你可以移去一张“权”并选择一项：①摸X张牌；②令至多X名角色各受到1点伤害。（X为移去后你剩余的“权”的数量）",
		diy_cwwz_dongzhao: "董昭",
		diy_cwwz_zhulan: "助澜",
		diy_cwwz_zhulan_info:
			"一名角色使用非延时锦囊牌指定其他角色为目标结算完毕后，你可以弃置X张牌，视为使用一张同名牌（无距离限制，X为此技能本回合的发动次数）。若该角色本回合下一次使用牌造成了伤害，你将手牌补至体力上限且此技能本回合失效；若其未造成伤害，你的手牌上限永久+1（至多加至与全场体力上限最高者相同）。",
		diy_cwwz_zuoce: "佐策",
		diy_cwwz_zuoce_info:
			"出牌阶段，你可以弃置X张牌，视为使用一张本轮你使用过的锦囊牌（每种牌名每回合限一次，X为此技能本回合的发动次数）。",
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
			"锁定技，你的回合开始或结束时，从牌堆底依次检索你手牌中缺少花色的牌并获得，将你的手牌花色数补齐至四（牌堆无对应花色则跳过）。",
		diy_cwwz_yajie: "雅节",
		diy_cwwz_yajie_info:
			"你使用一种花色的最后一张手牌时，你可以摸一张牌，然后亮出牌堆顶X+1张牌（X为你当前手牌花色数）并选择一项：1.选择1~亮出牌数名角色从你开始按座次依次强制使用亮出牌直至用完；2.将任意张亮出牌置于牌堆底，然后重铸自己区域任意张牌；3.令任意一名角色失去1点体力，你立即发动一次【正律】且【雅节】本回合失效。",
	},
};
