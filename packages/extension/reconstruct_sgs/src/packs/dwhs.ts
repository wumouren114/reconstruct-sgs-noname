import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const dwhsPack: PackBundle = {
	sortKey: "reconstruct_sgs_dwhs",
	sortName: "东吴后枢",
	character: {
		diy_dwhs_zhugeke: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_dwhs_aoxing", "diy_dwhs_jingong"],
			img: "extension/reconstruct_sgs/image/character/diy_dwhs_zhugeke.webp",
		},
		diy_dwhs_mou_lukang: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_dwhs_qianxing", "diy_dwhs_keshou", "diy_dwhs_shiju"],
			img: "extension/reconstruct_sgs/image/character/diy_dwhs_mou_lukang.webp",
		},
		diy_dwhs_luxun: {
			sex: "male",
			group: "wu",
			hp: 3,
			skills: ["diy_qianxun", "diy_lianying", "diy_zhanhuo"],
			img: "extension/reconstruct_sgs/image/character/diy_dwhs_luxun.webp",
		},
	},
	characterTitle: {
		diy_dwhs_zhugeke: "傲才凌世",
		diy_dwhs_mou_lukang: "谦守西陵",
		diy_dwhs_luxun: "焰锁连营",
	},
	skill: {
		// ================= 诸葛恪 =================
		diy_dwhs_aoxing: {
			audio: "aocai",
			locked: true,
			mark: true,
			marktext: "傲",
			init(player) {
				player.storage.diy_dwhs_aoxing_num = 4;
				player.markSkill("diy_dwhs_aoxing");
			},
			intro: {
				name: "傲行 · 牌堆顶",
				markcount(storage, player) {
					return Math.max(1, player?.storage?.diy_dwhs_aoxing_num ?? 4);
				},
				mark(dialog, storage, player) {
					const num = Math.max(1, player?.storage?.diy_dwhs_aoxing_num ?? 4);
					const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
					dialog.addText(`当前傲行可观看牌堆顶 ${num} 张牌（当前牌堆顶 ${top.length} 张）`);
					if (player === game.me) {
						if (top.length) {
							dialog.add([top, "card"]);
						}
					}
				},
				content(storage, player) {
					const num = Math.max(1, player?.storage?.diy_dwhs_aoxing_num ?? 4);
					if (player === game.me) {
						const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
						return `当前傲行观看数：${num}<br>牌堆顶：${get.translation(top)}`;
					}
					return `当前傲行观看牌堆顶数量：${num}`;
				},
			},
			enable: ["chooseToUse", "chooseToRespond"],
			filter(event, player) {
				const num = Math.max(1, player.storage.diy_dwhs_aoxing_num ?? 4);
				const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
				if (!top.length) {
					return false;
				}
				if (top.some(c => get.type(c) !== "equip" && event.filterCard(c, player, event))) {
					return true;
				}
				// 真人玩家在自己出牌阶段始终可点开【傲行】刷新查看当前牌堆顶 num 张牌
				return player === game.me && event.type === "phase" && _status.currentPhase === player;
			},
			chooseButton: {
				dialog(event, player) {
					const num = Math.max(1, player.storage.diy_dwhs_aoxing_num ?? 4);
					const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
					return ui.create.dialog(`傲行：牌堆顶${num}张牌（可使用或打出其中的非装备牌）`, [top, "card"]);
				},
				filter(button, player) {
					const card: Card = button.link;
					if (get.type(card) === "equip") {
						return false;
					}
					const evt = get.event().getParent();
					if (typeof evt?.filterCard === "function") {
						return evt.filterCard(card, player, evt);
					}
					return player.hasUseTarget(card);
				},
				check(button) {
					const player = get.player();
					return player.getUseValue(button.link);
				},
				backup(links) {
					const card: Card = links[0];
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: card,
						onuse(result) {
							result.cards = [card];
						},
						onrespond(result) {
							result.cards = [card];
						},
					};
				},
				prompt(links) {
					return `傲行：使用或打出牌堆顶的${get.translation(links[0])}`;
				},
			},
			group: ["diy_dwhs_aoxing_damage", "diy_dwhs_aoxing_reset", "diy_dwhs_aoxing_refresh"],
			subSkill: {
				refresh: {
					trigger: {
						player: ["useCardAfter", "drawAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						if (!player.storage.diy_dwhs_aoxing_num || player.storage.diy_dwhs_aoxing_num < 1) {
							player.storage.diy_dwhs_aoxing_num = 4;
						}
						player.updateMark("diy_dwhs_aoxing");
					},
				},
				damage: {
					audio: "aocai",
					trigger: {
						source: "damageSource",
						player: "damageEnd",
					},
					forced: true,
					filter(event) {
						return Boolean(event.card);
					},
					async content(event, trigger, player) {
						const num = player.storage.diy_dwhs_aoxing_num ?? 4;
						const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
						if (top.length) {
							const { bool, links } = (await player
								.chooseCardButton({
									prompt: `傲行：你可以将牌堆顶${num}张牌中的任意张置于牌堆底`,
									cards: top,
									select: [1, top.length],
									ai(button) {
										return get.value(button.link, player) < 4 ? 1 : 0;
									},
								})
								.forResult()) ?? {};
							if (bool && links?.length) {
								for (const c of links) {
									ui.cardPile.appendChild(c);
								}
								game.log(player, `将牌堆顶的${links.length}张牌置于了牌堆底`);
							}
						}
						player.storage.diy_dwhs_aoxing_num = Math.max(1, num - 1);
						player.markSkill("diy_dwhs_aoxing");
					},
				},
				reset: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_dwhs_aoxing_num = 4;
						player.markSkill("diy_dwhs_aoxing");
					},
				},
			},
			ai: {
				order: 7,
				save: true,
				respondSha: true,
				respondShan: true,
				threaten: 1.9,
			},
		},
		diy_dwhs_jingong: {
			audio: "duwu",
			enable: "phaseUse",
			filter(event, player) {
				const shown: string[] = player.storage.diy_dwhs_jingong_suits ?? [];
				return player.hasCards("h", c => {
					const s = get.suit(c);
					return Boolean(s) && !shown.includes(s);
				});
			},
			mod: {
				cardUsable(card, player) {
					const shown: string[] = player.storage.diy_dwhs_jingong_suits ?? [];
					const suit = get.suit(card);
					if (suit && shown[2] === suit) {
						return Infinity;
					}
				},
			},
			group: ["diy_dwhs_jingong_use", "diy_dwhs_jingong_clear"],
			async content(event, trigger, player) {
				if (!Array.isArray(player.storage.diy_dwhs_jingong_suits)) {
					player.storage.diy_dwhs_jingong_suits = [];
				}
				const shown: string[] = player.storage.diy_dwhs_jingong_suits;
				const availableSuits = Array.from(
					new Set(
						player
							.getCards("h")
							.map(c => get.suit(c))
							.filter(s => Boolean(s) && !shown.includes(s))
					)
				);
				if (!availableSuits.length) {
					return;
				}
				const controls = availableSuits.map(s => `${s}2`);
				const nextX = shown.length + 1;
				const { control } = (await player
					.chooseControl(controls)
					.set("prompt", `矜攻（第 ${nextX} 种花色）：选择展示该花色所有手牌`)
					.set("ai", () => {
						const handCards = player.getCards("h");
						let best = controls[0];
						let bestScore = -Infinity;
						for (const s of availableSuits) {
							const sCards = handCards.filter(c => get.suit(c) === s);
							let atk = 0;
							let selfOnly = 0;
							let usable = 0;
							for (const c of sCards) {
								if (!player.hasUseTarget(c)) {
									continue;
								}
								usable++;
								if (get.tag(c, "damage") > 0 || ["guohe", "shunshou", "tiesuo", "juedou", "lebu", "bingliang"].includes(c.name)) {
									atk++;
								} else if (["tao", "jiu", "wuzhong"].includes(c.name) || get.type(c) === "equip") {
									selfOnly++;
								}
							}
							let score = 0;
							if (nextX === 1) {
								score = atk * 3 - selfOnly * 4 + usable * 0.3;
							} else if (nextX === 2) {
								score = usable * 2.5 + selfOnly * 1.5;
							} else if (nextX === 3) {
								score = atk * 3 - selfOnly * 5;
							} else {
								score = usable * 2 + atk * 2;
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
				await player.showCards(suitCards, `${get.translation(player)}发动【矜攻】展示了第${nextX}种花色`);
				shown.push(chosenSuit);
			},
			subSkill: {
				use: {
					audio: "duwu",
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter(event, player) {
						const shown: string[] = player.storage.diy_dwhs_jingong_suits ?? [];
						const suit = get.suit(event.card);
						return Boolean(suit) && shown.includes(suit);
					},
					async content(event, trigger, player) {
						const shown: string[] = player.storage.diy_dwhs_jingong_suits ?? [];
						const suit = get.suit(trigger.card);
						const x = shown.indexOf(suit) + 1;
						if (x === 1) {
							const validTargets = (trigger.targets ?? []).filter((t: Player) => t.isIn() && t.hasCards("he"));
							if (validTargets.length) {
								let target = validTargets[0];
								if (validTargets.length > 1) {
									const { bool, targets } = (await player
										.chooseTarget({
											prompt: "矜攻（X=1）：弃置一名目标角色一张牌",
											filterTarget(card, player, t) {
												return validTargets.includes(t);
											},
											forced: true,
											ai(t) {
												return -get.attitude(player, t);
											},
										})
										.forResult()) ?? {};
									if (bool && targets?.length) {
										target = targets[0];
									}
								}
								await player.discardPlayerCard({
									target,
									position: "he",
									forced: true,
								});
							}
						} else if (x === 2) {
							const cur = player.storage.diy_dwhs_aoxing_num ?? 4;
							player.storage.diy_dwhs_aoxing_num = Math.min(7, cur + 1);
							player.markSkill("diy_dwhs_aoxing");
						} else if (x === 3) {
							await player.loseHp(1);
						} else if (x === 4) {
							trigger.effectCount = (trigger.effectCount ?? 1) + 1;
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_dwhs_jingong_suits = [];
					},
				},
			},
			ai: {
				order: 9,
				result: {
					player(player) {
						const shown: string[] = player.storage.diy_dwhs_jingong_suits ?? [];
						const handCards = player.getCards("h");
						const avail = Array.from(new Set(handCards.map(c => get.suit(c)).filter(s => Boolean(s) && !shown.includes(s))));
						if (!avail.length) {
							return 0;
						}
						let maxAtk = 0;
						let bestX1Score = -Infinity;
						for (const s of avail) {
							const sCards = handCards.filter(c => get.suit(c) === s && player.hasUseTarget(c));
							const atk = sCards.filter(c => get.tag(c, "damage") > 0 || ["guohe", "shunshou", "tiesuo", "juedou"].includes(c.name)).length;
							const selfOnly = sCards.filter(c => ["tao", "jiu", "wuzhong"].includes(c.name) || get.type(c) === "equip").length;
							if (atk > maxAtk) {
								maxAtk = atk;
							}
							const sc = atk * 3 - selfOnly * 4 + sCards.length * 0.3;
							if (sc > bestX1Score) {
								bestX1Score = sc;
							}
						}
						if (shown.length === 0) {
							return maxAtk >= 1 && bestX1Score > 0 ? 2 : 0;
						}
						if (shown.length === 1) {
							return 1.8;
						}
						if (shown.length === 2) {
							const hasHeal = player.hasCards("h", c => c.name === "tao" || c.name === "jiu");
							const enemies = game.filterPlayer(p => get.attitude(player, p) < 0);
							const canFinishGame = enemies.length === 1 && enemies[0].hp <= 1;
							// 血线保护阈值：1血无桃酒严禁自掉血（除非能直接击杀最后敌方获胜）
							if (player.hp <= 1 && !hasHeal) {
								return canFinishGame && maxAtk >= 1 ? 1 : 0;
							}
							// 2血无桃酒大幅压低自掉血权重，仅在能直接斩杀残血核心时才发动
							if (player.hp === 2 && !hasHeal) {
								const hasOneHpEnemy = enemies.some(p => p.hp <= 1);
								return hasOneHpEnemy && maxAtk >= 2 ? 0.8 : 0;
							}
							// 3血及以上或手牌有回复牌时，保留原有激进进攻权重
							return maxAtk >= 2 ? 1.2 : 0;
						}
						return 0;
					},
				},
				threaten: 1.7,
			},
		},

		// ================= 谋陆抗 =================
		diy_dwhs_qianxing: {
			audio: "drlt_qianjie",
			forced: true,
			mod: {
				targetEnabled(card) {
					if (get.type(card) === "delay") {
						return false;
					}
				},
			},
			group: ["diy_dwhs_qianxing_link", "diy_dwhs_qianxing_compare", "diy_dwhs_qianxing_recast"],
			subSkill: {
				link: {
					trigger: {
						player: "linkBefore",
					},
					forced: true,
					filter(event, player) {
						return !player.isLinked();
					},
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				compare: {
					trigger: {
						target: "chooseToCompareBefore",
						player: "chooseToCompareBefore",
					},
					forced: true,
					filter(event, player) {
						return event.target === player;
					},
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				recast: {
					audio: "drlt_huairou",
					trigger: {
						player: "loseAfter",
						global: ["loseAsyncAfter"],
					},
					filter(event, player) {
						if (event.name !== "recast" && event.getParent()?.name !== "recast") {
							return false;
						}
						const evt = event.getl(player);
						if (!evt?.cards2?.length) {
							return false;
						}
						return evt.cards2.some(c => get.position(c, true) === "d");
					},
					async cost(event, trigger, player) {
						const evt = trigger.getl(player);
						const available = evt.cards2.filter(c => get.position(c, true) === "d");
						const { bool, links } = (await player
							.chooseCardButton({
								prompt: "谦行：你可以将重铸的任意张牌置于牌堆底",
								cards: available,
								select: [1, available.length],
								ai(button) {
									return get.value(button.link, player) >= 5 ? 1 : 0;
								},
							})
							.forResult()) ?? {};
						event.result = {
							bool,
							cost_data: links,
						};
					},
					async content(event, trigger, player) {
						const cards: Card[] = event.cost_data ?? [];
						for (const c of cards) {
							if (get.position(c, true) === "d") {
								ui.cardPile.appendChild(c);
							}
						}
						if (cards.length) {
							game.updateRoundNumber();
							game.log(player, "将重铸的", cards, "置于了牌堆底");
						}
					},
				},
			},
			ai: {
				noPinDian: true,
				threaten: 1.4,
			},
		},
		diy_dwhs_keshou: {
			audio: "drlt_jueyan",
			trigger: {
				player: "useCardToPlayered",
				target: "useCardToTargeted",
			},
			group: ["diy_dwhs_keshou_clear"],
			filter(event, player) {
				if (!player.hasCards("he")) {
					return false;
				}
				const suit = get.suit(event.card);
				if (!suit) {
					return false;
				}
				const usedSuits: string[] = player.storage.diy_dwhs_keshou_suits ?? [];
				if (usedSuits.length >= 2 || usedSuits.includes(suit)) {
					return false;
				}
				if (event.player === player) {
					return event.target !== player && Boolean(event.cards?.some(c => c.original === "h"));
				}
				return event.player !== player && event.target === player;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseCard({
						prompt: "恪守：你可以重铸自己至多两张牌并废除一个装备栏",
						position: "he",
						selectCard: [1, 2],
						ai(card) {
							if (ui.selected.cards.length >= 2) {
								return 0;
							}
							return 6 - get.value(card);
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const suit = get.suit(trigger.card);
				if (!Array.isArray(player.storage.diy_dwhs_keshou_suits)) {
					player.storage.diy_dwhs_keshou_suits = [];
				}
				player.storage.diy_dwhs_keshou_suits.add(suit);
				const other: Player = trigger.player === player ? trigger.target : trigger.player;
				const recastedCards: Card[] = event.cards.slice();
				const equipCount = recastedCards.filter(c => get.type(c) === "equip").length;
				const basicCards = recastedCards.filter(c => get.type(c) === "basic");
				const trickCount = recastedCards.filter(c => ["trick", "delay"].includes(get.type(c))).length;
				await player.recast(recastedCards);
				if (!player.isIn() || !player.hasEnabledSlot()) {
					return;
				}
				const enabledSlots: string[] = [];
				for (let i = 1; i <= 5; i++) {
					if (player.countEnabledSlot(i) > 0) {
						enabledSlots.push(`equip${i}`);
					}
				}
				if (!enabledSlots.length) {
					return;
				}
				const { control } = (await player
					.chooseControl(enabledSlots)
					.set("prompt", "恪守：选择一个装备栏废除")
					.set("ai", () => enabledSlots[enabledSlots.length - 1])
					.forResult()) ?? {};
				const slotNum = Number((control || enabledSlots[0]).replace("equip", ""));
				await player.disableEquip(slotNum);
				if (!player.isIn()) {
					return;
				}
				// 1) 包含装备牌：令该其他角色弃置 X 张牌
				if (equipCount > 0 && other?.isIn() && other.hasCards("he")) {
					await other.chooseToDiscard({
						prompt: `恪守：弃置${equipCount}张牌`,
						position: "he",
						selectCard: Math.min(equipCount, other.countDiscardableCards(other, "he")),
						forced: true,
						ai(card) {
							return 6 - get.value(card);
						},
					});
				}
				// 2) 包含基本牌：可使用这些被重铸的基本牌中的至多一张
				if (basicCards.length > 0 && player.isIn()) {
					const usable = basicCards.filter(c => get.position(c, true) === "d" && player.hasUseTarget(c, false));
					if (usable.length) {
						const res = await player
							.chooseCardButton({
								prompt: "恪守：你可以使用这些被重铸的基本牌中的至多一张",
								cards: usable,
								select: 1,
								ai(button) {
									return player.getUseValue(button.link);
								},
							})
							.forResult();
						if (res?.bool && res.links?.length) {
							const picked: Card = res.links[0];
							await player.chooseUseTarget({
								card: picked,
								cards: [picked],
								addCount: false,
							});
						}
					}
				}
				// 3) 包含锦囊牌：横置至多 X 名角色，然后摸一张牌
				if (trickCount > 0 && player.isIn()) {
					const { bool, targets } = (await player
						.chooseTarget({
							prompt: `恪守：选择至多${trickCount}名角色横置，然后摸一张牌`,
							selectTarget: [1, trickCount],
							filterTarget(card, player, target) {
								return !target.isLinked();
							},
							ai(target) {
								return -get.attitude(player, target);
							},
						})
						.forResult()) ?? {};
					if (bool && targets?.length) {
						for (const t of targets) {
							if (t.isIn() && !t.isLinked()) {
								await t.link(true);
							}
						}
					}
					if (player.isIn()) {
						await player.draw(1);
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
						player.storage.diy_dwhs_keshou_suits = [];
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_dwhs_shiju: {
			audio: "drlt_poshi",
			enable: "phaseUse",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			filterTarget: true,
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				// 发动限定技【势举】后切换为觉醒后原画
				game.broadcastAll(
					(target, img) => {
						if (target.name === "diy_dwhs_mou_lukang" && target.node?.avatar) {
							target.smoothAvatar?.(false);
							target.node.avatar.setBackgroundImage(img);
						} else if (target.name2 === "diy_dwhs_mou_lukang" && target.node?.avatar2) {
							target.smoothAvatar?.(true);
							target.node.avatar2.setBackgroundImage(img);
						}
					},
					player,
					"extension/reconstruct_sgs/image/character/diy_dwhs_mou_lukang_shiju.webp"
				);
				await player.loseMaxHp(1);
				if (event.target.isIn()) {
					await event.target.damage({
						source: player,
						num: 1,
						nature: "fire",
					});
				}
				if (!player.isIn()) {
					return;
				}
				for (let i = 1; i <= 5; i++) {
					if (player.isDisabled(i)) {
						await player.enableEquip(i);
					}
				}
				const totalDmg = player.getHistory("sourceDamage").reduce((acc: number, evt: any) => acc + (evt.num || 0), 0);
				for (let k = 0; k < totalDmg; k++) {
					if (!player.isIn()) {
						break;
					}
					const pileEquips = (Array.from(ui.cardPile.childNodes) as Card[]).filter(c => get.type(c) === "equip" && player.canEquip(c));
					const discardEquips = (Array.from(ui.discardPile.childNodes) as Card[]).filter(c => get.type(c) === "equip" && player.canEquip(c));
					const allEquips = [...pileEquips, ...discardEquips];
					if (!allEquips.length) {
						break;
					}
					const { bool, links } = (await player
						.chooseCardButton({
							prompt: `势举：从牌堆或弃牌堆选择装备牌使用（第 ${k + 1}/${totalDmg} 张）`,
							cards: allEquips,
							select: 1,
							forced: true,
							ai(button) {
								return get.equipValue(button.link, player);
							},
						})
						.forResult()) ?? {};
					const picked: Card = bool && links?.length ? links[0] : allEquips[0];
					await player.useCard({
						card: picked,
						cards: [picked],
						targets: [player],
					});
				}
			},
			ai: {
				order: 3,
				result: {
					target(player, target) {
						if (player.maxHp <= 2) {
							return 0;
						}
						return get.damageEffect(target, player, player, "fire");
					},
				},
				threaten: 1.5,
			},
		},
		// ================= 陆逊 =================
		diy_qianxun: {
			audio: "qianxun",
			trigger: {
				target: "useCardToBegin",
			},
			direct: true,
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
			filter(event, player) {
				if (get.type(event.card) === "equip") {
					return false;
				}
				return Boolean(event.targets?.length === 1 && event.targets[0] === player && player.countCards("he") > 0);
			},
			async content(event, trigger, player) {
				const enemyHasLinked = game.hasPlayer(
					p => p !== player && get.attitude(player, p) < 0 && p.hasCards("hej", c => Boolean(c.storage?.diy_wwqm_linked))
				);
				const friendHasLinked = game.hasPlayer(
					p => p !== player && get.attitude(player, p) > 0 && p.hasCards("hej", c => Boolean(c.storage?.diy_wwqm_linked))
				);
				const dangerous =
					(trigger.card.name === "sha" && (player.hp <= 1 || (trigger.baseDamage ?? 1) >= player.hp)) ||
					(trigger.card.name === "juedou" && player.hp <= 1) ||
					(trigger.card.name === "huogong" && player.hp <= 1);
				const isDisrupt = ["shunshou", "guohe", "lebu", "bingliang", "tiesuo"].includes(trigger.card.name);
				const { bool, cards } =
					(await player
						.chooseCard({
							prompt: "谦逊：你可以将任意张牌移出游戏，此回合结束时获得所有因此移出游戏的牌",
							position: "he",
							selectCard: [1, Infinity],
							ai(card) {
								const isLinked = Boolean(card.storage?.diy_wwqm_linked);
								// 敌方有连牌时，移出自己的连牌可直接顺走敌方连牌，优先级最高
								if (isLinked && enemyHasLinked) {
									return 20;
								}
								// 若仅队友有连牌，避免误拉队友连牌
								if (isLinked && friendHasLinked && !enemyHasLinked) {
									return 0;
								}
								if (get.position(card) === "e") {
									return isDisrupt ? 5 - get.value(card, player) : 0;
								}
								// 面临致命杀/决斗时保留对应救命牌（决斗留杀！）
								if (dangerous && (["tao", "jiu"].includes(card.name) || (trigger.card.name === "sha" && card.name === "shan") || (trigger.card.name === "juedou" && card.name === "sha"))) {
									return 0;
								}
								// 面对敌方【杀】且血量 <= 2 且手里有【闪】，保留【闪】防掉血
								if (trigger.card.name === "sha" && player.hp <= 2 && card.name === "shan") {
									return 0;
								}
								// 自己回合主动铁索点自己时，绝不把尚未打出的进攻/高收益牌移走锁死本回合
								if (trigger.player === player && (get.tag(card, "damage") > 0 || ["wuzhong", "shunshou", "guohe"].includes(card.name)) && player.hasUseTarget(card)) {
									return 0;
								}
								if (trigger.player === player || isDisrupt || !dangerous) {
									return 7.5 - get.value(card, player) + 3;
								}
								return 0;
							},
						})
						.forResult()) ?? {};
				if (!bool || !cards?.length) {
					return;
				}
				player.logSkill("diy_qianxun");
				const next = player.addToExpansion(cards, player, "giveAuto");
				next.gaintag.add("diy_qianxun");
				await next;
			},
			group: ["diy_qianxun_return", "diy_qianxun_limit"],
			subSkill: {
				return: {
					trigger: {
						global: "phaseAfter",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						return player.getExpansions("diy_qianxun").length > 0;
					},
					async content(event, trigger, player) {
						const exps = player.getExpansions("diy_qianxun");
						if (exps.length) {
							await player.gain(exps, "gain2");
						}
					},
				},
				limit: {
					audio: "qianxun",
					trigger: {
						global: "phaseBegin",
					},
					forced: true,
					filter(event, player) {
						const others = game.filterPlayer(p => p !== player);
						if (!others.length) {
							return false;
						}
						const maxOther = Math.max(...others.map(p => p.countCards("h")));
						return player.countCards("h") > maxOther;
					},
					async content(event, trigger, player) {
						const others = game.filterPlayer(p => p !== player);
						if (!others.length) {
							return;
						}
						const maxOther = Math.max(...others.map(p => p.countCards("h")));
						const diff = player.countCards("h") - maxOther;
						if (diff > 0) {
							await player.chooseToDiscard("h", diff, true, `谦逊：你的手牌数为全场唯一最多，须弃置${diff}张手牌`);
						}
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_lianying: {
			audio: "lianying",
			trigger: {
				player: "loseAfter",
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			direct: true,
			filter(event, player) {
				if (player.countCards("h") > 0) {
					return false;
				}
				const evt = event.getl?.(player);
				return Boolean(evt?.hs?.length);
			},
			async content(event, trigger, player) {
				const evt = trigger.getl?.(player);
				const x = evt?.hs?.length ?? 0;
				if (x <= 0 || player.countCards("h") > 0) {
					return;
				}
				let chosenTargets: Player[] = [];
				if (x === 1) {
					// 只失去最后 1 张手牌时自动摸 1 张并连接，无需弹窗确认
					chosenTargets = [player];
				} else {
					const { bool, targets } =
						(await player
							.chooseTarget({
								prompt: `连营：选择包含你在内的至多${x}名角色，这些角色各摸一张牌并连接这些牌`,
								selectTarget: [1, x],
								filterTarget(card, p, target) {
									if (!ui.selected.targets.includes(p) && ui.selected.targets.length >= x - 1 && target !== p) {
										return false;
									}
									return true;
								},
								filterOk() {
									return ui.selected.targets.includes(get.player());
								},
								ai(target) {
									if (target === player) {
										return 100;
									}
									const att = get.attitude(player, target);
									if (att > 0) {
										return 6 + (4 - Math.min(4, target.countCards("h")));
									}
									return 0;
								},
							})
							.forResult()) ?? {};
					if (!bool || !targets?.length) {
						return;
					}
					chosenTargets = targets.slice();
					if (!chosenTargets.includes(player)) {
						chosenTargets.unshift(player);
					}
				}
				chosenTargets.sortBySeat();
				player.logSkill("diy_lianying", chosenTargets);
				for (const target of chosenTargets) {
					if (!target.isIn()) {
						continue;
					}
					const drawRes = (await target.draw(1).forResult()) ?? {};
					const drawn: Card[] = Array.isArray(drawRes) ? drawRes : (drawRes.cards ?? []);
					const valid = drawn.filter(c => target.getCards("h").includes(c));
					if (valid.length) {
						for (const c of valid) {
							c.storage = c.storage ?? {};
							c.storage.diy_wwqm_linked = true;
						}
						target.addGaintag(valid, "diy_wwqm_linked");
					}
				}
			},
			ai: {
				noh: true,
				skillTagFilter(player, tag) {
					if (tag === "noh" && player.countCards("h") !== 1) {
						return false;
					}
				},
				threaten: 1.8,
			},
		},
		diy_zhanhuo: {
			audio: "zhanhuo",
			enable: "phaseUse",
			position: "h",
			selectCard: 1,
			filterCard(card) {
				return get.type(card, "trick") === "trick";
			},
			viewAs: {
				name: "tiesuo",
				diy_zhanhuo_card: true,
			},
			viewAsFilter(player) {
				return player.hasCards("h", c => get.type(c, "trick") === "trick");
			},
			check(card) {
				const player = get.player();
				// 高可用价值锦囊（无中/顺手/决斗/南蛮/过河）优先正常打出，绝不烧掉转铁索
				if (player.getUseValue(card) >= 5.5) {
					return 0;
				}
				const enemyHasLinked = game.hasPlayer(
					p => p !== player && get.attitude(player, p) < 0 && p.hasCards("hej", c => Boolean(c.storage?.diy_wwqm_linked))
				);
				if (enemyHasLinked && player.hasCards("he", c => Boolean(c.storage?.diy_wwqm_linked))) {
					return 9 - get.value(card, player);
				}
				return 5.5 - get.value(card, player);
			},
			group: ["diy_zhanhuo_recast", "diy_zhanhuo_fire"],
			subSkill: {
				recast: {
					audio: "zhanhuo",
					enable: "phaseUse",
					position: "h",
					selectCard: 1,
					filterCard(card) {
						return get.type(card, "trick") === "trick";
					},
					filter(event, player) {
						return player.hasCards("h", c => get.type(c, "trick") === "trick");
					},
					discard: false,
					lose: false,
					delay: false,
					check(card) {
						const player = get.player();
						// 高价值可用锦囊先打再说，绝不提前重铸
						if (player.getUseValue(card) >= 5.5) {
							return 0;
						}
						if (player.countCards("h") === 1) {
							return 9;
						}
						return 5.5 - get.value(card, player);
					},
					async content(event, trigger, player) {
						await player.recast(event.cards);
					},
					ai: {
						order: 2.4,
						result: {
							player: 1,
						},
					},
				},
				fire: {
					audio: "zhanhuo",
					trigger: {
						source: "damageBegin1",
					},
					usable: 1,
					filter(event) {
						return event.nature !== "fire";
					},
					check(event, player) {
						if (event.player.isLinked() || Boolean(event.player.getEquip("tengjia"))) {
							return true;
						}
						return (
							get.damageEffect(event.player, player, player, "fire") >=
							get.damageEffect(event.player, player, player, event.nature)
						);
					},
					prompt2: "每回合限一次：将此伤害改为火焰伤害",
					async content(event, trigger) {
						game.setNature(trigger, "fire");
					},
				},
			},
			ai: {
				order: 2.4,
				result: {
					target(player, target) {
						if (target === player) {
							const enemyHasLinked = game.hasPlayer(
								p => p !== player && get.attitude(player, p) < 0 && p.hasCards("hej", c => Boolean(c.storage?.diy_wwqm_linked))
							);
							if (enemyHasLinked && player.hasCards("he", c => Boolean(c.storage?.diy_wwqm_linked))) {
								return 4;
							}
							if (player.countCards("h") === 1) {
								return 1.5;
							}
							return -1;
						}
						// 对敌方单目标铁索：仅当场上已有其他横置角色时才值得横置，否则改用重铸过牌
						if (get.attitude(player, target) < 0 && game.hasPlayer(p => p !== target && p.isLinked())) {
							return get.effect(target, { name: "tiesuo" }, player, player);
						}
						return 0;
					},
				},
				threaten: 1.6,
			},
		},
	},
	translate: {
		diy_dwhs_zhugeke: "诸葛恪",
		diy_dwhs_luxun: "陆逊",
		diy_qianxun: "谦逊",
		diy_qianxun_limit: "谦逊",
		diy_qianxun_info:
			"①当一张非装备牌对你生效时，若你是此牌的唯一目标，你可以将任意张牌移出游戏，然后此回合结束时，你获得所有因此移出游戏的牌。②锁定技，每回合开始时，若你的手牌数为全场唯一最多，你将手牌弃置至不为全场唯一最多。",
		diy_lianying: "连营",
		diy_lianying_info:
			"当你失去手牌后，若你没有手牌，你可以选择包含你在内的至多X名角色（X为你此次失去的手牌数），这些角色各摸一张牌并连接这些牌。",
		diy_zhanhuo: "绽火",
		diy_zhanhuo_recast: "绽火重铸",
		diy_zhanhuo_fire: "绽火",
		diy_zhanhuo_info:
			"你可以将一张锦囊牌当【铁索连环】使用或重铸（可横置至多两名角色）；每回合限一次，当你造成伤害时，你可以将此伤害改为火焰伤害。",
		diy_dwhs_aoxing: "傲行",
		diy_dwhs_aoxing_info:
			"锁定技，牌堆顶4张牌于你的出牌阶段对你可见，回合外需要用牌时可观看；当你需要使用或打出牌时，可使用或打出其中的非装备牌。你造成或受到卡牌伤害后，你可以将其中任意张牌置于牌堆底，并令【傲行】观看数-1直至本回合结束（最低为1）。",
		diy_dwhs_jingong: "矜攻",
		diy_dwhs_jingong_info:
			"出牌阶段，你可以选择一种本回合未展示过的花色展示该花色所有手牌（记为第X种，X=1~4）。本回合你使用该花色的牌时附带第X项效果：1.弃置目标一张牌；2.【傲行】观看数+1（至多7）；3.失去1点体力，此牌无次数限制；4.此牌额外结算一次。",
		diy_dwhs_mou_lukang: "谋陆抗",
		diy_dwhs_qianxing: "谦行",
		diy_dwhs_qianxing_info: "锁定技，你成为拼点、横置、延时锦囊牌的目标时，取消之；你可以将重铸的任意张牌置于牌堆底。",
		diy_dwhs_keshou: "恪守",
		diy_dwhs_keshou_info:
			"你使用手牌指定其他角色为目标或成为其他角色使用牌的目标后（每回合限两次且每种花色限一次），你可以重铸自己至多两张牌并废除一个装备栏（若已全部废除则仅重铸不触发后续效果）。若成功废除，按本次重铸原牌类型结算（X为该类型牌数）：含装备牌，令其弃置X张牌；含基本牌，你可使用这些被重铸的基本牌中的至多一张；含锦囊牌，横置至多X名角色，然后摸一张牌。",
		diy_dwhs_shiju: "势举",
		diy_dwhs_shiju_info:
			"限定技，出牌阶段，你可以减1点体力上限对一名角色造成1点火焰伤害，然后恢复所有装备栏，并从牌堆或弃牌堆使用数量等于本回合你造成伤害值的装备牌。",
	},
};
