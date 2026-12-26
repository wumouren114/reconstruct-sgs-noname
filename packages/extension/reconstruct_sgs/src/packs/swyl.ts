import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

function findNextLightningHost(startPlayer: Player | null | undefined, owner?: Player): Player | undefined {
	let cur = startPlayer;
	let guard = 0;
	const maxSteps = (game.players?.length ?? 8) + 4;
	while (cur && (cur.isOut() || cur.isDead() || cur.isDisabledJudge() || cur === owner) && guard < maxSteps) {
		cur = cur.getNext();
		guard++;
	}
	if (cur && cur.isIn() && !cur.isDisabledJudge() && cur !== owner) {
		return cur;
	}
	return game.findPlayer(p => p !== owner && p.isIn() && !p.isDisabledJudge());
}

export const swylPack: PackBundle = {
	sortKey: "reconstruct_sgs_swyl",
	sortName: "神武英烈",
	character: {
		diy_swyl_shen_zhangjiao: {
			sex: "male",
			group: "shen",
			hp: 2,
			skills: ["diy_swyl_wangyu", "diy_swyl_tianfa"],
			img: "extension/reconstruct_sgs/image/character/diy_swyl_shen_zhangjiao.webp",
		},
		diy_swyl_shen_xuyou: {
			sex: "male",
			group: "shen",
			hp: 3,
			skills: ["diy_swyl_hunxiao", "diy_swyl_tuichen"],
			img: "extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp",
		},
	},
	characterTitle: {
		diy_swyl_shen_zhangjiao: "黄天劫雷",
		diy_swyl_shen_xuyou: "昏晓狂士",
	},
	card: {
		diy_swyl_shandian: {
			audio: "shandian",
			image: "card/shandian",
			type: "delay",
			cardnature: "thunder",
			allowDuplicate: true,
			modTarget(card, player, target) {
				return !target.isOut() && !target.isDisabledJudge();
			},
			enable(card, player) {
				return !player.isOut() && !player.isDisabledJudge();
			},
			filterTarget(card, player, target) {
				return !target.isOut() && !target.isDisabledJudge() && player === target;
			},
			selectTarget: [-1, -1],
			toself: true,
			judge(card) {
				return card.name === "shan" ? -5 : 1;
			},
			judge2(result) {
				return result.bool === false;
			},
			async effect(event, trigger, player, result) {
				// 提前记录下家，防止宿主被雷电劈死后 player.getNext() 失效导致闪电丢失
				const savedNext = player.getNext();
				const flipped: Card[] = [];
				if (result?.card) {
					flipped.add(result.card);
				}
				let hitShan = result?.card?.name === "shan";
				while (!hitShan && ui.cardPile.childNodes.length > 0 && player.isIn()) {
					const nextRes = await player
						.judge({
							judge(card) {
								return card.name === "shan" ? -5 : 1;
							},
							judge2(res) {
								return res.bool === false;
							},
						})
						.forResult();
					if (nextRes?.card) {
						flipped.add(nextRes.card);
						if (nextRes.card.name === "shan") {
							hitShan = true;
						}
					} else {
						break;
					}
				}
				const cardObj = event.cards?.[0] || event.card;
				const owner: Player | undefined =
					cardObj?.storage?.diy_swyl_owner || game.findPlayer(p => p.hasSkill("diy_swyl_wangyu"), true);
				if (hitShan && player.isIn() && owner && owner.isAlive()) {
					const optGain = "令其获得本次翻出的所有判定牌";
					const dmg = Math.max(1, player.countCards("h", "shan"));
					const optDmg = `令其受到${dmg}点雷电伤害`;
					const res = await owner
						.chooseControl([optGain, optDmg])
						.set("includeOut", true)
						.set("prompt", `天罚：对${get.translation(player)}选择一项生效`)
						.set("ai", () => (get.attitude(owner, player) > 0 ? optGain : optDmg))
						.forResult();
					const control = res?.control ?? (get.attitude(owner, player) > 0 ? optGain : optDmg);
					if (control === optGain) {
						const gainable = flipped.filter(c => ["o", "d"].includes(get.position(c, true)));
						if (gainable.length) {
							await player.gain({
								cards: gainable,
								animate: "gain2",
							});
						}
					} else {
						await player.damage({
							source: owner,
							num: dmg,
							nature: "thunder",
						});
					}
				}
				// 无论生效、未生效或劈死宿主，只要神张角存活，闪电永不消失，顺延传给下一名合法存活角色
				if (owner && owner.isDead()) {
					return;
				}
				const nextTarget = findNextLightningHost(savedNext, owner);
				if (nextTarget) {
					const physCards = event.cards?.length ? event.cards : cardObj ? [cardObj] : [];
					await nextTarget.addJudge(event.card, physCards);
				}
			},
			async cancel(event, trigger, player) {
				const cardObj = event.cards?.[0] || event.card;
				const owner: Player | undefined =
					cardObj?.storage?.diy_swyl_owner || game.findPlayer(p => p.hasSkill("diy_swyl_wangyu"), true);
				if (owner && owner.isDead()) {
					return;
				}
				const nextTarget = findNextLightningHost(player.getNext(), owner);
				if (nextTarget) {
					const physCards = event.cards?.length ? event.cards : cardObj ? [cardObj] : [];
					await nextTarget.addJudge(event.card, physCards);
				}
			},
			ai: {
				basic: {
					order: 1,
					useful: 0,
					value: 0,
				},
				result: {
					target: -1,
				},
			},
		},
	},
	skill: {
		diy_swyl_wangyu: {
			audio: "leiji",
			forced: true,
			global: "diy_swyl_wangyu_lock",
			mod: {
				targetEnabled() {
					return false;
				},
			},
			group: ["diy_swyl_wangyu_start", "diy_swyl_wangyu_skip", "diy_swyl_wangyu_die"],
			subSkill: {
				lock: {
					charlotte: true,
					mod: {
						canBeDiscarded(card) {
							if (card.name === "diy_swyl_shandian") {
								return false;
							}
						},
						canBeGained(card) {
							if (card.name === "diy_swyl_shandian") {
								return false;
							}
						},
						cardDiscardable(card) {
							if (card.name === "diy_swyl_shandian") {
								return false;
							}
						},
						cardRecastable(card) {
							if (card.name === "diy_swyl_shandian") {
								return false;
							}
						},
					},
					trigger: {
						player: ["dieBefore", "phaseBegin", "phaseJudgeAfter"],
					},
					forced: true,
					popup: false,
					filter(event, player) {
						if (event.name === "die") {
							return player.hasJudge("diy_swyl_shandian");
						}
						// 兜底守护：若场上有存活且已离场的神张角，但专属【闪电】意外离开全场判定区（例如被特殊技能移除/洗牌/宿主异常），立刻自动补回下家判定区，绝不变成 2v1
						const owner = game.findPlayer(p => p.hasSkill("diy_swyl_wangyu") && p.isAlive() && p.isOut(), true);
						if (!owner) {
							return false;
						}
						return !game.hasPlayer(p => p.isIn() && p.hasJudge("diy_swyl_shandian"));
					},
					async content(event, trigger, player) {
						if (trigger.name === "die") {
							const shandian = player.getCards("j").find(c => c.name === "diy_swyl_shandian");
							const owner: Player | undefined =
								shandian?.storage?.diy_swyl_owner || game.findPlayer(p => p.hasSkill("diy_swyl_wangyu"), true);
							if (owner && owner.isAlive() && owner !== player) {
								game.log("专属【闪电】宿主阵亡，", owner, "同步死亡");
								if (owner.isOut()) {
									owner.in("diy_swyl_wangyu");
								}
								await owner.die({ source: trigger.source });
							}
							return;
						}
						const owner = game.findPlayer(p => p.hasSkill("diy_swyl_wangyu") && p.isAlive() && p.isOut(), true);
						if (!owner || game.hasPlayer(p => p.isIn() && p.hasJudge("diy_swyl_shandian"))) {
							return;
						}
						const host = findNextLightningHost(player, owner);
						if (!host) {
							return;
						}
						let cardObj: Card | undefined = owner.storage.diy_swyl_shandian_card;
						if (!cardObj || !["o", "d", "c"].includes(get.position(cardObj, true))) {
							cardObj = game.createCard2("diy_swyl_shandian", "spade", 1);
							cardObj.storage = { diy_swyl_owner: owner };
							owner.storage.diy_swyl_shandian_card = cardObj;
						}
						await host.addJudge(cardObj, [cardObj]);
					},
				},
				start: {
					audio: "leiji",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					filter(event) {
						return event.name !== "phase" || game.phaseNumber === 0;
					},
					async content(event, trigger, player) {
						// 1. 移除牌堆中所有普通【闪电】
						const normalShandians = (Array.from(ui.cardPile.childNodes) as Card[]).filter(c => c.name === "shandian");
						for (const c of normalShandians) {
							c.remove();
						}
						if (normalShandians.length) {
							game.updateRoundNumber();
							game.log(player, `移除了牌堆中的${normalShandians.length}张【闪电】`);
						}
						// 2. 神张角可将任意张初始手牌交给任意名角色
						while (player.hasCards("h") && game.hasPlayer(p => p !== player && p.isIn())) {
							const { bool, cards, targets } = (await player
								.chooseCardTarget({
									prompt: "亡语：你可以将任意张初始手牌交给一名其他角色（点击取消结束分配）",
									position: "h",
									selectCard: [1, Infinity],
									filterTarget: lib.filter.notMe,
									ai1(card) {
										return 10 - get.value(card);
									},
									ai2(target) {
										return get.attitude(player, target);
									},
								})
								.forResult()) ?? {};
							if (!bool || !cards?.length || !targets?.length) {
								break;
							}
							await player.give(cards, targets[0]);
						}
						// 3. 神张角离场（保留玩家实体接收选择和胜负判定，但不计座次距离、跳过回合）
						player.out("diy_swyl_wangyu");
						// 4. 生成专属【闪电】置入 1 号位判定区
						const firstSeat = game.players.find(p => p !== player && p.isIn() && !p.isDisabledJudge());
						if (firstSeat) {
							const exclusive = game.createCard2("diy_swyl_shandian", "spade", 1);
							exclusive.storage = { diy_swyl_owner: player };
							player.storage.diy_swyl_shandian_card = exclusive;
							await firstSeat.addJudge(exclusive, [exclusive]);
						}
					},
				},
				skip: {
					trigger: {
						player: "phaseBefore",
					},
					forced: true,
					popup: false,
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				die: {
					audio: "leiji",
					trigger: {
						global: "die",
					},
					forced: true,
					filter(event, player) {
						if (event.player === player || player.isDead()) {
							return false;
						}
						const exclusive: Card | undefined = player.storage.diy_swyl_shandian_card;
						if (exclusive && event.player.getCards("j").includes(exclusive)) {
							return true;
						}
						return event.player.hasJudge("diy_swyl_shandian");
					},
					async content(event, trigger, player) {
						game.log("专属【闪电】宿主阵亡，", player, "同步死亡");
						await player.die({ source: trigger.source });
					},
				},
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_swyl_tianfa: {
			audio: "leiji",
			forced: true,
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 神许攸 =================
		diy_swyl_hunxiao: {
			audio: "chenglue",
			mark: true,
			zhuanhuanji: true,
			marktext: "☯",
			derivation: ["diy_swyl_poxiao", "diy_swyl_huanghun"],
			intro: {
				content(storage, player) {
					const cnt = player.storage.diy_swyl_hunxiao_cnt ?? 0;
					const stateText = storage ? "阴（将失去【破晓】并获得【黄昏】）" : "阳（将失去【黄昏】并获得【破晓】）";
					return `${stateText}<br>当前用牌/打出计数：${cnt}/3`;
				},
			},
			group: ["diy_swyl_hunxiao_count", "diy_swyl_hunxiao_alt", "diy_swyl_hunxiao_end", "diy_swyl_hunxiao_clear"],
			subSkill: {
				count: {
					audio: "chenglue",
					trigger: {
						player: ["useCardAfter", "respondAfter"],
					},
					filter(event, player) {
						const next = (player.storage.diy_swyl_hunxiao_cnt ?? 0) + 1;
						if (next >= 3) {
							player.storage.diy_swyl_hunxiao_cnt = 0;
							player.markSkill("diy_swyl_hunxiao");
							return true;
						}
						player.storage.diy_swyl_hunxiao_cnt = next;
						player.markSkill("diy_swyl_hunxiao");
						return false;
					},
					check() {
						return true;
					},
					prompt2(event, player) {
						return player.storage.diy_swyl_hunxiao
							? "摸三张牌，失去【破晓】并获得【黄昏】"
							: "摸三张牌，失去【黄昏】并获得【破晓】";
					},
					async content(event, trigger, player) {
						const isYin = Boolean(player.storage.diy_swyl_hunxiao);
						player.changeZhuanhuanji("diy_swyl_hunxiao");
						player.storage.diy_swyl_hunxiao_times = (player.storage.diy_swyl_hunxiao_times ?? 0) + 1;
						await player.draw(3);
						if (!isYin) {
							await player.changeSkills(["diy_swyl_poxiao"], ["diy_swyl_huanghun"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp"
							);
						} else {
							await player.changeSkills(["diy_swyl_huanghun"], ["diy_swyl_poxiao"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yin.webp"
							);
						}
					},
				},
				alt: {
					audio: "chenglue",
					trigger: {
						global: "phaseBefore",
						player: ["enterGame", "damageEnd"],
					},
					filter(event) {
						if (event.name === "phase") {
							return game.phaseNumber === 0;
						}
						return true;
					},
					check() {
						return true;
					},
					prompt2(event, player) {
						return player.storage.diy_swyl_hunxiao
							? "发动【昏晓】（不摸牌）：失去【破晓】并获得【黄昏】"
							: "发动【昏晓】（不摸牌）：失去【黄昏】并获得【破晓】";
					},
					async content(event, trigger, player) {
						const isYin = Boolean(player.storage.diy_swyl_hunxiao);
						player.changeZhuanhuanji("diy_swyl_hunxiao");
						player.storage.diy_swyl_hunxiao_times = (player.storage.diy_swyl_hunxiao_times ?? 0) + 1;
						if (!isYin) {
							await player.changeSkills(["diy_swyl_poxiao"], ["diy_swyl_huanghun"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp"
							);
						} else {
							await player.changeSkills(["diy_swyl_huanghun"], ["diy_swyl_poxiao"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yin.webp"
							);
						}
					},
				},
				end: {
					audio: "chenglue",
					trigger: {
						global: "phaseJieshuBegin",
					},
					forced: true,
					filter(event, player) {
						return (player.storage.diy_swyl_hunxiao_times ?? 0) > 0;
					},
					async content(event, trigger, player) {
						const x = player.storage.diy_swyl_hunxiao_times ?? 0;
						if (x > 0) {
							await player.draw(x);
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_swyl_hunxiao_times = 0;
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_swyl_tuichen: {
			audio: "shicai",
			enable: "phaseUse",
			position: "he",
			filterCard: true,
			selectCard: [1, Infinity],
			discard: false,
			lose: false,
			prompt: "将任意张牌置入弃牌堆，亮出牌堆顶等量张牌并使用其中任意张牌，其余置底",
			check(card) {
				return 5 - get.value(card);
			},
			async content(event, trigger, player) {
				const count = event.cards.length;
				await player.loseToDiscardpile({ cards: event.cards });
				const shown = get.cards(count);
				if (!shown.length) {
					return;
				}
				await game.cardsGotoOrdering(shown);
				await player.showCards(shown, `${get.translation(player)}发动【推陈】亮出的牌`);
				const remaining = shown.slice();
				while (remaining.length > 0 && player.isIn()) {
					const usable = remaining.filter(c => get.position(c, true) === "o" && player.hasUseTarget(c, true));
					if (!usable.length) {
						break;
					}
					const { bool, links } = (await player
						.chooseCardButton({
							prompt: "推陈：可以使用其中任意张牌（遵守距离与次数限制）",
							cards: usable,
							select: 1,
							ai(button) {
								return player.getUseValue(button.link);
							},
						})
						.forResult()) ?? {};
					if (!bool || !links?.length) {
						break;
					}
					const picked: Card = links[0];
					remaining.remove(picked);
					await player.chooseUseTarget({
						card: picked,
						cards: [picked],
						addCount: true,
					});
				}
				for (const c of remaining) {
					if (get.position(c, true) === "o") {
						ui.cardPile.appendChild(c);
					}
				}
				game.updateRoundNumber();
			},
			ai: {
				order: 5,
				result: {
					player(player) {
						if (player.getHistory("useSkill", evt => evt.skill === "diy_swyl_tuichen").length >= 2) {
							return 0;
						}
						return player.countCards("h") >= 3 ? 1 : 0;
					},
				},
				threaten: 1.7,
			},
		},
		diy_swyl_poxiao: {
			audio: "shicai",
			trigger: {
				player: ["gainAfter", "loseAfter"],
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			group: ["diy_swyl_poxiao_clear"],
			filter(event, player) {
				if (event.getParent("diy_swyl_poxiao")?.name === "diy_swyl_poxiao") {
					return false;
				}
				const evt = event.getl?.(player);
				const handChanged = event.name === "gain" ? event.player === player && event.cards?.length > 0 : Boolean(evt?.hs?.length > 0);
				if (!handChanged) {
					return false;
				}
				const hands = player.getCards("h");
				if (!hands.length) {
					return false;
				}
				const red = hands.filter(c => get.color(c) === "red").length;
				const black = hands.filter(c => get.color(c) === "black").length;
				if (red !== black) {
					return false;
				}
				const usedNames: string[] = player.storage.diy_swyl_poxiao_names ?? [];
				return hands.some(c => !usedNames.includes(c.name) && player.hasUseTarget({ name: c.name, nature: c.nature, isCard: true }, false));
			},
			check() {
				return true;
			},
			prompt2: "展示所有手牌，并视为使用其中一张本回合未通过【破晓】使用过的牌",
			async content(event, trigger, player) {
				await player.showHandcards(`${get.translation(player)}发动【破晓】展示了所有手牌`);
				const usedNames: string[] = player.storage.diy_swyl_poxiao_names ?? [];
				const candidates = player.getCards(
					"h",
					c => !usedNames.includes(c.name) && player.hasUseTarget({ name: c.name, nature: c.nature, isCard: true }, false)
				);
				if (!candidates.length) {
					return;
				}
				const { bool, links } = (await player
					.chooseCardButton({
						prompt: "破晓：选择一张展示牌视为使用之",
						cards: candidates,
						select: 1,
						ai(button) {
							return player.getUseValue({ name: button.link.name, nature: button.link.nature, isCard: true });
						},
					})
					.forResult()) ?? {};
				if (bool && links?.length) {
					const picked: Card = links[0];
					if (!Array.isArray(player.storage.diy_swyl_poxiao_names)) {
						player.storage.diy_swyl_poxiao_names = [];
					}
					player.storage.diy_swyl_poxiao_names.add(picked.name);
					await player.chooseUseTarget({
						card: { name: picked.name, nature: picked.nature, isCard: true },
						addCount: false,
					});
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_swyl_poxiao_names = [];
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_swyl_huanghun: {
			audio: "chenglue",
			mod: {
				cardUsable(card, player) {
					if (game.hasPlayer(p => p !== player && p.countCards("h") === player.countCards("h"))) {
						return Infinity;
					}
				},
			},
			trigger: {
				player: "useCard",
			},
			filter(event, player) {
				if (!player.hasCards("hs", c => get.type(c) === "basic")) {
					return false;
				}
				return (event.targets ?? []).some((t: Player) => t.countCards("h") !== player.countCards("h"));
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseCard({
						prompt: "黄昏：你可以打出一张基本牌，令手牌数与你不等的目标不可响应此牌",
						position: "hs",
						filterCard(card) {
							return get.type(card) === "basic" && lib.filter.cardRespondable(card, player);
						},
						ai(card) {
							return get.tag(trigger.card, "damage") > 0 ? 6 - get.value(card) : 0;
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				await player.respond({
					cards: event.cards,
					skill: event.name,
				});
				const diffTargets = (trigger.targets ?? []).filter((t: Player) => t.countCards("h") !== player.countCards("h"));
				if (diffTargets.length) {
					trigger.directHit.addArray(diffTargets);
					game.log(diffTargets, "无法响应", trigger.card);
				}
			},
			ai: {
				threaten: 1.7,
			},
		},
	},
	translate: {
		diy_swyl_shen_zhangjiao: "神张角",
		diy_swyl_shandian: "闪电",
		diy_swyl_shandian_bg: "雷",
		diy_swyl_shandian_info:
			"【天罚】专属闪电：不可被拆除、弃置、获得、重铸或移动。判定时持续翻牌直至翻出【闪】或牌堆耗尽；若翻出【闪】，神张角令判定角色获得所有翻出的判定牌或受到其手牌中【闪】数量（至少1）点雷电伤害；结算后直接顺延传给下家。",
		diy_swyl_wangyu: "亡语",
		diy_swyl_wangyu_info:
			"锁定技，游戏开始时，移除牌堆中所有【闪电】，你可以将任意张初始手牌交给任意名角色，然后你离开游戏（不计座次距离、跳过回合且不能成为目标），并将一张不可被移动或拆除的专属【闪电】置入1号位判定区。当判定区有此专属【闪电】的角色死亡时，你同步死亡。",
		diy_swyl_tianfa: "天罚",
		diy_swyl_tianfa_info:
			"锁定技，专属【闪电】的判定生效条件改为“判定牌为【闪】”。若不为【闪】则持续判定直至翻出【闪】或牌堆耗尽。若判出【闪】，你选择一项：1.令判定角色获得本次翻出的所有判定牌；2.令其受到X点雷电伤害（X为其手牌中【闪】的数量，至少为1）。结算后专属【闪电】直接顺延传给下家。",
		diy_swyl_shen_xuyou: "神许攸",
		diy_swyl_hunxiao: "昏晓",
		diy_swyl_hunxiao_info:
			"转换技，你使用或打出共计三张牌后，你可以摸三张牌并：阳，失去【黄昏】并获得【破晓】；阴，失去【破晓】并获得【黄昏】。游戏开始时或你受到伤害后，你也可发动本技能但不摸牌。每回合结束阶段，你摸X张牌（X为本回合你发动此技能的次数）。",
		diy_swyl_tuichen: "推陈",
		diy_swyl_tuichen_info:
			"出牌阶段（不限次数），你可以将自己任意张牌置入弃牌堆，亮出牌堆顶等量张牌，你可以使用其中任意张牌（遵守距离与次数限制），然后将剩余的牌置于牌堆底。",
		diy_swyl_poxiao: "破晓",
		diy_swyl_poxiao_info:
			"你的手牌数变化后，若你手牌中两种颜色的牌数相等，你可以展示所有手牌并视为使用其中一张展示牌（每种牌名每回合限通过此技能使用一次）。",
		diy_swyl_huanghun: "黄昏",
		diy_swyl_huanghun_info:
			"你使用牌时，你可以打出一张基本牌（计入【昏晓】计数）令手牌数与你不等的目标不可响应此牌；若有其他角色手牌数与你相等，你使用牌无次数限制。",
	},
};
