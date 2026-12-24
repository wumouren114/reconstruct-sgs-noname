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
	},
	characterTitle: {
		diy_dwhs_zhugeke: "傲才凌世",
		diy_dwhs_mou_lukang: "谦守西陵",
	},
	skill: {
		// ================= 诸葛恪 =================
		diy_dwhs_aoxing: {
			audio: "aocai",
			forced: true,
			mark: true,
			marktext: "傲",
			init(player) {
				player.storage.diy_dwhs_aoxing_num = 4;
			},
			intro: {
				content(storage, player) {
					const num = player.storage.diy_dwhs_aoxing_num ?? 4;
					if (player.isPhaseUsing() && player === game.me) {
						const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
						return `当前傲行观看数：${num}<br>牌堆顶：${get.translation(top)}`;
					}
					return `当前傲行观看牌堆顶数量：${num}`;
				},
			},
			enable: ["chooseToUse", "chooseToRespond"],
			filter(event, player) {
				const num = player.storage.diy_dwhs_aoxing_num ?? 4;
				const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
				return top.some(c => get.type(c) !== "equip" && event.filterCard(c, player, event));
			},
			chooseButton: {
				dialog(event, player) {
					const num = player.storage.diy_dwhs_aoxing_num ?? 4;
					const top = (Array.from(ui.cardPile.childNodes) as Card[]).slice(0, num);
					return ui.create.dialog(`傲行：牌堆顶${num}张牌（可使用或打出其中的非装备牌）`, top);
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
			group: ["diy_dwhs_aoxing_damage", "diy_dwhs_aoxing_reset"],
			subSkill: {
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
							const { bool, links } = await player
								.chooseCardButton({
									prompt: `傲行：你可以将牌堆顶${num}张牌中的任意张置于牌堆底`,
									cards: top,
									selectButton: [1, top.length],
									ai(button) {
										return get.value(button.link, player) < 4 ? 1 : 0;
									},
								})
								.forResult();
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
				const { control } = await player
					.chooseControl(controls)
					.set("prompt", `矜攻（第 ${nextX} 种花色）：选择展示该花色所有手牌`)
					.set("ai", () => controls[0])
					.forResult();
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
									const { bool, targets } = await player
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
										.forResult();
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
						return shown.length < 2 ? 2 : player.hp >= 3 ? 1 : 0;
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
						const { bool, links } = await player
							.chooseCardButton({
								prompt: "谦行：你可以将重铸的任意张牌置于牌堆底",
								cards: available,
								selectButton: [1, available.length],
								ai(button) {
									return get.value(button.link, player) >= 5 ? 1 : 0;
								},
							})
							.forResult();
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
				if (usedSuits.includes(suit)) {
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
						prompt: "恪守：你可以重铸自己任意张牌并废除一个装备栏",
						position: "he",
						selectCard: [1, Infinity],
						ai(card) {
							return 5.5 - get.value(card);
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
				const { control } = await player
					.chooseControl(enabledSlots)
					.set("prompt", "恪守：选择一个装备栏废除")
					.set("ai", () => enabledSlots[enabledSlots.length - 1])
					.forResult();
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
				// 2) 包含基本牌：可使用这些被重铸的基本牌中的 X 张
				if (basicCards.length > 0 && player.isIn()) {
					let usedBasic = 0;
					while (usedBasic < basicCards.length && player.isIn()) {
						const usable = basicCards.filter(c => get.position(c, true) === "d" && player.hasUseTarget(c, false));
						if (!usable.length) {
							break;
						}
						const res = await player
							.chooseCardButton({
								prompt: `恪守：你可以使用被重铸的基本牌（还可使 ${basicCards.length - usedBasic} 张）`,
								cards: usable,
								selectButton: 1,
								ai(button) {
									return player.getUseValue(button.link);
								},
							})
							.forResult();
						if (!res.bool || !res.links?.length) {
							break;
						}
						const picked: Card = res.links[0];
						usedBasic++;
						await player.chooseUseTarget({
							card: picked,
							cards: [picked],
							addCount: false,
						});
					}
				}
				// 3) 包含锦囊牌：横置至多 X 名角色并摸等量张牌
				if (trickCount > 0 && player.isIn()) {
					const { bool, targets } = await player
						.chooseTarget({
							prompt: `恪守：选择至多${trickCount}名角色横置，然后你摸等量张牌`,
							selectTarget: [1, trickCount],
							filterTarget(card, player, target) {
								return !target.isLinked();
							},
							ai(target) {
								return -get.attitude(player, target);
							},
						})
						.forResult();
					if (bool && targets?.length) {
						for (const t of targets) {
							if (t.isIn() && !t.isLinked()) {
								await t.link(true);
							}
						}
						await player.draw(targets.length);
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
					const { bool, links } = await player
						.chooseCardButton({
							prompt: `势举：从牌堆或弃牌堆选择装备牌使用（第 ${k + 1}/${totalDmg} 张）`,
							cards: allEquips,
							selectButton: 1,
							forced: true,
							ai(button) {
								return get.equipValue(button.link, player);
							},
						})
						.forResult();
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
	},
	translate: {
		diy_dwhs_zhugeke: "诸葛恪",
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
			"你使用手牌指定其他角色为目标或成为其他角色使用牌的目标后（每回合每种花色限一次），你可以重铸自己任意张牌并废除一个装备栏（若已全部废除则仅重铸不触发后续效果）。若成功废除，按本次重铸原牌类型结算（X为该类型牌数）：含装备牌令其弃X张牌；含基本牌你可使用其中X张；含锦囊牌横置至多X名角色并摸等量张牌。",
		diy_dwhs_shiju: "势举",
		diy_dwhs_shiju_info:
			"限定技，出牌阶段，你可以减1点体力上限对一名角色造成1点火焰伤害，然后恢复所有装备栏，并从牌堆或弃牌堆使用数量等于本回合你造成伤害值的装备牌。",
	},
};
