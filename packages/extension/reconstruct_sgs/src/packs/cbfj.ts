import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const cbfjPack: PackBundle = {
	sortKey: "reconstruct_sgs_cbfj",
	sortName: "赤壁焚江",
	character: {
		diy_cbfj_mou_huanggai: {
			sex: "male",
			group: "wu",
			hp: 5,
			skills: ["diy_cbfj_zhaxiang", "diy_cbfj_kurou"],
			img: "extension/reconstruct_sgs/image/character/diy_cbfj_mou_huanggai.webp",
		},
		diy_cbfj_zhouyu: {
			sex: "male",
			group: "wu",
			hp: 3,
			skills: ["diy_cbfj_ducai", "diy_cbfj_mougong"],
			img: "extension/reconstruct_sgs/image/character/diy_cbfj_zhouyu.webp",
		},
		diy_cbfj_pangtong: {
			sex: "male",
			group: "shu",
			hp: 3,
			skills: ["diy_tuzhi", "diy_miaoce"],
			img: "extension/reconstruct_sgs/image/character/diy_cbfj_pangtong.webp",
		},
		diy_cbfj_lusu: {
			sex: "male",
			group: "wu",
			hp: 3,
			skills: ["diy_heji", "diy_taozhou"],
			img: "extension/reconstruct_sgs/image/character/diy_cbfj_lusu.webp",
		},
	},
	characterTitle: {
		diy_cbfj_mou_huanggai: "赤壁燃躯",
		diy_cbfj_zhouyu: "英才掣电",
		diy_cbfj_pangtong: "凤雏图志",
		diy_cbfj_lusu: "榻上纵横",
	},
	skill: {
		// ================= 谋黄盖 =================
		diy_cbfj_zhaxiang: {
			audio: "zhaxiang",
			enable: "phaseUse",
			usable: 1,
			mark: true,
			marktext: "诈",
			init(player, skill) {
				player.storage[skill] = 2;
				player.storage[skill + "_usedNames"] = [];
			},
			onremove(player, skill) {
				delete player.storage[skill];
				delete player.storage[skill + "_usedNames"];
			},
			intro: {
				content(storage) {
					return `当前诈降 X = ${storage ?? 2}`;
				},
			},
			filter(event, player) {
				if (player.hasSkill("diy_cbfj_zhaxiang_invalid")) {
					return false;
				}
				const x = player.storage.diy_cbfj_zhaxiang ?? 2;
				return x > 0;
			},
			group: ["diy_cbfj_zhaxiang_damage", "diy_cbfj_zhaxiang_clear"],
			async content(event, trigger, player) {
				const chosen: number[] = [];
				while (player.isIn()) {
					if (player.hasSkill("diy_cbfj_zhaxiang_invalid")) {
						break;
					}
					const curX = Math.max(0, Math.min(3, player.storage.diy_cbfj_zhaxiang ?? 2));
					if (curX <= 0 || chosen.length >= curX || chosen.length >= 3) {
						break;
					}
					const controls: string[] = [];
					const opt1 = "1.对己使用弃牌堆中X种牌名";
					const opt2 = "2.失去X点体力令下张杀无次数限制";
					const opt3 = "3.重铸任意角色区域X张牌并横置";
					if (!chosen.includes(1)) {
						controls.push(opt1);
					}
					if (!chosen.includes(2)) {
						controls.push(opt2);
					}
					if (!chosen.includes(3)) {
						controls.push(opt3);
					}
					if (!controls.length) {
						break;
					}
					const { control } = (await player
						.chooseControl(controls)
						.set("prompt", `诈降（当前 X=${curX}，已选 ${chosen.length} 项）：选择一项立即执行`)
						.set("ai", () => {
							if (controls.includes(opt3) && game.hasPlayer(p => p !== player && get.attitude(player, p) < 0 && p.hasCards("hej"))) {
								return opt3;
							}
							if (controls.includes(opt1)) {
								return opt1;
							}
							if (controls.includes(opt2) && player.hp > curX) {
								return opt2;
							}
							return controls[0];
						})
						.forResult()) ?? {};
					const liveX = Math.max(0, Math.min(3, player.storage.diy_cbfj_zhaxiang ?? 2));
					if (liveX <= 0) {
						break;
					}
					if (control === opt1) {
						chosen.push(1);
						if (!Array.isArray(player.storage.diy_cbfj_zhaxiang_usedNames)) {
							player.storage.diy_cbfj_zhaxiang_usedNames = [];
						}
						const usedNames: string[] = player.storage.diy_cbfj_zhaxiang_usedNames;
						const discardCards = Array.from(ui.discardPile.childNodes) as Card[];
						const byName = new Map<string, Card>();
						for (const c of discardCards) {
							if (usedNames.includes(c.name) || byName.has(c.name)) {
								continue;
							}
							if (lib.filter.targetEnabled2(c, player, player) && player.canUse(c, player, false)) {
								byName.set(c.name, c);
							}
						}
						const candidates = Array.from(byName.values());
						const need = Math.min(liveX, candidates.length);
						if (need > 0) {
							const { bool, links } = (await player
								.chooseCardButton({
									prompt: `诈降：选择至多${need}种牌名的牌依次对自己使用`,
									cards: candidates,
									select: [1, need],
									forced: true,
									ai(button) {
										return get.effect(player, button.link, player, player);
									},
								})
								.forResult()) ?? {};
							const toUse: Card[] = bool && links?.length ? links : candidates.slice(0, need);
							for (const c of toUse) {
								if (!player.isIn()) {
									break;
								}
								usedNames.add(c.name);
								if (get.position(c, true) === "d" && player.canUse(c, player, false)) {
									await player.useCard({
										card: c,
										targets: [player],
										addCount: false,
									});
								}
							}
						}
					} else if (control === opt2) {
						chosen.push(2);
						await player.loseHp(liveX);
						if (player.isIn()) {
							player.addTempSkill("diy_cbfj_zhaxiang_sha");
						}
					} else if (control === opt3) {
						chosen.push(3);
						const recastedTargets: Player[] = [];
						for (let i = 0; i < liveX; i++) {
							if (!player.isIn() || !game.hasPlayer(p => p.hasCards("hej"))) {
								break;
							}
							const { bool, targets } = (await player
								.chooseTarget({
									prompt: `诈降：选择一名区域内有牌的角色重铸其一张牌（第 ${i + 1}/${liveX} 张）`,
									filterTarget(card, player, target) {
										return target.hasCards("hej");
									},
									forced: true,
									ai(target) {
										const att = get.attitude(player, target);
										if (target.countCards("j") > 0 && att > 0) {
											return 5 + att;
										}
										return -att + target.countCards("e");
									},
								})
								.forResult()) ?? {};
							if (!bool || !targets?.length) {
								break;
							}
							const target = targets[0];
							const res = await player
								.choosePlayerCard({
									target,
									position: "hej",
									forced: true,
									prompt: `诈降：选择重铸${get.translation(target)}区域内的一张牌`,
								})
								.forResult();
							if (res.bool && res.links?.length) {
								recastedTargets.add(target);
								await target.recast(res.links);
							}
						}
						for (const t of recastedTargets) {
							if (t.isIn() && !t.isLinked()) {
								await t.link(true);
							}
						}
					}
				}
			},
			subSkill: {
				invalid: {
					charlotte: true,
				},
				sha: {
					charlotte: true,
					mod: {
						cardUsable(card, player, num) {
							if (card.name === "sha") {
								return Infinity;
							}
						},
					},
					trigger: {
						player: "useCardAfter",
					},
					forced: true,
					popup: false,
					filter(event) {
						return event.card.name === "sha";
					},
					async content(event, trigger, player) {
						player.removeSkill("diy_cbfj_zhaxiang_sha");
					},
				},
				damage: {
					audio: "zhaxiang",
					trigger: {
						source: "damageSource",
					},
					forced: true,
					async content(event, trigger, player) {
						if (player.isDamaged()) {
							await player.recover(1);
						}
						if (!player.hasSkill("diy_cbfj_zhaxiang_invalid")) {
							const stat = player.getStat("skill");
							if (stat && stat.diy_cbfj_zhaxiang) {
								delete stat.diy_cbfj_zhaxiang;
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
						player.storage.diy_cbfj_zhaxiang_usedNames = [];
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player(player) {
						return player.hp >= 2 ? 2 : 0.5;
					},
				},
				threaten: 1.8,
			},
		},
		diy_cbfj_kurou: {
			audio: "kurou",
			forced: true,
			group: ["diy_cbfj_kurou_damage", "diy_cbfj_kurou_hp"],
			subSkill: {
				damage: {
					trigger: {
						player: "damageBegin3",
					},
					forced: true,
					async content(event, trigger) {
						trigger.num++;
					},
				},
				hp: {
					audio: "kurou",
					trigger: {
						player: "changeHp",
					},
					async cost(event, trigger, player) {
						const curX = player.storage.diy_cbfj_zhaxiang ?? 2;
						const canPlus = curX < 3 && player.countDiscardableCards(player, "he") >= 2;
						const controls: string[] = ["摸两张牌并令X-1"];
						if (canPlus) {
							controls.push("弃两张牌并令X+1");
						}
						controls.push("cancel2");
						const { control } = (await player
							.chooseControl(controls)
							.set("prompt", `苦肉（当前 X=${curX}）：选择一项`)
							.set("ai", () => {
								if (canPlus && curX <= 1 && player.countCards("h") >= 4) {
									return "弃两张牌并令X+1";
								}
								return "摸两张牌并令X-1";
							})
							.forResult()) ?? {};
						event.result = {
							bool: control !== "cancel2",
							cost_data: control,
						};
					},
					async content(event, trigger, player) {
						const curX = player.storage.diy_cbfj_zhaxiang ?? 2;
						if (event.cost_data === "摸两张牌并令X-1") {
							await player.draw(2);
							const nextX = Math.max(0, curX - 1);
							player.storage.diy_cbfj_zhaxiang = nextX;
							player.markSkill("diy_cbfj_zhaxiang");
							if (nextX === 0) {
								player.addTempSkill("diy_cbfj_zhaxiang_invalid");
							}
						} else if (event.cost_data === "弃两张牌并令X+1") {
							const { bool } = (await player
								.chooseToDiscard({
									prompt: "苦肉：弃置两张牌，令【诈降】的X+1",
									position: "he",
									selectCard: 2,
									forced: true,
									ai(card) {
										return 6 - get.value(card);
									},
								})
								.forResult()) ?? {};
							if (bool) {
								player.storage.diy_cbfj_zhaxiang = Math.min(3, curX + 1);
								player.markSkill("diy_cbfj_zhaxiang");
							}
						}
					},
				},
			},
			ai: {
				maixie: true,
				effect: {
					target(card, player, target) {
						if (get.tag(card, "damage")) {
							return [1.5, 0.5];
						}
					},
				},
			},
		},

		// ================= 周瑜 =================
		diy_cbfj_ducai: {
			audio: "yingzi",
			forced: true,
			mod: {
				targetEnabled(card, player, target) {
					if (card.name === "shandian" && target.countCards("j") < 3) {
						return true;
					}
				},
			},
			group: ["diy_cbfj_ducai_discard", "diy_cbfj_ducai_shan", "diy_cbfj_ducai_leave"],
			subSkill: {
				discard: {
					audio: "yingzi",
					trigger: {
						player: "loseAfter",
						global: ["loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						if (event.diy_mougong_hold || event.getParent()?.diy_mougong_hold) {
							return false;
						}
						if (event.name !== "discard" && event.getParent()?.name !== "discard") {
							return false;
						}
						if (player.countCards("j") >= 3 || player.isDisabledJudge()) {
							return false;
						}
						const evt = event.getl(player);
						if (!evt?.cards2?.length) {
							return false;
						}
						return evt.cards2.some(card => get.position(card, true) === "d");
					},
					async content(event, trigger, player) {
						if (player.countCards("j") >= 3 || player.isDisabledJudge()) {
							return;
						}
						const evt = trigger.getl(player);
						const available = evt.cards2.filter(card => get.position(card, true) === "d");
						if (!available.length) {
							return;
						}
						let chosen = available[0];
						if (available.length > 1) {
							const { bool, links } = (await player
								.chooseCardButton({
									prompt: "妒才：选择一张牌当【闪电】置入你的判定区",
									cards: available,
									select: 1,
									forced: true,
									ai(button) {
										return get.value(button.link, player);
									},
								})
								.forResult()) ?? {};
							if (bool && links?.length) {
								chosen = links[0];
							}
						}
						await player.addJudge({ name: "shandian" }, [chosen]);
					},
				},
				shan: {
					audio: "yingzi",
					enable: ["chooseToUse", "chooseToRespond"],
					filterCard: true,
					position: "j",
					viewAs: { name: "shan" },
					viewAsFilter(player) {
						return player.countCards("j") > 0;
					},
					prompt: "将判定区的一张牌当【闪】使用或打出",
					check(card) {
						return 10 - get.value(card);
					},
					ai: {
						respondShan: true,
						skillTagFilter(player) {
							return player.countCards("j") > 0;
						},
					},
				},
				leave: {
					audio: "yingzi",
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					filter(event, player) {
						if (player.countCards("j") !== 0) {
							return false;
						}
						const evt = event.getl(player);
						return Boolean(evt && evt.js?.length > 0);
					},
					async cost(event, trigger, player) {
						const evt = trigger.getl(player);
						const leftCards: Card[] = evt.js.slice();
						const usable = leftCards.filter(c => player.hasUseTarget({ name: c.name, nature: c.nature, isCard: true }, false));
						if (!usable.length) {
							return;
						}
						const { bool, links } = (await player
							.chooseCardButton({
								prompt: "妒才：判定区已空，你可以视为使用其中一张牌",
								cards: usable,
								select: 1,
								ai(button) {
									return get.value(button.link, player);
								},
							})
							.forResult()) ?? {};
						event.result = {
							bool,
							cost_data: links?.[0],
						};
					},
					async content(event, trigger, player) {
						const card: Card | undefined = event.cost_data;
						if (!card) {
							return;
						}
						await player.chooseUseTarget({
							card: { name: card.name, nature: card.nature, isCard: true },
							addCount: false,
						});
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_cbfj_mougong: {
			audio: "fanjian",
			enable: "phaseUse",
			usable: 1,
			group: ["diy_cbfj_mougong_clear"],
			async content(event, trigger, player) {
				const { control } = (await player
					.chooseControl(["1", "2", "3", "4"])
					.set("prompt", "谋攻：选择摸牌数 M（1~4）")
					.set("ai", () => {
						const usedM: number[] = player.storage.diy_cbfj_mougong_m ?? [];
						const suits = new Set(player.getCards("he").map(c => get.suit(c))).size;
						for (const m of [2, 1, 3, 4]) {
							if (!usedM.includes(m) && suits + m >= m + 1) {
								return String(m);
							}
						}
						return "2";
					})
					.forResult()) ?? {};
				const m = Number(control || "1");
				if (!Array.isArray(player.storage.diy_cbfj_mougong_m)) {
					player.storage.diy_cbfj_mougong_m = [];
				}
				const isFirstM = !player.storage.diy_cbfj_mougong_m.includes(m);
				player.storage.diy_cbfj_mougong_m.add(m);
				await player.draw(m);

				if (!player.hasCards("he")) {
					return;
				}
				const { bool, cards } = (await player
					.chooseCard({
						prompt: `谋攻：弃置 1~4 张花色各不相同的牌（当前 M=${m}）`,
						position: "he",
						selectCard: [1, 4],
						complexCard: true,
						forced: true,
						filterCard(card) {
							for (const selected of ui.selected.cards) {
								if (get.suit(selected) === get.suit(card)) {
									return false;
								}
							}
							return lib.filter.cardDiscardable(card, player);
						},
						ai(card) {
							if (ui.selected.cards.length < m) {
								return 8 - get.value(card);
							}
							return 4 - get.value(card);
						},
					})
					.forResult()) ?? {};
				if (!bool || !cards?.length) {
					return;
				}
				const n = cards.length;
				if (n === 4) {
					// N=4：严格按顺序结算：先移入处理区（暂不触发妒才）→ 按玩家顺序依次使用 → 使用完成后依次检查判定区空位当闪电置入
					const loseEvt = player.lose({
						cards,
						position: ui.ordering,
					});
					loseEvt.set("diy_mougong_hold", true);
					await loseEvt;
					const remaining = cards.slice();
					const usedOrder: Card[] = [];
					while (remaining.length > 0 && player.isIn()) {
						let chosen = remaining[0];
						if (remaining.length > 1) {
							const res = await player
								.chooseCardButton({
									prompt: "谋攻：选择下一张要使用的牌",
									cards: remaining,
									select: 1,
									forced: true,
									ai(button) {
										return get.order(button.link, player);
									},
								})
								.forResult();
							if (res.bool && res.links?.length) {
								chosen = res.links[0];
							}
						}
						remaining.remove(chosen);
						usedOrder.push(chosen);
						if (player.hasUseTarget(chosen, false)) {
							await player.chooseUseTarget({
								card: chosen,
								cards: [chosen],
								addCount: false,
								forced: true,
							});
						}
					}
					for (const card of usedOrder) {
						if (!player.isIn() || player.countCards("j") >= 3 || player.isDisabledJudge()) {
							break;
						}
						const pos = get.position(card, true);
						if (pos === "o" || pos === "d") {
							await player.addJudge({ name: "shandian" }, [card]);
						}
					}
					const leftover = usedOrder.filter(c => get.position(c, true) === "o");
					if (leftover.length) {
						await game.cardsDiscard(leftover);
					}
				} else {
					await player.discard({
						cards,
						discarder: player,
					});
					if (n === 1) {
						const { bool: tBool, targets } = (await player
							.chooseTarget({
								prompt: "谋攻：对一名角色造成1点火焰伤害",
								forced: true,
								ai(target) {
									return get.damageEffect(target, player, player, "fire");
								},
							})
							.forResult()) ?? {};
						if (tBool && targets?.length) {
							await targets[0].damage({
								source: player,
								num: 1,
								nature: "fire",
							});
						}
					} else if (n === 2) {
						for (let i = 0; i < 2; i++) {
							if (!player.isIn() || !game.hasPlayer(p => p.hasCards("hej"))) {
								break;
							}
							const { bool: tBool, targets } = (await player
								.chooseTarget({
									prompt: `谋攻：选择一名角色弃置其区域内一张牌（第 ${i + 1}/2 张）`,
									filterTarget(card, player, target) {
										return target.hasCards("hej");
									},
									forced: true,
									ai(target) {
										const att = get.attitude(player, target);
										if (target.countCards("j") > 0 && att > 0) {
											return 5 + att;
										}
										return -att;
									},
								})
								.forResult()) ?? {};
							if (!tBool || !targets?.length) {
								break;
							}
							await player.discardPlayerCard({
								target: targets[0],
								position: "hej",
								forced: true,
							});
						}
					} else if (n === 3) {
						if (player.hasCards("hej")) {
							const res = await player
								.chooseCard({
									prompt: "谋攻：重铸你区域内至多三张牌",
									position: "hej",
									selectCard: [1, 3],
									ai(card) {
										if (get.position(card) === "j") {
											return 9;
										}
										return 5 - get.value(card);
									},
								})
								.forResult();
							if (res.bool && res.cards?.length) {
								await player.recast(res.cards);
							}
						}
					}
				}
				if (n >= m && isFirstM && player.isIn()) {
					const stat = player.getStat("skill");
					if (stat && stat.diy_cbfj_mougong) {
						delete stat.diy_cbfj_mougong;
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
						player.storage.diy_cbfj_mougong_m = [];
					},
				},
			},
			ai: {
				order: 8,
				result: {
					player: 2,
				},
				threaten: 1.8,
			},
		},
		// ================= 庞统 =================
		diy_tuzhi: {
			audio: "lianhuan",
			enable: "phaseUse",
			mark: true,
			marktext: "图",
			init(player) {
				player.storage.diy_tuzhi_num = 3;
				player.storage.diy_tuzhi_pool = [];
			},
			intro: {
				content(storage, player) {
					const n = player.storage.diy_tuzhi_num ?? 3;
					const valid = ((player.storage.diy_tuzhi_pool ?? []) as Card[]).filter(c => c && get.position(c, true) === "d");
					return `当前图志池容量：${valid.length}/${n}（上限7）<br>观看池：${valid.length ? get.translation(valid) : "无"}`;
				},
			},
			refillPool(player: Player): Card[] {
				const n: number = player.storage.diy_tuzhi_num ?? 3;
				const prev: Card[] = Array.isArray(player.storage.diy_tuzhi_pool) ? player.storage.diy_tuzhi_pool : [];
				// 保留仍在弃牌堆中的原有观看牌（一直不变，严格不超过当前上限 n）
				const pool = prev.filter(c => c && get.position(c, true) === "d").slice(0, n);
				const need = n - pool.length;
				if (need > 0) {
					const pile = Array.from(ui.discardPile.childNodes) as Card[];
					const candidates = pile.filter(c => c && !pool.includes(c));
					if (candidates.length) {
						const added = candidates
							.slice()
							.sort(() => Math.random() - 0.5)
							.slice(0, Math.min(need, candidates.length));
						pool.push(...added);
					}
				}
				player.storage.diy_tuzhi_pool = pool;
				player.markSkill("diy_tuzhi");
				return pool;
			},
			filter(event, player) {
				const pool = ((player.storage.diy_tuzhi_pool ?? []) as Card[]).filter(c => c && get.position(c, true) === "d");
				if (pool.length > 0) {
					return true;
				}
				return ui.discardPile.childNodes.length > 0;
			},
			async content(event, trigger, player) {
				const pool: Card[] = (lib.skill.diy_tuzhi as any).refillPool(player);
				if (!pool.length) {
					return;
				}
				await player.viewCards("图志", pool);
			},
			group: ["diy_tuzhi_match"],
			subSkill: {
				match: {
					audio: "lianhuan",
					trigger: {
						player: "useCard",
					},
					direct: true,
					filter(event, player) {
						const validPool = ((player.storage.diy_tuzhi_pool ?? []) as Card[]).filter(
							c => c && get.position(c, true) === "d"
						);
						if (!validPool.length) {
							return false;
						}
						const suit = get.suit(event.card);
						const num = get.number(event.card);
						return validPool.some(
							c => (suit && get.suit(c) === suit) || (num && get.number(c) === num)
						);
					},
					async content(event, trigger, player) {
						const validPool = ((player.storage.diy_tuzhi_pool ?? []) as Card[]).filter(
							c => c && get.position(c, true) === "d"
						);
						if (!validPool.length) {
							return;
						}
						const suit = get.suit(trigger.card);
						const num = get.number(trigger.card);
						const bothSameCard = validPool.some(
							c => Boolean(suit && get.suit(c) === suit) && Boolean(num && get.number(c) === num)
						);
						const n: number = player.storage.diy_tuzhi_num ?? 3;
						const bestInstant = Math.max(
							...validPool.map(c => Math.max(get.value(c, player), player.getUseValue(c)))
						);

						let doGain = false;
						let doGrow = false;
						if (n >= 7) {
							const { bool } =
								(await player
									.chooseBool("图志：是否获得观看池中仍在弃牌堆里的任意一张牌？")
									.set("ai", () => true)
									.forResult()) ?? {};
							doGain = Boolean(bool);
						} else {
							const controls = bothSameCard
								? ["获得一张牌", "观看数+1", "两项都选", "cancel2"]
								: ["获得一张牌", "观看数+1", "cancel2"];
							const { control } =
								(await player
									.chooseControl(controls)
									.set("prompt", bothSameCard ? "图志（同牌花色点数均相同）：可两项都选" : "图志：选择一项执行")
									.set("ai", () => {
										if (bothSameCard) {
											return "两项都选";
										}
										// 仅当池中全是低价值废牌（< 4.5）时才放弃拿牌换成长，绝不为了成长丢掉杀/拆/顺/决斗
										if (n < 7 && bestInstant < 4.5) {
											return "观看数+1";
										}
										return "获得一张牌";
									})
									.forResult()) ?? {};
							if (control === "获得一张牌") {
								doGain = true;
							} else if (control === "观看数+1") {
								doGrow = true;
							} else if (control === "两项都选") {
								doGain = true;
								doGrow = true;
							}
						}

						if (!doGain && !doGrow) {
							return;
						}
						player.logSkill("diy_tuzhi");
						if (doGain) {
							const { bool, links } =
								(await player
									.chooseCardButton({
										prompt: "图志：选择获得观看池中一张仍在弃牌堆里的牌",
										cards: validPool,
										select: 1,
										forced: true,
										ai(button) {
											const c: Card = button.link;
											return Math.max(get.value(c, player), player.getUseValue(c) + 1.5);
										},
									})
									.forResult()) ?? {};
							const chosen: Card = bool && links?.length ? links[0] : validPool[0];
							if (chosen && get.position(chosen, true) === "d") {
								(player.storage.diy_tuzhi_pool as Card[])?.remove(chosen);
								await player.gain(chosen, "gain2");
							}
						}
						if (doGrow && (player.storage.diy_tuzhi_num ?? 3) < 7) {
							player.storage.diy_tuzhi_num = Math.min(7, (player.storage.diy_tuzhi_num ?? 3) + 1);
						}
						// 消耗或扩容后立即随机补进弃牌堆新牌填满空位
						(lib.skill.diy_tuzhi as any).refillPool(player);
					},
				},
			},
			ai: {
				order: 9.5,
				result: {
					player(player) {
						// AI 仅在观看池未满且弃牌堆有新牌可补入时才点击【图志】，防止满池无限重看死循环
						const n = player.storage.diy_tuzhi_num ?? 3;
						const valid = ((player.storage.diy_tuzhi_pool ?? []) as Card[]).filter(
							c => c && get.position(c, true) === "d"
						);
						if (valid.length >= n) {
							return 0;
						}
						const pile = Array.from(ui.discardPile.childNodes) as Card[];
						return pile.some(c => c && !valid.includes(c)) ? 1 : 0;
					},
				},
				threaten: 1.8,
			},
		},
		diy_miaoce: {
			audio: "niepan",
			trigger: {
				global: "roundStart",
			},
			direct: true,
			mod: {
				cardUsable(card, player) {
					const suit = player.storage.diy_miaoce_nolimit;
					if (suit && get.suit(card) === suit) {
						return Infinity;
					}
				},
				targetInRange(card, player) {
					const suit = player.storage.diy_miaoce_nodist;
					if (suit && get.suit(card) === suit) {
						return true;
					}
				},
			},
			async content(event, trigger, player) {
				// 新轮开始先清理上一轮的花色加成
				delete player.storage.diy_miaoce_nolimit;
				delete player.storage.diy_miaoce_nodist;

				const hs = player.getCards("h");
				const nums = hs.map(c => get.number(c) || 0).filter(n => n > 0);
				const minNum = nums.length ? Math.min(...nums) : 0;
				const maxNum = nums.length ? Math.max(...nums) : 0;
				const midCards = hs.filter(c => {
					const n = get.number(c) || 0;
					return n > minNum && n < maxNum;
				});
				const hasOthers = game.hasPlayer(p => p !== player);

				const opt1 = "1.重铸手牌并使用一张";
				const opt2 = "2.展示中间点数调牌并平分";
				const opt3 = "3.选花色无次数/无距离";
				const controls: string[] = [];
				if (hs.length > 0) {
					controls.push(opt1);
				}
				if (midCards.length > 0 && hasOthers) {
					controls.push(opt2);
				}
				controls.push(opt3, "cancel2");

				const { control } =
					(await player
						.chooseControl(controls)
						.set("prompt", "妙策：每轮开始时，你可以选择一项执行")
						.set("ai", () => {
							// 若有中间点数 >= 6 且队友手牌少可大幅补牌平分，优先选 2
							if (controls.includes(opt2)) {
								const goodMid = midCards.some(c => {
									const n = get.number(c) || 0;
									return n >= 6 && n <= 10;
								});
								const needyFriend = game.hasPlayer(
									p => p !== player && get.attitude(player, p) > 0 && p.countCards("h") <= 3
								);
								if (goodMid && needyFriend) {
									return opt2;
								}
							}
							// 若手牌中有多张同花色输出牌，选 3 爆发
							const atkBySuit: Record<string, number> = {};
							for (const c of hs) {
								if (get.tag(c, "damage") > 0) {
									const s = get.suit(c);
									if (s) {
										atkBySuit[s] = (atkBySuit[s] ?? 0) + 1;
									}
								}
							}
							if (Object.values(atkBySuit).some(cnt => cnt >= 2)) {
								return opt3;
							}
							// 否则若手牌偏卡手（至少 2 张低价值牌）选 1 重铸抢先手
							if (controls.includes(opt1) && hs.filter(c => get.value(c, player) < 5.5).length >= 2) {
								return opt1;
							}
							return opt3;
						})
						.forResult()) ?? {};

				if (!control || control === "cancel2") {
					return;
				}
				player.logSkill("diy_miaoce");

				if (control === opt1) {
					const { bool, cards } =
						(await player
							.chooseCard({
								prompt: "妙策：选择重铸任意张手牌（随后可使用其中一张重铸得到的牌）",
								position: "h",
								selectCard: [1, Infinity],
								ai(card) {
									return 6 - get.value(card, player);
								},
							})
							.forResult()) ?? {};
					if (bool && cards?.length) {
						const beforeSet = new Set(player.getCards("h"));
						await player.recast(cards);
						const drawn = player.getCards("h").filter(c => !beforeSet.has(c));
						if (drawn.length && drawn.some(c => player.hasUseTarget(c))) {
							await player.chooseToUse({
								prompt: "妙策：你可以立即使用其中一张重铸得到的牌",
								filterCard(card) {
									return drawn.includes(card);
								},
							});
						}
					}
				} else if (control === opt2) {
					const { bool, cards } =
						(await player
							.chooseCard({
								prompt: "妙策：选择展示一张点数不为最大且不为最小的手牌",
								position: "h",
								selectCard: 1,
								forced: true,
								filterCard(card) {
									return midCards.includes(card);
								},
								ai(card) {
									const n = get.number(card) || 0;
									// 优先选 5~8 点给队友补牌或压制高牌敌人
									return 10 - Math.abs(n - 7);
								},
							})
							.forResult()) ?? {};
					const shownCard: Card = bool && cards?.length ? cards[0] : midCards[0];
					if (!shownCard) {
						return;
					}
					await player.showCards([shownCard], `${get.translation(player)}发动【妙策】展示了${get.translation(shownCard)}`);
					const targetNum = get.number(shownCard) || 1;
					const { bool: tBool, targets } =
						(await player
							.chooseTarget({
								prompt: `妙策：选择一名其他角色，令其将手牌数调整至${targetNum}张`,
								filterTarget: lib.filter.notMe,
								forced: true,
								ai(target) {
									const diff = targetNum - target.countCards("h");
									return diff * get.attitude(player, target);
								},
							})
							.forResult()) ?? {};
					const target: Player | undefined = tBool && targets?.length ? targets[0] : undefined;
					if (!target?.isIn()) {
						return;
					}
					const curH = target.countCards("h");
					if (curH < targetNum) {
						await target.draw(targetNum - curH);
					} else if (curH > targetNum) {
						await target.chooseToDiscard("h", curH - targetNum, true);
					}
					if (!player.isIn() || !target.isIn()) {
						return;
					}
					const gap = Math.abs(player.countCards("h") - target.countCards("h"));
					if (gap > 1) {
						const { bool: splitBool } =
							(await player
								.chooseBool(`妙策：是否与${get.translation(target)}平分手牌数量？`)
								.set("ai", () => {
									const myH = player.countCards("h");
									const tH = target.countCards("h");
									if (tH > myH) {
										return true;
									}
									return get.attitude(player, target) > 0;
								})
								.forResult()) ?? {};
						if (splitBool) {
							const myH = player.countCards("h");
							const tH = target.countCards("h");
							const giveCount = Math.floor(Math.abs(myH - tH) / 2);
							if (giveCount > 0) {
								const giver = myH > tH ? player : target;
								const receiver = myH > tH ? target : player;
								const { bool: gBool, cards: gCards } =
									(await giver
										.chooseCard({
											prompt: `妙策：请交给${get.translation(receiver)}${giveCount}张手牌`,
											position: "h",
											selectCard: giveCount,
											forced: true,
											ai(card) {
												return get.attitude(giver, receiver) > 0
													? get.value(card, receiver)
													: 10 - get.value(card, giver);
											},
										})
										.forResult()) ?? {};
								if (gBool && gCards?.length) {
									await giver.give(gCards, receiver);
								}
							}
						}
					}
				} else if (control === opt3) {
					const suitControls = ["spade2", "heart2", "club2", "diamond2"];
					const pickNoLimitSuit = (): string => {
						const counts: Record<string, number> = { spade: 0, heart: 0, club: 0, diamond: 0 };
						for (const c of player.getCards("h")) {
							const s = get.suit(c);
							if (s && s in counts) {
								if (c.name === "sha") counts[s] += 5;
								else if (c.name === "jiu") counts[s] += 2;
								else if (get.tag(c, "damage") > 0) counts[s] += 1;
							}
						}
						let best = "spade";
						for (const s of Object.keys(counts)) {
							if (counts[s] > counts[best]) {
								best = s;
							}
						}
						return `${best}2`;
					};
					const pickNoDistSuit = (): string => {
						const counts: Record<string, number> = { spade: 0, heart: 0, club: 0, diamond: 0 };
						for (const c of player.getCards("h")) {
							const s = get.suit(c);
							if (s && s in counts) {
								if (c.name === "sha") counts[s] += 4;
								else if (c.name === "shunshou" || c.name === "bingliang") counts[s] += 3;
								else counts[s] += 0.5;
							}
						}
						let best = "spade";
						for (const s of Object.keys(counts)) {
							if (counts[s] > counts[best]) {
								best = s;
							}
						}
						return `${best}2`;
					};
					const { control: c1 } =
						(await player
							.chooseControl(suitControls)
							.set("prompt", "妙策：选择一种花色，本轮你使用此花色的牌无次数限制")
							.set("ai", pickNoLimitSuit)
							.forResult()) ?? {};
					const { control: c2 } =
						(await player
							.chooseControl(suitControls)
							.set("prompt", "妙策：选择一种花色，本轮你使用此花色的牌无距离限制")
							.set("ai", pickNoDistSuit)
							.forResult()) ?? {};
					if (c1) {
						player.storage.diy_miaoce_nolimit = c1.slice(0, -1);
					}
					if (c2) {
						player.storage.diy_miaoce_nodist = c2.slice(0, -1);
					}
					game.log(
						player,
						"本轮",
						get.translation(player.storage.diy_miaoce_nolimit),
						"无次数限制，",
						get.translation(player.storage.diy_miaoce_nodist),
						"无距离限制"
					);
				}
			},
			ai: {
				threaten: 1.7,
			},
		},
		// ================= 鲁肃 =================
		diy_heji: {
			audio: "haoshi",
			usable: 2,
			trigger: {
				global: "useCardAfter",
			},
			filter(event, player) {
				const dealtDamage = game.getGlobalHistory(
					"everything",
					(evt: any) => evt.name === "damage" && (evt.num ?? 0) > 0 && evt.getParent?.("useCard") === event
				).length > 0;
				if (dealtDamage) {
					return false;
				}
				const cards = (event.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
				if (!cards.length) {
					return false;
				}
				const players = game.filterPlayer();
				if (!players.length) {
					return false;
				}
				const maxH = Math.max(...players.map(p => p.countCards("h")));
				const maxPlayers = players.filter(p => p.countCards("h") === maxH);
				const isSoleMax = (p: Player) => maxPlayers.length === 1 && maxPlayers[0] === p;
				return players.some(p => !isSoleMax(p));
			},
			async cost(event, trigger, player) {
				const cards = (trigger.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
				const players = game.filterPlayer();
				const maxH = Math.max(...players.map(p => p.countCards("h")));
				const maxPlayers = players.filter(p => p.countCards("h") === maxH);
				const isSoleMax = (p: Player) => maxPlayers.length === 1 && maxPlayers[0] === p;
				event.result =
					(await player
						.chooseTarget({
							prompt: `和计：可以将${get.translation(cards)}交给一名手牌数不为全场唯一最多的角色`,
							filterTarget(card, p, target) {
								return !isSoleMax(target);
							},
							ai(target) {
								const att = get.attitude(player, target);
								const totalVal = cards.reduce((sum: number, c: Card) => sum + get.value(c, target), 0);
								if (att > 0) {
									let score = totalVal * 1.4;
									if (target === player) {
										score += 1.5;
									}
									if (target.hp <= 2) {
										score += 1.8;
									}
									if (target.countCards("h") <= 1) {
										score += 2;
									}
									return score;
								}
								// 低价值牌可用来把敌方推上全场最多手牌，便于【讨州】触发
								if (totalVal <= 3 && target.countCards("h") >= maxH - 1 && target.countCards("h") < maxH) {
									return 0.6;
								}
								return -totalVal;
							},
						})
						.forResult()) ?? {};
			},
			async content(event, trigger, player) {
				const target = event.targets?.[0];
				if (!target || !target.isIn()) {
					return;
				}
				const cards = (trigger.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
				if (cards.length) {
					await target.gain(cards, "gain2");
				}
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_taozhou: {
			audio: "dimeng",
			zhuanhuanji: true,
			mark: true,
			marktext: "讨",
			intro: {
				content(storage) {
					return storage
						? "阴：弃置其至多两张牌，然后令其将手牌数一半（向下取整）的牌交给一名手牌数最少的其他角色。"
						: "阳：弃置你至多两张牌（记为X），令其摸两张牌，然后令其与另一名其他角色（不能选择你）各交换至多2X张手牌（不足则全换）。";
				},
			},
			trigger: {
				global: "phaseUseBegin",
			},
			filter(event, player) {
				const current = event.player;
				if (!current || !current.isIn()) {
					return false;
				}
				const players = game.filterPlayer();
				if (!players.length) {
					return false;
				}
				const maxH = Math.max(...players.map(p => p.countCards("h")));
				if (current.countCards("h") < maxH) {
					return false;
				}
				const isYin = Boolean(player.storage.diy_taozhou);
				if (!isYin) {
					return player.countDiscardableCards(player, "he") > 0 && game.hasPlayer(t => t !== player && t !== current);
				}
				return current.countDiscardableCards(player, "he") > 0 || (current.countCards("h") >= 2 && game.hasPlayer(t => t !== current));
			},
			async cost(event, trigger, player) {
				const current = trigger.player;
				const isYin = Boolean(player.storage.diy_taozhou);
				if (!isYin) {
					const maxDiscard = Math.min(2, player.countDiscardableCards(player, "he"));
					const { bool, cards } =
						(await player
							.chooseToDiscard({
								position: "he",
								selectCard: [1, maxDiscard],
								prompt: `讨州（阳）：可弃置至多两张牌（记为X），令${get.translation(current)}摸两张牌并与另一名其他角色交换至多2X张手牌`,
								chooseonly: true,
								ai(card) {
									const att = get.attitude(player, current);
									const swapPool = game.filterPlayer(t => t !== player && t !== current);
									if (!swapPool.length) {
										return 0;
									}
									const currentAfter = current.countCards("h") + 2;
									if (att < 0) {
										const bestAlly = swapPool
											.filter(t => get.attitude(player, t) > 0)
											.sort((a, b) => a.countCards("h") - b.countCards("h"))[0];
										if (!bestAlly) {
											return 0;
										}
										const diff = currentAfter - bestAlly.countCards("h");
										if (diff < 2) {
											return 0;
										}
										// 差值 >= 4 时弃 2 张换 4 张；否则弃 1 张换 2 张即可
										const wantX = diff >= 4 ? 2 : 1;
										if (ui.selected.cards.length >= wantX) {
											return 0;
										}
										return 7 - get.value(card, player);
									}
									if (current === player) {
										const needyAlly = swapPool
											.filter(t => get.attitude(player, t) > 0)
											.sort((a, b) => a.countCards("h") - b.countCards("h"))[0];
										if (!needyAlly || currentAfter - needyAlly.countCards("h") < 3) {
											return 0;
										}
										if (ui.selected.cards.length >= 1) {
											return 0;
										}
										return 6 - get.value(card, player);
									}
									return 0;
								},
							})
							.forResult()) ?? {};
					event.result = { bool: Boolean(bool && cards?.length), cards: cards ?? [] };
					return;
				}
				const prompt = `讨州（阴）：是否弃置${get.translation(current)}至多两张牌，并令其交出一半手牌给手牌数最少的其他角色？`;
				const { bool } =
					(await player
						.chooseBool(prompt)
						.set("ai", () => get.attitude(player, current) < 0)
						.forResult()) ?? {};
				event.result = { bool: Boolean(bool) };
			},
			async content(event, trigger, player) {
				const current = trigger.player;
				const isYin = Boolean(player.storage.diy_taozhou);
				player.changeZhuanhuanji("diy_taozhou");
				if (!current || !current.isIn()) {
					return;
				}
				if (!isYin) {
					const discarded: Card[] = event.cards ?? [];
					const x = discarded.length;
					if (x > 0) {
						await player.discard(discarded);
					}
					if (!current.isIn()) {
						return;
					}
					await current.draw(2);
					if (!current.isIn() || x <= 0) {
						return;
					}
					const swapPool = game.filterPlayer(t => t !== player && t !== current);
					if (!swapPool.length) {
						return;
					}
					let swapTarget = swapPool[0];
					if (swapPool.length > 1) {
						const { bool, targets } =
							(await player
								.chooseTarget({
									prompt: `讨州（阳）：选择一名角色与${get.translation(current)}交换至多${2 * x}张手牌（不能选择你自己）`,
									forced: true,
									filterTarget(card, p, target) {
										return target !== player && target !== current;
									},
									ai(target) {
										const tAtt = get.attitude(player, target);
										const cAtt = get.attitude(player, current);
										if (cAtt < 0) {
											return tAtt > 0 ? 20 - target.countCards("h") * 2 : -10;
										}
										return tAtt > 0 ? 15 - target.countCards("h") : -20;
									},
								})
								.forResult()) ?? {};
						if (bool && targets?.length) {
							swapTarget = targets[0];
						}
					}
					if (swapTarget && swapTarget.isIn() && current.isIn()) {
						const limit = 2 * x;
						const h1 = current.countCards("h");
						const h2 = swapTarget.countCards("h");
						if (h1 <= limit && h2 <= limit) {
							await current.swapHandcards(swapTarget);
						} else {
							let cards1: Card[] = current.getCards("h").slice();
							if (h1 > limit) {
								const r1 =
									(await current
										.chooseCard("h", limit, true, `讨州：选择${limit}张手牌与${get.translation(swapTarget)}交换`)
										.set("ai", (c: Card) => (get.attitude(current, swapTarget) > 0 ? get.value(c, swapTarget) : 8 - get.value(c, current)))
										.forResult()) ?? {};
								if (r1.bool && r1.cards?.length) {
									cards1 = r1.cards.slice();
								} else {
									cards1 = cards1.slice(0, limit);
								}
							}
							let cards2: Card[] = swapTarget.getCards("h").slice();
							if (h2 > limit) {
								const r2 =
									(await swapTarget
										.chooseCard("h", limit, true, `讨州：选择${limit}张手牌与${get.translation(current)}交换`)
										.set("ai", (c: Card) => (get.attitude(swapTarget, current) > 0 ? get.value(c, current) : 8 - get.value(c, swapTarget)))
										.forResult()) ?? {};
								if (r2.bool && r2.cards?.length) {
									cards2 = r2.cards.slice();
								} else {
									cards2 = cards2.slice(0, limit);
								}
							}
							if (cards1.length) {
								await current.lose(cards1, ui.ordering);
							}
							if (cards2.length) {
								await swapTarget.lose(cards2, ui.ordering);
							}
							if (cards1.length && swapTarget.isIn()) {
								await swapTarget.gain(cards1, current, "giveAuto");
							}
							if (cards2.length && current.isIn()) {
								await current.gain(cards2, swapTarget, "giveAuto");
							}
						}
					}
				} else {
					const canDiscard = current.countDiscardableCards(player, "he");
					if (canDiscard > 0) {
						await player.discardPlayerCard(current, "he", Math.min(2, canDiscard), true);
					}
					if (!current.isIn()) {
						return;
					}
					const giveNum = Math.floor(current.countCards("h") / 2);
					const others = game.filterPlayer(p => p !== current);
					if (giveNum > 0 && others.length) {
						const minH = Math.min(...others.map(p => p.countCards("h")));
						const minOthers = others.filter(p => p.countCards("h") === minH);
						let receiver = minOthers[0];
						if (minOthers.length > 1) {
							const { bool, targets } =
								(await player
									.chooseTarget({
										prompt: `讨州（阴）：选择一名手牌数最少的角色获得${get.translation(current)}的 ${giveNum} 张手牌`,
										forced: true,
										filterTarget(card, p, target) {
											return minOthers.includes(target);
										},
										ai(target) {
											const att = get.attitude(player, target);
											return att > 0 ? 10 + (target === player ? 2 : 0) : -5;
										},
									})
									.forResult()) ?? {};
							if (bool && targets?.length) {
								receiver = targets[0];
							}
						}
						if (receiver && receiver.isIn() && current.countCards("h") >= giveNum) {
							const { bool: gBool, cards: gCards } =
								(await current
									.chooseCard("h", giveNum, true, `讨州：请将 ${giveNum} 张手牌交给${get.translation(receiver)}`)
									.set("ai", (card: Card) => {
										return get.attitude(current, receiver) > 0 ? get.value(card, receiver) : 8 - get.value(card, current);
									})
									.forResult()) ?? {};
							if (gBool && gCards?.length) {
								await current.give(gCards, receiver);
							}
						}
					}
				}
			},
			ai: {
				threaten: 2.0,
			},
		},
	},
	translate: {
		diy_cbfj_mou_huanggai: "谋黄盖",
		diy_cbfj_lusu: "鲁肃",
		diy_heji: "和计",
		diy_heji_info:
			"每回合限两次，当一张牌结算完成后，若此牌未造成伤害且实体牌仍在弃牌堆中，你可以将此牌交给一名手牌数不为全场唯一最多的角色（可包括你自己）。",
		diy_taozhou: "讨州",
		diy_taozhou_info:
			"转换技，每名手牌数全场最多（含并列）的角色出牌阶段开始时，你可以：阳，弃置你至多两张牌（记为X），令其摸两张牌并令其与另一名其他角色（不能选择你）各交换至多2X张手牌（不足则全换）；阴，弃置其至多两张牌，然后令其将手牌数一半（向下取整）的牌交给一名手牌数最少的其他角色。",
		diy_cbfj_pangtong: "庞统",
		diy_tuzhi: "图志",
		diy_tuzhi_match: "图志",
		diy_tuzhi_info:
			"出牌阶段，你可以随机观看至多3张本轮进入过弃牌堆且未以此法观看过的牌。你使用牌时，若与观看到的仍在弃牌堆里的牌点数或花色相同，你可以选择一项：①获得其中任意一张牌；②令【图志】观看牌数+1（至多加至7，达到7时此项删去）。若与同一张观看牌的点数和花色均相同，你可以两项都选。",
		diy_miaoce: "妙策",
		diy_miaoce_info:
			"每轮开始时，你可以选择一项：1.重铸任意张手牌，然后你可以使用其中一张重铸得到的牌；2.展示一张手牌中点数不为最大且不为最小的牌，令一名其他角色将手牌数调整至与该牌点数相同，然后你可以与其平分手牌数量（手牌多的一方交给少的一方牌，相差1以内则不给）；3.选择一个花色本轮你使用无次数限制，再选择一个花色本轮你使用无距离限制。",
		diy_cbfj_zhaxiang: "诈降",
		diy_cbfj_zhaxiang_info:
			"出牌阶段限一次，X初始为2（下限0，上限3；X为0时本回合失效）。你依次选择X项并立即执行（不可重复，且实时读取当前X）：1.将弃牌堆中X种牌名的牌依次对自己使用（每回合每种牌名限一次）；2.失去X点体力，令本回合下一张【杀】无次数限制；3.重铸任意角色区域共计X张牌并横置这些角色。你造成伤害后，回复1点体力，且若本技能未失效则视为未发动过。",
		diy_cbfj_kurou: "苦肉",
		diy_cbfj_kurou_info:
			"锁定技，你受到的伤害+1。你的体力值变化时，你可以选择一项：1.摸两张牌并令【诈降】的X-1（最低为0）；2.弃置两张牌并令【诈降】的X+1（最高为3）。",
		diy_cbfj_zhouyu: "周瑜",
		diy_cbfj_ducai: "妒才",
		diy_cbfj_ducai_info:
			"锁定技，你的牌被弃置后，将其中一张当【闪电】置入你的判定区（无视同名限制，但判定区至多3张）。你可以将判定区的牌当【闪】使用或打出。牌离开你的判定区后，若此时你的判定区为空，你可以视为使用其中一张牌。",
		diy_cbfj_mougong: "谋攻",
		diy_cbfj_mougong_info:
			"出牌阶段限一次，你摸M张牌（1≤M≤4），然后弃置N张花色各不相同的牌（1≤N≤4）：N=1，对一名角色造成1点火焰伤害；N=2，弃置任意角色区域共计两张牌；N=3，重铸自己区域至多三张牌；N=4，依次使用这4张牌，随后按使用顺序将其中可置入的牌当【闪电】置入判定区（满3张则不放）。若N≥M且本回合首次以此法摸M张牌，此技能视为未发动过。",
	},
};
