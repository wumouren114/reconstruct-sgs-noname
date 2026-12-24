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
	},
	characterTitle: {
		diy_cbfj_mou_huanggai: "赤壁燃躯",
		diy_cbfj_zhouyu: "英才掣电",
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
					const { control } = await player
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
						.forResult();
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
							const { bool, links } = await player
								.chooseCardButton({
									prompt: `诈降：选择至多${need}种牌名的牌依次对自己使用`,
									cards: candidates,
									selectButton: [1, need],
									forced: true,
									ai(button) {
										return get.effect(player, button.link, player, player);
									},
								})
								.forResult();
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
							const { bool, targets } = await player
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
								.forResult();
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
						const { control } = await player
							.chooseControl(controls)
							.set("prompt", `苦肉（当前 X=${curX}）：选择一项`)
							.set("ai", () => {
								if (canPlus && curX <= 1 && player.countCards("h") >= 4) {
									return "弃两张牌并令X+1";
								}
								return "摸两张牌并令X-1";
							})
							.forResult();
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
							const { bool } = await player
								.chooseToDiscard({
									prompt: "苦肉：弃置两张牌，令【诈降】的X+1",
									position: "he",
									selectCard: 2,
									forced: true,
									ai(card) {
										return 6 - get.value(card);
									},
								})
								.forResult();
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
							const { bool, links } = await player
								.chooseCardButton({
									prompt: "妒才：选择一张牌当【闪电】置入你的判定区",
									cards: available,
									selectButton: 1,
									forced: true,
									ai(button) {
										return get.value(button.link, player);
									},
								})
								.forResult();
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
						const { bool, links } = await player
							.chooseCardButton({
								prompt: "妒才：判定区已空，你可以视为使用其中一张牌",
								cards: usable,
								selectButton: 1,
								ai(button) {
									return get.value(button.link, player);
								},
							})
							.forResult();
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
				const { control } = await player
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
					.forResult();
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
				const { bool, cards } = await player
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
					.forResult();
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
									selectButton: 1,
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
						const { bool: tBool, targets } = await player
							.chooseTarget({
								prompt: "谋攻：对一名角色造成1点火焰伤害",
								forced: true,
								ai(target) {
									return get.damageEffect(target, player, player, "fire");
								},
							})
							.forResult();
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
							const { bool: tBool, targets } = await player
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
								.forResult();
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
	},
	translate: {
		diy_cbfj_mou_huanggai: "谋黄盖",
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
